import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getAdvisorPersona } from '../sim/engine';
import type { CampaignState } from '../sim/types';
import { useGameStore } from '../store/gameStore';
import { ImperiaAiCrest } from './ImperiaCrests';

interface ChatMessage {
  id: string;
  role: 'advisor' | 'player';
  text: string;
  suggestedAction?: string;
}

interface AiAdvisorPanelProps {
  campaign: CampaignState;
  open: boolean;
  onClose: () => void;
}

function summarizeCampaignForAdvisor(c: CampaignState) {
  const activeMission = c.missions.find((m) => !m.completed);
  const ownedTerritories = c.territories.filter((t) => t.ownerId === 'player');
  const selectedTerritory = c.territories.find((t) => t.id === c.selectedTerritoryId);
  const avgSupply =
    ownedTerritories.length > 0
      ? Math.round(ownedTerritories.reduce((sum, t) => sum + t.supplyScore, 0) / ownedTerritories.length)
      : 0;

  return {
    nationName: c.nationName,
    capitalName: c.capitalName,
    worldMode: c.worldMode,
    historyPreference: c.historyPreference,
    eraLabel: c.eraLabel,
    yearLabel: c.yearLabel,
    difficulty: c.difficulty,
    currencyCode: c.currencyCode,
    treasury: c.treasury,
    taxRate: c.taxRate,
    mobilizationLaw: c.mobilizationLaw,
    foreignPolicyPosture: c.foreignPolicyPosture,
    populationMillions: Number((c.population / 1_000_000).toFixed(2)),
    territoryCount: ownedTerritories.length,
    selectedProvince: selectedTerritory
      ? `${selectedTerritory.name} (${selectedTerritory.ownerId === 'player' ? 'Controlled' : selectedTerritory.ownerName}, Supply ${selectedTerritory.supplyScore}%)`
      : c.capitalName,
    averageSupplyScore: avgSupply,
    happiness: Math.round(c.happiness),
    stability: Math.round(c.stability),
    tier: c.tier,
    energyNet: c.resources.energy.net,
    foodNet: c.resources.food.net,
    industrialNet: c.resources.industrialOutput.net,
    logisticsNet: c.resources.logisticsCapacity.net,
    researchPerDay: c.resources.researchPoints.produced,
    activeResearch: c.tech.activeTechId,
    armyStrength: c.military.armyStrength,
    navyStrength: c.military.navyStrength,
    airForceStrength: c.military.airForceStrength,
    activeWars: c.wars.filter((w) => w.active).map((w) => `${w.enemyName} (WS ${w.playerWarScore})`),
    battlePlansCount: c.battlePlans.filter((b) => b.ownerId === 'player').length,
    worldOrgName: c.worldOrg.orgName,
    worldOrgReputation: c.worldOrg.reputation,
    hasPendingDecision: Boolean(c.activeDecision),
    activeTreaties: c.diplomacy.filter((d) => d.treaty !== 'none').map((d) => `${d.name} (${d.treaty})`),
    activeMission: activeMission ? `${activeMission.title}: ${activeMission.description}` : 'All starter objectives completed',
  };
}

export const AiAdvisorPanel: React.FC<AiAdvisorPanelProps> = ({ campaign, open, onClose }) => {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const dispatchDismissAdvisorAlert = useGameStore((s) => s.dispatchDismissAdvisorAlert);

  const [mode, setMode] = useState<'chat' | 'call'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorNote, setErrorNote] = useState<string | null>(null);

  // Live Hotline Voice Call state
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [voiceActor, setVoiceActor] = useState<'Charon' | 'Kore'>('Charon');
  const [callSpeaking, setCallSpeaking] = useState(false);
  const [callLoading, setCallLoading] = useState(false);
  const [callTranscript, setCallTranscript] = useState<string>('');
  const [voiceSourceNote, setVoiceSourceNote] = useState<string>('');
  const [micListening, setMicListening] = useState(false);

  const greetedRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spokenAlertsRef = useRef<Set<string>>(new Set());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setCallSpeaking(false);
  };

  const speakWithBrowserFallback = (text: string, actor: 'Charon' | 'Kore') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setCallSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
      if (englishVoices.length > 0) {
        const preferred =
          actor === 'Kore'
            ? englishVoices.find((v) => /female|samantha|victoria|karen|zira|google uk english female/i.test(v.name))
            : englishVoices.find((v) => /male|daniel|alex|david|google uk english male/i.test(v.name));
        utter.voice = preferred ?? englishVoices[0];
      }
      utter.rate = 0.98;
      utter.pitch = actor === 'Kore' ? 1.05 : 0.92;
      utter.onstart = () => setCallSpeaking(true);
      utter.onend = () => setCallSpeaking(false);
      utter.onerror = () => setCallSpeaking(false);
      setCallSpeaking(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setCallSpeaking(false);
    }
  };

  const triggerVoiceBriefing = async (promptText: string) => {
    if (callLoading) return;
    stopAllAudio();
    setCallLoading(true);
    setErrorNote(null);

    try {
      const res = await fetch('/api/advisor-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          voice: voiceActor,
          campaignSummary: summarizeCampaignForAdvisor(campaign),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorNote(data?.message ?? 'Hotline briefing temporarily unavailable.');
        return;
      }

      const spokenText = String(data.text ?? 'Strategic hotline connected.');
      setCallTranscript(spokenText);
      setVoiceSourceNote(data.voiceSource === 'gemini-tts' ? `Gemini Neural Voice (${voiceActor})` : 'System Voice Audio');

      if (typeof data.audioBase64 === 'string' && data.audioBase64.length > 0) {
        const audio = new Audio(`data:${data.audioMimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onplay = () => setCallSpeaking(true);
        audio.onended = () => setCallSpeaking(false);
        audio.onerror = () => speakWithBrowserFallback(spokenText, voiceActor);
        await audio.play().catch(() => speakWithBrowserFallback(spokenText, voiceActor));
      } else {
        speakWithBrowserFallback(spokenText, voiceActor);
      }
    } catch {
      setErrorNote('Could not reach /api/advisor-call.');
    } finally {
      setCallLoading(false);
    }
  };

  const startLiveCall = () => {
    setMode('call');
    setCallActive(true);
    setCallSeconds(0);
    void triggerVoiceBriefing(
      'Give me an immediate secure hotline briefing on what is going well and what is going wrong right now.'
    );
  };

  const stopMicCapture = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setMicListening(false);
  };

  const endLiveCall = () => {
    stopAllAudio();
    stopMicCapture();
    setCallActive(false);
  };

  const transcribeRecordedBlob = async (blob: Blob) => {
    if (blob.size < 256) return;
    setCallLoading(true);
    setErrorNote(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to encode audio clip'));
        reader.readAsDataURL(blob);
      });
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorNote(data?.message ?? 'Could not transcribe voice recording.');
        return;
      }
      const spoken = typeof data?.text === 'string' ? data.text.trim() : '';
      if (spoken) {
        await triggerVoiceBriefing(spoken);
      } else {
        setErrorNote('No speech detected. Try speaking clearly or type your question below.');
      }
    } catch {
      setErrorNote('Voice upload failed. Type your hotline question below.');
    } finally {
      setCallLoading(false);
    }
  };

  const togglePushToTalk = async () => {
    if (micListening) {
      stopMicCapture();
      return;
    }

    setErrorNote(null);

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          audioChunksRef.current = [];
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
            mediaStreamRef.current = null;
          }
          setMicListening(false);
          void transcribeRecordedBlob(blob);
        };

        setMicListening(true);
        recorder.start();
        window.setTimeout(() => {
          if (mediaRecorderRef.current === recorder && recorder.state === 'recording') {
            recorder.stop();
          }
        }, 12_000);
        return;
      } catch {
        // Fallback to browser SpeechRecognition below if microphone permission or MediaRecorder fails
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorNote('Microphone access is unavailable here—use the quick voice prompts or text box below.');
      return;
    }

    const rec = new SpeechRec();
    recognitionRef.current = rec;
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (ev: any) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript;
      setMicListening(false);
      if (typeof spoken === 'string' && spoken.trim()) {
        void triggerVoiceBriefing(spoken.trim());
      }
    };
    rec.onerror = () => setMicListening(false);
    rec.onend = () => setMicListening(false);
    setMicListening(true);
    rec.start();
  };

  useEffect(() => {
    if (!callActive) return;
    const id = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [callActive]);

  useEffect(() => {
    if (!settings.instructorEnabled || !settings.instructorVoiceEnabled) return;
    const urgent = (campaign.advisorAlerts ?? []).find(
      (al) => al.severity === 'urgent' && !spokenAlertsRef.current.has(al.id)
    );
    if (urgent) {
      spokenAlertsRef.current.add(urgent.id);
      if (!callSpeaking && !callLoading) {
        speakWithBrowserFallback(`${urgent.title}. ${urgent.message}`, voiceActor);
      }
    }
  }, [campaign.advisorAlerts, settings.instructorEnabled, settings.instructorVoiceEnabled, voiceActor, callSpeaking, callLoading]);

  useEffect(() => {
    return () => {
      stopAllAudio();
      stopMicCapture();
    };
  }, []);

  const speakText = (text: string) => {
    if (!settings.instructorVoiceEnabled) return;
    speakWithBrowserFallback(text.slice(0, 320), voiceActor);
  };

  const askAdvisor = async (promptText: string, isAutoGreeting = false) => {
    if (!settings.instructorEnabled) return;
    setLoading(true);
    setErrorNote(null);

    if (!isAutoGreeting) {
      setMessages((prev) => [
        ...prev,
        { id: `p_${Date.now()}`, role: 'player', text: promptText },
      ]);
    }

    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          campaignSummary: summarizeCampaignForAdvisor(campaign),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorNote(data?.message ?? 'AI Advisor unavailable right now.');
        return;
      }

      const replyText = typeof data.reply === 'string' ? data.reply : 'Advisor could not formulate guidance.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'advisor',
          text: replyText,
          suggestedAction: data.suggestedAction,
        },
      ]);
      speakText(replyText);
    } catch {
      setErrorNote('Could not reach /api/advisor. Core grand strategy simulation continues uninterrupted.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (greetedRef.current !== campaign.id) {
      greetedRef.current = campaign.id;
      setMessages([]);
      setErrorNote(null);
      setCallTranscript('');
    }
  }, [campaign.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    if (mode === 'call') {
      if (!callActive) setCallActive(true);
      void triggerVoiceBriefing(trimmed);
    } else if (!loading) {
      void askAdvisor(trimmed);
    }
  };

  const quickPrompts = [
    'Give me a 2-sentence grand strategy briefing',
    'Which province investment or research should I prioritize?',
    'How are our treasury, trade pacts, and defense posture?',
  ];

  const activeMission = campaign.missions.find((m) => !m.completed);
  const ownedCount = campaign.territories.filter((t) => t.ownerId === 'player').length;
  const formattedTimer = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(callSeconds % 60).padStart(2, '0')}`;
  const advisorPersona = getAdvisorPersona(campaign);
  const alerts = campaign.advisorAlerts ?? [];

  return (
    <div
      className="pointer-events-auto fixed bottom-24 left-4 w-full max-w-sm bg-slate-950 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-30"
      role="complementary"
      aria-label={advisorPersona}
    >
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ImperiaAiCrest className="w-6 h-6 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">{advisorPersona}</div>
            <div className="text-[10px] text-slate-400 truncate">
              Advisory Counsel · {campaign.nationName} ({campaign.yearLabel})
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={callActive ? endLiveCall : startLiveCall}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
              callActive
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
            title={callActive ? 'End Live Advisor Call' : 'Call Strategic Advisor Live'}
          >
            {callActive ? <PhoneOff className="w-3 h-3" /> : <PhoneCall className="w-3 h-3" />}
            <span>{callActive ? 'Hang Up' : 'Call'}</span>
          </button>
          <button
            onClick={() => updateSettings({ instructorVoiceEnabled: !settings.instructorVoiceEnabled })}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            title={settings.instructorVoiceEnabled ? 'Mute advisor voice' : 'Enable advisor voice readout'}
          >
            {settings.instructorVoiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close AI Advisor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1.5 bg-slate-900/70 border-b border-slate-800 text-[11px]">
        <button
          onClick={() => setMode('chat')}
          className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
            mode === 'chat' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          Text Briefing
        </button>
        <button
          onClick={() => setMode('call')}
          className={`py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            mode === 'call' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <PhoneCall className="w-3 h-3" />
          <span>Live Hotline Call</span>
        </button>
      </div>

      {!settings.instructorEnabled ? (
        <div className="p-5 text-xs text-slate-400 space-y-2">
          <p>AI Advisor guidance is currently paused. Re-enable anytime to receive contextual strategy briefings.</p>
          <button
            onClick={() => updateSettings({ instructorEnabled: true })}
            className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold cursor-pointer"
          >
            Enable Advisor
          </button>
        </div>
      ) : mode === 'call' ? (
        <div className="p-4 space-y-3 text-xs">
          {/* Voice Persona & Hotline Status */}
          <div className="p-3.5 rounded-xl bg-slate-900 border border-emerald-500/35 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-400">
                  {callActive ? `Secure Line Connected · ${formattedTimer}` : 'Secure Presidential Hotline Ready'}
                </div>
                <div className="text-xs font-semibold text-white mt-0.5">
                  {advisorPersona} ({voiceActor})
                </div>
              </div>
              <select
                value={voiceActor}
                onChange={(e) => setVoiceActor(e.target.value as 'Charon' | 'Kore')}
                className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-amber-200"
              >
                <option value="Charon">Voice: Charon</option>
                <option value="Kore">Voice: Kore</option>
              </select>
            </div>

            {/* Voice Equalizer Waveform */}
            <div className="h-10 rounded-lg bg-slate-950 border border-slate-800 px-3 flex items-center justify-center gap-1.5">
              {[0.35, 0.7, 0.95, 0.55, 0.85, 1.0, 0.65, 0.9, 0.45, 0.75, 0.5].map((h, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-150 ${
                    callSpeaking ? 'bg-emerald-400' : callLoading ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                  style={{
                    height: callSpeaking ? `${Math.round(h * 28)}px` : '6px',
                  }}
                />
              ))}
              <span className="ml-2 text-[11px] text-slate-300">
                {callLoading
                  ? 'Analyzing live telemetry...'
                  : callSpeaking
                    ? 'Speaking live...'
                    : callActive
                      ? 'Listening / Ready'
                      : 'Press Call Advisor'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!callActive ? (
                <button
                  onClick={startLiveCall}
                  className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call Advisor Live</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={togglePushToTalk}
                    className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      micListening
                        ? 'bg-rose-500 text-white'
                        : 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200'
                    }`}
                  >
                    {micListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{micListening ? 'Stop Mic' : 'Push-to-Talk'}</span>
                  </button>
                  <button
                    onClick={endLiveCall}
                    className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                  >
                    End
                  </button>
                </>
              )}
            </div>
          </div>

          {callTranscript && (
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-amber-300 font-semibold">
                <span>Live Voice Transcript</span>
                {voiceSourceNote && <span className="text-slate-400">{voiceSourceNote}</span>}
              </div>
              <p className="text-slate-200 leading-relaxed">{callTranscript}</p>
            </div>
          )}

          {errorNote && (
            <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorNote}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Good vs Bad Report', prompt: 'Evaluate what is going well and what is going wrong in our empire right now.' },
              { label: 'War & Frontlines', prompt: 'Brief me on our war readiness, battle plan arrows, and border defense.' },
              { label: 'IR & Diplomacy', prompt: 'What diplomatic treaties, sanctions, or summit resolutions should we push next?' },
            ].map((item) => (
              <button
                key={item.label}
                disabled={callLoading}
                onClick={() => {
                  if (!callActive) setCallActive(true);
                  void triggerVoiceBriefing(item.prompt);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-emerald-300 cursor-pointer disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="pt-1 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask over hotline..."
              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={callLoading || !input.trim()}
              className="p-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 disabled:opacity-40 cursor-pointer"
              aria-label="Speak question over hotline"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="max-h-64 overflow-y-auto wc-scroll p-3.5 space-y-2.5 text-xs">
            {alerts.length > 0 && (
              <div className="space-y-2">
                {alerts.slice(0, 3).map((al) => (
                  <div
                    key={al.id}
                    className={`p-2.5 rounded-xl border space-y-1.5 ${
                      al.severity === 'urgent'
                        ? 'bg-rose-950/45 border-rose-500/50 text-rose-100'
                        : al.severity === 'warning'
                          ? 'bg-amber-950/35 border-amber-500/45 text-amber-100'
                          : 'bg-sky-950/35 border-sky-500/40 text-sky-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold">{al.title}</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">{al.yearLabel}</span>
                    </div>
                    <p className="text-[11px] text-slate-200 leading-snug">{al.message}</p>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {al.suggestedDrawer ? (
                        <button
                          onClick={() => setActiveDrawer(al.suggestedDrawer!)}
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-[10px] font-semibold text-amber-300 cursor-pointer"
                        >
                          Open {al.suggestedDrawer}
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        onClick={() => dispatchDismissAdvisorAlert(al.id)}
                        className="px-2 py-1 rounded text-[10px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {messages.length === 0 && !loading && !errorNote && (
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5 text-slate-300">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{campaign.nationName} Strategic Snapshot</span>
                </div>
                <p className="leading-relaxed">
                  Treasury: <strong className="text-white">{campaign.treasury.toLocaleString()} {campaign.currencyCode}</strong> · Provinces:{' '}
                  <strong className="text-white">{ownedCount}</strong> · Pop:{' '}
                  <strong className="text-white">{(campaign.population / 1_000_000).toFixed(1)}M</strong> · Industry{' '}
                  {campaign.resources.industrialOutput.net >= 0 ? '+' : ''}{campaign.resources.industrialOutput.net} · Food{' '}
                  {campaign.resources.food.net >= 0 ? '+' : ''}{campaign.resources.food.net}.
                </p>
                {activeMission && (
                  <p className="text-[11px] text-slate-400">
                    Next Objective: {activeMission.title}
                  </p>
                )}
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 rounded-xl leading-relaxed ${
                  m.role === 'advisor'
                    ? 'bg-slate-900 border border-slate-800 text-slate-200'
                    : 'bg-amber-400/15 border border-amber-400/30 text-amber-100 ml-6'
                }`}
              >
                <div>{m.text}</div>
                {m.suggestedAction === 'open_economy' && (
                  <button
                    onClick={() => setActiveDrawer('economy')}
                    className="mt-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-medium cursor-pointer"
                  >
                    Inspect Treasury Ledger
                  </button>
                )}
                {m.suggestedAction === 'open_tech' && (
                  <button
                    onClick={() => setActiveDrawer('tech')}
                    className="mt-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-medium cursor-pointer"
                  >
                    Open Research Tree
                  </button>
                )}
                {m.suggestedAction === 'open_diplomacy' && (
                  <button
                    onClick={() => setActiveDrawer('diplomacy')}
                    className="mt-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-medium cursor-pointer"
                  >
                    Open Diplomacy Desk
                  </button>
                )}
                {m.suggestedAction === 'open_military' && (
                  <button
                    onClick={() => setActiveDrawer('military')}
                    className="mt-2 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 text-[11px] font-medium cursor-pointer"
                  >
                    Open Armed Forces Command
                  </button>
                )}
              </div>
            ))}
            {loading && <div className="text-amber-300/80 italic">Advisor is reviewing national telemetry...</div>}
            {errorNote && (
              <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{errorNote}</span>
              </div>
            )}
          </div>

          <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                disabled={loading}
                onClick={() => void askAdvisor(qp)}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 cursor-pointer disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your strategic advisor..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-40 cursor-pointer"
              aria-label="Send question to advisor"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
