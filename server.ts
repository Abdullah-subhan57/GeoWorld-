import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const audioAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function buildTelemetryVoiceBriefing(summary: Record<string, unknown>, prompt: string): string {
  const nation = String(summary.nationName ?? 'your state');
  const yearLabel = String(summary.yearLabel ?? '');
  const treasury = Number(summary.treasury ?? 0);
  const currency = String(summary.currencyCode ?? 'credits');
  const stability = Number(summary.stability ?? 70);
  const foodNet = Number(summary.foodNet ?? 0);
  const energyNet = Number(summary.energyNet ?? 0);
  const indNet = Number(summary.industrialNet ?? 0);
  const activeWars = Array.isArray(summary.activeWars) ? (summary.activeWars as string[]) : [];
  const activeTreaties = Array.isArray(summary.activeTreaties) ? (summary.activeTreaties as string[]) : [];
  const hasPendingDecision = Boolean(summary.hasPendingDecision);

  const positives: string[] = [];
  const warnings: string[] = [];

  if (treasury >= 800) positives.push(`treasury reserves stand healthy at ${treasury.toLocaleString()} ${currency}`);
  else if (treasury < 300) warnings.push(`treasury liquidity is tight at ${treasury.toLocaleString()} ${currency}`);

  if (stability >= 68) positives.push(`domestic stability is solid at ${stability} percent`);
  else warnings.push(`domestic stability has dipped to ${stability} percent`);

  if (indNet >= 0 && foodNet >= 0 && energyNet >= 0) {
    positives.push('food, energy, and industrial supply lines are all running in surplus');
  } else {
    if (foodNet < 0) warnings.push(`grain output shows a deficit of ${foodNet}`);
    if (energyNet < 0) warnings.push(`energy output is running a shortfall of ${energyNet}`);
    if (indNet < 0) warnings.push(`industrial capacity is strained at ${indNet}`);
  }

  if (activeWars.length > 0) {
    warnings.push(`we are actively engaged in conflict with ${activeWars.join(', ')}`);
  } else if (activeTreaties.length > 0) {
    positives.push(`diplomatic treaties are active with ${activeTreaties.slice(0, 2).join(' and ')}`);
  }

  if (hasPendingDecision) {
    warnings.push('your cabinet is awaiting an executive directive in the Government panel');
  }

  const lowerPrompt = prompt.toLowerCase();
  const focusClause = lowerPrompt.includes('war') || lowerPrompt.includes('frontline')
    ? 'Keep armored spearhead arrows supplied, fortify vulnerable border provinces with defensive shields, and push for war score before opening peace talks.'
    : lowerPrompt.includes('diploma') || lowerPrompt.includes('ir') || lowerPrompt.includes('summit')
      ? 'Leverage multilateral summit resolutions and targeted trade pacts to strengthen your international standing while keeping deterrence ready.'
      : 'Balance provincial tax revenue against stability and maintain strategic reserves along contested borders.';

  const goodPart =
    positives.length > 0
      ? `On the positive side for ${nation} in ${yearLabel}, ${positives.join(', and ')}.`
      : `For ${nation} in ${yearLabel}, core state institutions remain intact.`;
  const warnPart =
    warnings.length > 0
      ? `However, watch carefully because ${warnings.join('; ')}.`
      : 'No acute domestic or supply-line emergencies are detected right now.';

  return `${goodPart} ${warnPart} ${focusClause}`;
}

function getMapsServerKey(): string {
  return (
    process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    ''
  );
}

// 15-minute cache for World Bank Open Data
const worldBankCache = new Map<string, { expiresAt: number; payload: unknown }>();
const WORLD_BANK_TTL_MS = 15 * 60 * 1000;

// Short caches & cooldown for Gemini endpoints to preserve Free Tier quota
const advisorCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
const groundingCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
const historyQaCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
let hydrogenCooldownUntil = 0;

function extractErrorStatus(err: unknown): number {
  const anyErr = err as { status?: number; message?: string };
  if (typeof anyErr?.status === 'number') return anyErr.status;
  if (typeof anyErr?.message === 'string') {
    if (anyErr.message.includes('429')) return 429;
    if (anyErr.message.includes('503')) return 503;
  }
  return 502;
}

async function fetchWorldBankIndicator(iso3: string, indicator: string) {
  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(iso3)}/indicator/${encodeURIComponent(
    indicator
  )}?format=json&per_page=6`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!resp.ok) {
    throw new Error(`World Bank HTTP ${resp.status}`);
  }
  const json = (await resp.json()) as unknown[];
  const rows = Array.isArray(json) && Array.isArray(json[1]) ? (json[1] as Array<Record<string, unknown>>) : [];
  const latest = rows.find((r) => r && r.value !== null && r.value !== undefined);
  return {
    value: typeof latest?.value === 'number' ? latest.value : null,
    date: typeof latest?.date === 'string' ? latest.date : null,
    countryName:
      latest?.country && typeof (latest.country as Record<string, unknown>).value === 'string'
        ? ((latest.country as Record<string, unknown>).value as string)
        : iso3,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // 1. Live configuration & dependency health status (never exposes secrets)
  app.get('/api/status', (_req, res) => {
    const hasGemini = Boolean(ai);
    const hasMaps = Boolean(getMapsServerKey());
    res.json({
      gemini: {
        configured: hasGemini,
        status: hasGemini ? 'ready' : 'missing_configuration',
      },
      googleMaps: {
        configured: hasMaps,
        status: hasMaps ? 'ready' : 'missing_configuration',
      },
      worldBank: {
        status: 'available',
      },
      wikimedia: {
        status: 'attributed_reference',
      },
      checkedAt: new Date().toISOString(),
    });
  });

  // 2. AI City & Nation Instructor / Strategic Advisor (Gemini Interactions API)
  app.post('/api/advisor', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        status: 'missing_configuration',
        message: 'Gemini AI Advisor is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 800) : '';
    const summary = req.body?.campaignSummary && typeof req.body.campaignSummary === 'object'
      ? req.body.campaignSummary
      : null;

    if (!prompt || !summary) {
      res.status(400).json({ message: 'Valid prompt and campaignSummary are required.' });
      return;
    }

    const cacheKey = `${prompt}::${JSON.stringify(summary)}`;
    const cached = advisorCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...cached.payload, cached: true });
      return;
    }

    const systemContext = [
      'You are the Chief Strategic Advisor in the global historical grand strategy simulator IMPERIA: GLOBAL STRATEGY & DIPLOMACY.',
      'You advise the player concisely (2 to 4 crisp sentences) based ONLY on the live CampaignState telemetry provided.',
      'You cannot modify treasury, provinces, treaties, or rules directly; you only recommend concrete province investments, technology research, diplomacy, or military deployments the player can execute in the HUD.',
      'Distinguish historically documented context from alternate-history developments and avoid fabricating real-world facts.',
      `Live Campaign Telemetry: ${JSON.stringify(summary)}`,
      `Player Question: ${prompt}`,
    ].join('\n\n');

    const candidateModels =
      Date.now() < hydrogenCooldownUntil
        ? ['gemini-3.5-flash-lite']
        : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

    let lastStatus = 502;
    for (const model of candidateModels) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: systemContext,
          store: false,
        });

        const reply = interaction.output_text?.trim() || 'Advisor reviewed your telemetry, but no text was returned.';
        const lower = reply.toLowerCase();
        let suggestedAction: string | undefined;
        if (lower.includes('research') || lower.includes('tech') || lower.includes('science')) {
          suggestedAction = 'open_tech';
        } else if (lower.includes('diploma') || lower.includes('trade pact') || lower.includes('alliance') || lower.includes('envoy')) {
          suggestedAction = 'open_diplomacy';
        } else if (lower.includes('army') || lower.includes('navy') || lower.includes('air') || lower.includes('defence') || lower.includes('military')) {
          suggestedAction = 'open_military';
        } else if (lower.includes('treasury') || lower.includes('budget') || lower.includes('ledger') || lower.includes('tax')) {
          suggestedAction = 'open_economy';
        }

        const payload = {
          status: 'ok',
          model,
          reply,
          suggestedAction,
          timestamp: new Date().toISOString(),
        };
        advisorCache.set(cacheKey, { expiresAt: Date.now() + 90_000, payload });
        res.json(payload);
        return;
      } catch (err: unknown) {
        lastStatus = extractErrorStatus(err);
        if (model === 'gemini-4-hydrogen' && (lastStatus === 429 || lastStatus === 503)) {
          hydrogenCooldownUntil = Date.now() + 10 * 60 * 1000;
          console.warn(`Gemini advisor ${model} returned ${lastStatus}; falling back to gemini-3.5-flash-lite.`);
          continue;
        }
        if (lastStatus === 429 || lastStatus === 503) {
          console.warn(`Gemini advisor ${model} rate-limited/busy (${lastStatus}).`);
        } else {
          console.error('Gemini advisor error:', err);
        }
      }
    }

    res.status(lastStatus).json({
      status: lastStatus === 429 ? 'rate_limited' : lastStatus === 503 ? 'temporarily_busy' : 'upstream_error',
      message:
        lastStatus === 429
          ? 'Daily AI quota limit reached for now. Check your Gemini usage at https://aistudio.google.com/rate-limit — core grand strategy simulation continues normally.'
          : lastStatus === 503
          ? 'AI Advisor is temporarily busy due to high demand. Please retry in a moment — core simulation remains unaffected.'
          : 'AI Advisor request failed upstream. Core game simulation remains unaffected.',
    });
  });

  // 2b. Live Realistic Voice Hotline Briefing (Gemini Text + Gemini TTS v1beta with automatic resilient fallback)
  app.post('/api/advisor-call', async (req, res) => {
    const prompt =
      typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim().slice(0, 600)
        : 'Give me a live hotline briefing on what is going well and what is going wrong right now.';
    const summary =
      req.body?.campaignSummary && typeof req.body.campaignSummary === 'object'
        ? (req.body.campaignSummary as Record<string, unknown>)
        : null;
    const requestedVoice = req.body?.voice === 'Kore' ? 'Kore' : 'Charon';

    if (!summary) {
      res.status(400).json({ message: 'campaignSummary is required for advisor voice briefing.' });
      return;
    }

    let spokenScript = buildTelemetryVoiceBriefing(summary, prompt);
    let modelUsed = 'telemetry-briefing';

    if (ai) {
      const candidateModels =
        Date.now() < hydrogenCooldownUntil
          ? ['gemini-3.5-flash-lite']
          : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

      const callPrompt = [
        'You are the Chief Strategic Advisor speaking LIVE over a secure telephone hotline to the Head of State in IMPERIA.',
        'Speak naturally in 3 crisp, realistic conversational sentences (under 75 words, plain prose only—no markdown, no bullets, no emojis).',
        'Explicitly state: (1) what is going well in the state right now, (2) what is going wrong or threatening borders/economy/stability, and (3) one clear next action.',
        `Live Telemetry: ${JSON.stringify(summary)}`,
        `Leader asked: ${prompt}`,
      ].join('\n\n');

      for (const model of candidateModels) {
        try {
          const textRes = await ai.interactions.create({
            model,
            input: callPrompt,
            store: false,
          });
          const out = textRes.output_text?.trim();
          if (out) {
            spokenScript = out.replace(/[*_`#]/g, '');
            modelUsed = model;
            break;
          }
        } catch (err: unknown) {
          const st = extractErrorStatus(err);
          if (model === 'gemini-4-hydrogen' && (st === 429 || st === 503)) {
            hydrogenCooldownUntil = Date.now() + 10 * 60 * 1000;
            continue;
          }
          break;
        }
      }
    }

    let audioBase64: string | null = null;
    let audioMimeType: string | null = null;
    let voiceSource: 'gemini-tts' | 'browser-fallback' = 'browser-fallback';

    if (audioAi) {
      try {
        const ttsRes = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: spokenScript,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: 'Calm, realistic, authoritative Chief Strategic Advisor speaking over a secure presidential telephone hotline',
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ language: 'en-US', voice: requestedVoice }],
          },
          store: false,
        });
        const base64 = ttsRes.output_audio?.data;
        if (typeof base64 === 'string' && base64.length > 0) {
          audioBase64 = base64;
          audioMimeType = 'audio/wav';
          voiceSource = 'gemini-tts';
        }
      } catch (err: unknown) {
        const st = extractErrorStatus(err);
        console.warn(`Gemini TTS fallback to browser voice (${st}).`);
      }
    }

    res.json({
      status: 'ok',
      model: modelUsed,
      voice: requestedVoice,
      voiceSource,
      text: spokenScript,
      audioBase64,
      audioMimeType,
      timestamp: new Date().toISOString(),
    });
  });

  // 2c. Voice Hotline Speech-to-Text Transcription (Gemini audio transcription)
  app.post('/api/transcribe', async (req, res) => {
    const client = audioAi ?? ai;
    if (!client) {
      res.status(503).json({
        status: 'missing_configuration',
        message: 'Speech transcription is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const rawInput = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawBase64 = rawInput.includes(',') ? rawInput.split(',')[1] ?? '' : rawInput;
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const cleanMime = rawMime.startsWith('audio/') ? rawMime : 'audio/webm';

    if (rawBase64.length < 32 || rawBase64.length > 5_500_000) {
      res.status(400).json({ message: 'Valid base64 audio recording is required.' });
      return;
    }

    const candidates: Array<{ sdk: GoogleGenAI; model: string }> = [
      ...(audioAi ? [{ sdk: audioAi, model: 'gemini-3.5-transcribe' }] : []),
      ...(ai ? [{ sdk: ai, model: 'gemini-3.5-flash-lite' }] : []),
    ];

    let lastStatus = 502;
    for (const candidate of candidates) {
      try {
        const result = await candidate.sdk.interactions.create({
          model: candidate.model,
          input: [
            {
              type: 'audio',
              data: rawBase64,
              mime_type: cleanMime,
            },
            {
              type: 'text',
              text: 'Transcribe the spoken words accurately in plain English or the spoken language. Return only the transcription text with no commentary.',
            },
          ],
          store: false,
        });
        const text = result.output_text?.trim() ?? '';
        res.json({
          status: 'ok',
          model: candidate.model,
          text,
        });
        return;
      } catch (err: unknown) {
        lastStatus = extractErrorStatus(err);
        console.warn(`Audio transcription attempt (${candidate.model}) failed (${lastStatus}).`);
      }
    }

    res.status(lastStatus).json({
      status: lastStatus === 429 ? 'rate_limited' : 'unavailable',
      message: 'Voice transcription is temporarily unavailable. Type your hotline question below.',
    });
  });

  // 2d. History Learning Mode Q&A (Gemini Interactions API with Free-Tier Fallback)
  app.post('/api/history-qa', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        status: 'missing_configuration',
        message: 'History AI Q&A requires GEMINI_API_KEY on the server.',
      });
      return;
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 600) : '';
    const periodContext = typeof req.body?.periodContext === 'string' ? req.body.periodContext.trim().slice(0, 120) : '';

    if (!question) {
      res.status(400).json({ message: 'A valid historical question is required.' });
      return;
    }

    const cacheKey = `${question.toLowerCase()}::${periodContext.toLowerCase()}`;
    const cached = historyQaCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...cached.payload, cached: true });
      return;
    }

    const prompt = [
      'You are a scholarly World History & Geopolitics Tutor inside IMPERIA.',
      'Answer concisely in 3 to 5 accurate sentences. Explicitly distinguish well-documented historical facts from scholarly estimates or contested claims, and cite 1–2 reputable historical archives or reference works at the end.',
      periodContext ? `Focus Period / Topic: ${periodContext}` : '',
      `Student Question: ${question}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const candidateModels =
      Date.now() < hydrogenCooldownUntil
        ? ['gemini-3.5-flash-lite']
        : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

    let lastStatus = 502;
    for (const model of candidateModels) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: prompt,
          store: false,
        });
        const answer = interaction.output_text?.trim() || 'No historical answer was generated.';
        const payload = {
          status: 'ok',
          model,
          answer,
          timestamp: new Date().toISOString(),
        };
        historyQaCache.set(cacheKey, { expiresAt: Date.now() + 30 * 60_000, payload });
        res.json(payload);
        return;
      } catch (err: unknown) {
        lastStatus = extractErrorStatus(err);
        if (model === 'gemini-4-hydrogen' && (lastStatus === 429 || lastStatus === 503)) {
          hydrogenCooldownUntil = Date.now() + 10 * 60 * 1000;
          continue;
        }
      }
    }

    res.status(lastStatus).json({
      status: lastStatus === 429 ? 'rate_limited' : 'unavailable',
      message:
        lastStatus === 429
          ? 'Daily AI tutor quota reached for now. Core encyclopedia, timeline, and quizzes remain fully available.'
          : 'History AI Q&A is temporarily busy. Please try again shortly.',
    });
  });

  // 3. Google Maps Grounding Insights (Gemini Interactions API + google_maps tool)
  app.post('/api/maps/grounding', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        status: 'missing_configuration',
        message: 'Gemini Maps Grounding requires GEMINI_API_KEY on the server.',
      });
      return;
    }

    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 300) : '';
    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

    if (!query) {
      res.status(400).json({ message: 'Location query is required.' });
      return;
    }

    const cacheKey = `${query.toLowerCase()}::${hasCoords ? `${lat.toFixed(2)},${lng.toFixed(2)}` : 'no_coords'}`;
    const cached = groundingCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...cached.payload, status: 'cached' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Provide a concise civic, geographic, and landmark overview of ${query} for a world strategy explorer. Mention notable urban landmarks or historic districts.`,
        tools: [
          hasCoords
            ? {
                type: 'google_maps',
                latitude: lat,
                longitude: lng,
              }
            : {
                type: 'google_maps',
              },
        ],
        store: false,
      });

      const placesByUrl = new Map<string, { name?: string; url: string; reviewSnippets?: unknown[] }>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'google_maps_result') {
          for (const resultItem of step.result ?? []) {
            for (const place of resultItem.places ?? []) {
              if (place.url) {
                placesByUrl.set(place.url, {
                  name: place.name,
                  url: place.url,
                  reviewSnippets: place.review_snippets,
                });
              }
            }
          }
        } else if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'place_citation' && ann.url && !placesByUrl.has(ann.url)) {
                  placesByUrl.set(ann.url, {
                    name: ann.name,
                    url: ann.url,
                    reviewSnippets: ann.review_snippets,
                  });
                } else if (ann.type === 'url_citation' && ann.url && !placesByUrl.has(ann.url)) {
                  placesByUrl.set(ann.url, {
                    name: ann.title,
                    url: ann.url,
                  });
                }
              }
            }
          }
        }
      }

      const payload = {
        status: 'live',
        source: 'Gemini Google Maps Grounding',
        checkedAt: new Date().toISOString(),
        text: interaction.output_text ?? '',
        places: Array.from(placesByUrl.values()),
      };
      groundingCache.set(cacheKey, { expiresAt: Date.now() + 30 * 60_000, payload });
      res.json(payload);
    } catch (err: unknown) {
      const status = extractErrorStatus(err);
      if (status === 429 || status === 503) {
        console.warn(`Gemini maps grounding unavailable (${status}).`);
      } else {
        console.error('Gemini maps grounding error:', err);
      }
      res.status(status).json({
        status: 'unavailable',
        message:
          status === 429
            ? 'Daily landmark grounding quota reached. Try again later; Maps, Routes, Weather, and World Bank data remain available.'
            : status === 503
            ? 'Landmark grounding service is temporarily busy. Try refreshing shortly.'
            : 'Google Maps Grounding query failed upstream.',
      });
    }
  });

  // 4. Google Maps Platform Environment Proxy (Weather, Air Quality, Elevation)
  app.get('/api/maps/environment', async (req, res) => {
    const apiKey = getMapsServerKey();
    if (!apiKey) {
      res.status(503).json({
        status: 'missing_configuration',
        message: 'Google Maps Platform API key is not configured.',
      });
      return;
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ message: 'Valid numeric lat and lng query parameters are required.' });
      return;
    }

    let quotaExceeded = false;

    const weatherPromise = (async () => {
      try {
        const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
        url.searchParams.set('key', apiKey);
        url.searchParams.set('location.latitude', String(lat));
        url.searchParams.set('location.longitude', String(lng));
        const resp = await fetch(url.toString(), {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
          signal: AbortSignal.timeout(6500),
        });
        if (resp.status === 429) quotaExceeded = true;
        if (!resp.ok) {
          return { status: 'unavailable', error: `HTTP ${resp.status}` };
        }
        const data = (await resp.json()) as Record<string, unknown>;
        return {
          status: 'live',
          currentTime: data.currentTime ?? null,
          isDaytime: data.isDaytime ?? null,
          condition:
            (data.weatherCondition as Record<string, unknown> | undefined)?.description &&
            typeof ((data.weatherCondition as Record<string, unknown>).description as Record<string, unknown>).text === 'string'
              ? (((data.weatherCondition as Record<string, unknown>).description as Record<string, unknown>).text as string)
              : null,
          temperatureC: (data.temperature as Record<string, unknown> | undefined)?.degrees ?? null,
          humidityPct: data.relativeHumidity ?? null,
          windKph: ((data.wind as Record<string, unknown> | undefined)?.speed as Record<string, unknown> | undefined)?.value ?? null,
        };
      } catch {
        return { status: 'unavailable', error: 'Weather lookup failed' };
      }
    })();

    const airQualityPromise = (async () => {
      try {
        const resp = await fetch(
          `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
            },
            body: JSON.stringify({
              universalAqi: true,
              location: { latitude: lat, longitude: lng },
            }),
            signal: AbortSignal.timeout(6500),
          }
        );
        if (resp.status === 429) quotaExceeded = true;
        if (!resp.ok) {
          return { status: 'unavailable', error: `HTTP ${resp.status}` };
        }
        const data = (await resp.json()) as Record<string, unknown>;
        const indexes = Array.isArray(data.indexes) ? (data.indexes as Array<Record<string, unknown>>) : [];
        const primary = indexes[0] ?? null;
        return {
          status: 'live',
          dateTime: data.dateTime ?? null,
          aqi: primary?.aqi ?? null,
          category: primary?.category ?? null,
          dominantPollutant: primary?.dominantPollutant ?? null,
        };
      } catch {
        return { status: 'unavailable', error: 'Air quality lookup failed' };
      }
    })();

    const elevationPromise = (async () => {
      try {
        const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
        url.searchParams.set('locations', `${lat},${lng}`);
        url.searchParams.set('key', apiKey);
        url.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);
        const resp = await fetch(url.toString(), {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID },
          signal: AbortSignal.timeout(6500),
        });
        if (resp.status === 429) quotaExceeded = true;
        if (!resp.ok) {
          return { status: 'unavailable', error: `HTTP ${resp.status}` };
        }
        const data = (await resp.json()) as Record<string, unknown>;
        if (data.status === 'OVER_DAILY_LIMIT' || data.status === 'OVER_QUERY_LIMIT') {
          quotaExceeded = true;
        }
        if (data.status !== 'OK' || !Array.isArray(data.results) || data.results.length === 0) {
          return { status: 'unavailable', error: String(data.status ?? 'UNKNOWN') };
        }
        const first = data.results[0] as Record<string, unknown>;
        return {
          status: 'live',
          elevationMeters: typeof first.elevation === 'number' ? Math.round(first.elevation * 10) / 10 : null,
          resolutionMeters: typeof first.resolution === 'number' ? Math.round(first.resolution * 10) / 10 : null,
        };
      } catch {
        return { status: 'unavailable', error: 'Elevation lookup failed' };
      }
    })();

    const [weather, airQuality, elevation] = await Promise.all([
      weatherPromise,
      airQualityPromise,
      elevationPromise,
    ]);

    res.json({
      source: 'Google Maps Platform (Weather, Air Quality, Elevation)',
      checkedAt: new Date().toISOString(),
      quotaExceeded,
      weather,
      airQuality,
      elevation,
    });
  });

  // 5. World Bank Open Data Proxy (Live population, GDP, GDP per capita)
  app.get('/api/worldbank/:iso3', async (req, res) => {
    const iso3 = (req.params.iso3 || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (iso3.length !== 3) {
      res.status(400).json({ message: 'Valid 3-letter ISO3 country code is required.' });
      return;
    }

    const cached = worldBankCache.get(iso3);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...(cached.payload as Record<string, unknown>), status: 'cached' });
      return;
    }

    try {
      const [pop, gdp, gdpPerCapita] = await Promise.all([
        fetchWorldBankIndicator(iso3, 'SP.POP.TOTL'),
        fetchWorldBankIndicator(iso3, 'NY.GDP.MKTP.CD'),
        fetchWorldBankIndicator(iso3, 'NY.GDP.PCAP.CD'),
      ]);

      const payload = {
        status: 'live',
        iso3,
        countryName: pop.countryName || iso3,
        sourceName: 'World Bank Open Data (api.worldbank.org)',
        sourceUrl: `https://data.worldbank.org/country/${iso3}`,
        lastUpdated: new Date().toISOString(),
        indicators: {
          population: pop,
          gdpUsd: gdp,
          gdpPerCapitaUsd: gdpPerCapita,
        },
      };

      worldBankCache.set(iso3, {
        expiresAt: Date.now() + WORLD_BANK_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (err) {
      console.error(`World Bank fetch error for ${iso3}:`, err);
      res.status(502).json({
        status: 'unavailable',
        iso3,
        sourceName: 'World Bank Open Data',
        lastUpdated: new Date().toISOString(),
        message: 'Could not retrieve live World Bank indicators right now.',
      });
    }
  });

  // Mount Vite dev middleware or serve production static bundle
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IMPERIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start IMPERIA server:', err);
  process.exit(1);
});
