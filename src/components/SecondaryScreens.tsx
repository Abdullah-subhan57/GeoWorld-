import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  FolderOpen,
  LogIn,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { LANGUAGE_LABELS, type LanguageCode } from '../data/i18n';
import { useGameStore } from '../store/gameStore';
import type { GraphicsQuality } from '../storage/campaignDb';
import { FlagBadge } from './FlagBadge';

export const LoadCampaignScreen: React.FC = () => {
  const {
    savedCampaigns,
    cloudCampaigns,
    authUser,
    cloudBusy,
    signInGoogle,
    syncCloudData,
    loadCampaignSlot,
    deleteCampaignSlot,
    navigate,
  } = useGameStore();

  const mergedCampaigns = useMemo(() => {
    const cloudIds = new Set(cloudCampaigns.map((c) => c.id));
    const localIds = new Set(savedCampaigns.map((c) => c.id));
    const byId = new Map<string, { campaign: (typeof savedCampaigns)[number]; isCloud: boolean; isLocal: boolean }>();
    for (const c of savedCampaigns) {
      byId.set(c.id, { campaign: c, isCloud: cloudIds.has(c.id), isLocal: true });
    }
    for (const c of cloudCampaigns) {
      const existing = byId.get(c.id);
      if (!existing || c.updatedAt > existing.campaign.updatedAt) {
        byId.set(c.id, { campaign: c, isCloud: true, isLocal: localIds.has(c.id) });
      }
    }
    return [...byId.values()].sort((a, b) => b.campaign.updatedAt - a.campaign.updatedAt);
  }, [savedCampaigns, cloudCampaigns]);

  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800 bg-[#0d1420]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('MAIN_MENU')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
          <h1 className="text-lg font-bold text-amber-100" style={{ fontFamily: 'var(--font-display)' }}>
            Load Saved Campaign
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {authUser ? (
            <button
              type="button"
              onClick={() => void syncCloudData()}
              disabled={cloudBusy}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-xs font-semibold text-emerald-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
              <span>{cloudBusy ? 'Syncing Cloud...' : 'Refresh Cloud Saves'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to Sync Cloud Saves</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-10 max-w-4xl mx-auto w-full space-y-3">
        {mergedCampaigns.length === 0 ? (
          <div className="p-8 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-sm text-slate-400">
            No saved campaigns found yet. Start a New Campaign to save progress automatically in IndexedDB and Firestore Cloud Sync.
          </div>
        ) : (
          mergedCampaigns.map(({ campaign: c, isCloud, isLocal }) => (
            <div
              key={c.id}
              className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <FlagBadge flag={c.flag} className="w-12 h-8" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{c.slotName}</span>
                    {isCloud && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300">
                        <Cloud className="w-3 h-3" />
                        Cloud
                      </span>
                    )}
                    {isLocal && (
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-300">
                        Local
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    {c.nationName} · {c.yearLabel} · {c.tier} · Pop: {c.population.toLocaleString()} · Treasury:{' '}
                    {c.treasury.toLocaleString()} {c.currencyCode}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Last saved {new Date(c.updatedAt).toLocaleString()} · Difficulty: {c.difficulty}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadCampaignSlot(c)}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Load</span>
                </button>
                <button
                  type="button"
                  onClick={() => void deleteCampaignSlot(c.id)}
                  aria-label="Delete campaign"
                  className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface ApiStatusResponse {
  gemini: { configured: boolean; status: string };
  googleMaps: { configured: boolean; status: string };
  worldBank: { status: string };
  wikimedia: { status: string };
  checkedAt: string;
}

export const SettingsScreen: React.FC = () => {
  const { settings, updateSettings, navigate } = useGameStore();
  const [apiStatus, setApiStatus] = useState<ApiStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const checkApis = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        setApiStatus((await res.json()) as ApiStatusResponse);
      }
    } catch {
      setApiStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void checkApis();
  }, []);

  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col">
      <header className="flex items-center gap-4 px-6 py-4 border-b border-slate-800 bg-[#0d1420]">
        <button
          type="button"
          onClick={() => navigate('MAIN_MENU')}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
        <h1 className="text-lg font-bold text-amber-100" style={{ fontFamily: 'var(--font-display)' }}>
          Game Settings & Service Status
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-10 max-w-4xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold text-amber-300">Gameplay & Graphics</h2>

            <div className="space-y-1.5">
              <div className="text-xs text-slate-400">3D Graphics Quality</div>
              <div className="flex gap-1.5">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void updateSettings({ graphicsQuality: q })}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Camera Pan & Orbit Speed</span>
                <span className="tabular-nums text-slate-200">{settings.cameraSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={settings.cameraSpeed}
                onChange={(e) => void updateSettings({ cameraSpeed: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs text-slate-400">Interface Language</div>
              <select
                value={settings.language}
                onChange={(e) => void updateSettings({ language: e.target.value as LanguageCode })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              >
                {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold text-amber-300">Audio & AI Instructor</h2>

            <button
              type="button"
              onClick={() => void updateSettings({ muted: !settings.muted })}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-sm cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {settings.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                <span>Sound Effects</span>
              </span>
              <span className="text-xs font-semibold text-slate-300">{settings.muted ? 'Muted' : 'Enabled'}</span>
            </button>

            <button
              type="button"
              onClick={() => void updateSettings({ instructorEnabled: !settings.instructorEnabled })}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-sm cursor-pointer"
            >
              <span>AI Game Instructor</span>
              <span className="text-xs font-semibold text-slate-300">
                {settings.instructorEnabled ? 'Active' : 'Disabled'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void updateSettings({ instructorVoiceEnabled: !settings.instructorVoiceEnabled })}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-sm cursor-pointer"
            >
              <span>Spoken Guidance (Browser TTS)</span>
              <span className="text-xs font-semibold text-slate-300">
                {settings.instructorVoiceEnabled ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        {/* Service Connection Status (Never asks for or exposes keys) */}
        <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">External Service Configuration Status</h2>
              <p className="text-xs text-slate-400">
                Core strategic simulation runs 100% deterministically even when external live services are unavailable.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void checkApis()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {apiStatus && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                <span>Gemini AI Advisor</span>
                <span className="flex items-center gap-1.5 font-medium">
                  {apiStatus.gemini.configured ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Connected</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">Missing configuration</span>
                    </>
                  )}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                <span>Google Maps Platform</span>
                <span className="flex items-center gap-1.5 font-medium">
                  {apiStatus.googleMaps.configured ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Connected</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">Missing configuration</span>
                    </>
                  )}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                <span>World Bank Open Data</span>
                <span className="text-emerald-300 font-medium">{apiStatus.worldBank.status}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                <span>Last Checked</span>
                <span className="text-slate-300 tabular-nums">
                  {new Date(apiStatus.checkedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const TutorialsScreen: React.FC = () => {
  const { navigate } = useGameStore();
  const guides = [
    {
      title: '1. 3D Earth Globe, 2D Map & Satellite Recon',
      body: 'Switch seamlessly between the interactive 3D Earth Globe, the 2D Strategic Map with 10 independent cartographic layers (Political, Physical, Population, Economic, Military, Diplomatic, Infrastructure, Trade, Administrative, Historical), and real-world 2D/3D Satellite Recon.',
    },
    {
      title: '2. Direct Province Investments & Supply Lines',
      body: 'Select any territory directly on the globe or 2D map to fund Railways & Power Grids, Industrial Complexes, Agrarian Estates, Universities, Deepwater Ports, or Border Fortifications. Coastal sea lanes and friendly borders directly strengthen provincial Supply Scores.',
    },
    {
      title: '3. Economy, Research & Historical Eras',
      body: 'Taxation, industrial exports, and maritime trade flow into a single-entry Treasury Ledger with clean 30-day Monthly Settlements. Advance through 12 era-grounded technologies—and note that Air Force squadrons remain locked before 1910 CE unless Aviation & Radar is researched.',
    },
    {
      title: '4. Diplomacy, Armed Forces & History Learning',
      body: 'Use Diplomacy to dispatch envoys, sign Trade Pacts, or forge Alliances with neighboring AI powers operating under fair fiscal parity. Redeploy Army, Navy, and Air forces across adjacent borders and sea corridors, or visit History Learning Mode anytime for primary-source encyclopedias and quizzes.',
    },
  ];

  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col">
      <header className="flex items-center gap-4 px-6 py-4 border-b border-slate-800 bg-[#0d1420]">
        <button
          type="button"
          onClick={() => navigate('MAIN_MENU')}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
        <h1 className="text-lg font-bold text-amber-100" style={{ fontFamily: 'var(--font-display)' }}>
          Commander Field Guide & Tutorials
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-10 max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-5 content-start">
        {guides.map((g) => (
          <div key={g.title} className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
            <h2 className="text-base font-semibold text-amber-300">{g.title}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{g.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CreditsScreen: React.FC = () => {
  const { navigate } = useGameStore();
  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col">
      <header className="flex items-center gap-4 px-6 py-4 border-b border-slate-800 bg-[#0d1420]">
        <button
          type="button"
          onClick={() => navigate('MAIN_MENU')}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
        <h1 className="text-lg font-bold text-amber-100" style={{ fontFamily: 'var(--font-display)' }}>
          Credits & Data Attribution
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-10 max-w-3xl mx-auto w-full space-y-5 text-sm text-slate-300">
        <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
          <h2 className="text-base font-semibold text-white">IMPERIA: GLOBAL STRATEGY &amp; DIPLOMACY Architecture</h2>
          <p>
            Built with React, TypeScript, Three.js PBR Earth Globe, Zustand, IndexedDB, Firebase Cloud Sync, Vitest, Express, Gemini AI, and Google Maps Platform.
          </p>
        </div>
        <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
          <h2 className="text-base font-semibold text-white">Data Sources & Epistemic Separation</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300">
            <li>
              <strong>Modern Demographics & Economics:</strong> World Bank Open Data API (live & verified baseline indicators).
            </li>
            <li>
              <strong>Historical Scenarios & Sources:</strong> Documented historical facts, estimated demographic statistics, and contested territorial claims clearly separated from alternate-history developments.
            </li>
            <li>
              <strong>Fictional Sandbox:</strong> Original Aethelgard & Valoria world created strictly separately from real-world history.
            </li>
            <li>
              <strong>Satellite Recon & Explorer:</strong> Google Maps Platform 2D Hybrid & 3D Photorealistic Satellite, Places (New), Routes, Elevation, Weather, and Air Quality APIs.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
