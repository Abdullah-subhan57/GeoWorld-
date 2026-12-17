import React from 'react';
import {
  BookOpen,
  Cloud,
  Compass,
  FolderOpen,
  Globe2,
  GraduationCap,
  History,
  Info,
  LogIn,
  LogOut,
  Play,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react';
import { t } from '../data/i18n';
import { useGameStore } from '../store/gameStore';
import { FlagBadge } from './FlagBadge';

export const MainMenu: React.FC = () => {
  const {
    navigate,
    lastActiveCampaign,
    resumeLastCampaign,
    savedCampaigns,
    cloudCampaigns,
    authReady,
    authUser,
    cloudBusy,
    signInGoogle,
    signOutGoogle,
    settings,
  } = useGameStore();

  const lang = settings.language;
  const totalUniqueSaves = new Set([...savedCampaigns.map((c) => c.id), ...cloudCampaigns.map((c) => c.id)]).size;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1019] text-[#eef2f6]">
      {/* Cinematic slow-panning grand strategy backdrop */}
      <img
        src="/src/assets/images/worldcraft_menu_backdrop_1797349756126.jpg"
        alt="IMPERIA strategic world panorama"
        className="absolute inset-0 w-full h-full object-cover animate-slow-pan opacity-80"
        referrerPolicy="no-referrer"
      />

      {/* Measured contrast scrims */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#070b12]/95 via-[#070b12]/74 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070b12]/90 via-transparent to-[#070b12]/45" />

      <div className="relative z-10 h-full max-w-[1440px] mx-auto px-6 md:px-14 py-7 flex flex-col justify-between">
        {/* Top Emblem & Title Lockup */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <svg viewBox="0 0 44 44" className="w-11 h-11 shrink-0" aria-hidden="true">
              <circle cx="22" cy="22" r="20" fill="#101826" stroke="#d9b35c" strokeWidth="1.6" />
              <ellipse cx="22" cy="22" rx="10" ry="20" fill="none" stroke="#d9b35c" strokeWidth="1" opacity="0.65" />
              <line x1="2" y1="22" x2="42" y2="22" stroke="#d9b35c" strokeWidth="1" opacity="0.65" />
              <polygon points="22,7 26.5,22 22,37 17.5,22" fill="#d9b35c" opacity="0.92" />
            </svg>
            <div>
              <h1
                className="text-2xl md:text-3xl font-bold tracking-[0.18em] text-[#f8f3e6]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                IMPERIA
              </h1>
              <p className="text-[11px] md:text-xs text-amber-300/90 tracking-[0.16em] uppercase font-semibold">
                GLOBAL STRATEGY &amp; DIPLOMACY · <span className="text-slate-300 font-normal normal-case tracking-wide">{t('tagline', lang)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {authReady && (
              authUser ? (
                <div className="flex items-center gap-2.5 bg-[#101826]/90 border border-emerald-500/35 rounded-lg px-3 py-2">
                  <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="text-left leading-tight">
                    <div className="text-xs font-semibold text-white truncate max-w-[140px]">
                      {authUser.displayName || authUser.email || 'Commander'}
                    </div>
                    <div className="text-[10px] text-emerald-300">
                      {cloudBusy ? 'Syncing Cloud...' : `Cloud Sync · ${cloudCampaigns.length} saves`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signOutGoogle()}
                    className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInGoogle()}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#101826]/90 hover:bg-[#19263c] border border-amber-500/40 text-amber-100 text-xs font-semibold cursor-pointer transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sign in with Google (Cloud Sync)</span>
                </button>
              )
            )}

            {lastActiveCampaign && (
              <div className="hidden md:flex items-center gap-3 bg-[#101826]/85 border border-amber-500/25 rounded-lg px-4 py-2">
                <FlagBadge flag={lastActiveCampaign.flag} className="w-9 h-6" />
                <div className="text-left">
                  <div className="text-xs text-slate-400">Active Campaign · {lastActiveCampaign.yearLabel}</div>
                  <div className="text-sm font-semibold text-amber-100">
                    {lastActiveCampaign.nationName}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Split Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end my-auto py-3">
          <div className="lg:col-span-5 space-y-2.5 max-w-md">
            {lastActiveCampaign && (
              <button
                type="button"
                onClick={() => void resumeLastCampaign()}
                className="w-full flex items-center justify-between px-5 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-all duration-150 cursor-pointer shadow-lg shadow-amber-950/30"
              >
                <span className="flex items-center gap-3">
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t('continueCampaign', lang)}</span>
                </span>
                <span className="text-xs font-medium opacity-80 truncate max-w-[160px]">
                  {lastActiveCampaign.capitalName}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('CAMPAIGN_SETUP', 'historical')}
              className={`w-full flex items-center justify-between px-5 py-3.5 rounded-lg font-semibold transition-all duration-150 cursor-pointer ${
                lastActiveCampaign
                  ? 'bg-[#131d2e]/90 hover:bg-[#1a273d] text-slate-100 border border-slate-700/80'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-950/30'
              }`}
            >
              <span className="flex items-center gap-3">
                <Plus className="w-4 h-4" />
                <span>{t('newCampaign', lang)}</span>
              </span>
              <span className="text-xs opacity-75">Select Era &amp; Nation</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('LOAD_CAMPAIGN')}
              disabled={totalUniqueSaves === 0 && !authUser}
              className="w-full flex items-center justify-between px-5 py-3 rounded-lg bg-[#101826]/85 hover:bg-[#182438] disabled:opacity-45 disabled:cursor-not-allowed text-slate-200 border border-slate-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-medium">
                <FolderOpen className="w-4 h-4 text-amber-400" />
                <span>{t('loadCampaign', lang)}</span>
              </span>
              <span className="text-xs text-slate-400 tabular-nums">{totalUniqueSaves} saved</span>
            </button>

            <div className="pt-1.5 pb-0.5 border-t border-slate-800/80" />

            {/* Core Pillar Entry Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate('CAMPAIGN_SETUP', 'historical')}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#101826]/85 hover:bg-[#19263c] text-slate-100 border border-slate-800 hover:border-amber-500/40 transition-colors text-sm font-medium cursor-pointer"
              >
                <History className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{t('historicalTimeline', lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('CAMPAIGN_SETUP', 'modern')}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#101826]/85 hover:bg-[#19263c] text-slate-100 border border-slate-800 hover:border-sky-400/40 transition-colors text-sm font-medium cursor-pointer"
              >
                <Globe2 className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{t('modernWorld', lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('CAMPAIGN_SETUP', 'fictional')}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#101826]/85 hover:bg-[#19263c] text-slate-100 border border-slate-800 hover:border-emerald-400/40 transition-colors text-sm font-medium cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="whitespace-nowrap truncate">{t('fictionalSandbox', lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('WORLD_EXPLORER')}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#101826]/85 hover:bg-[#19263c] text-slate-100 border border-slate-800 hover:border-amber-400/40 transition-colors text-sm font-medium cursor-pointer"
              >
                <Compass className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap truncate">{t('worldExplorer', lang)}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('HISTORY_LEARNING')}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#101826]/85 hover:bg-[#19263c] text-amber-100 border border-amber-500/30 transition-colors text-sm font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span>{t('historyLearning', lang)}</span>
              </span>
              <span className="text-[11px] text-amber-300/80">Atlas · Sources · Quiz</span>
            </button>

            {/* Utility Navigation */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => navigate('TUTORIALS')}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0d1420]/80 hover:bg-[#162133] text-slate-300 hover:text-white border border-slate-800/80 text-xs font-medium transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t('tutorials', lang)}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('SETTINGS')}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0d1420]/80 hover:bg-[#162133] text-slate-300 hover:text-white border border-slate-800/80 text-xs font-medium transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>{t('settings', lang)}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('CREDITS')}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0d1420]/80 hover:bg-[#162133] text-slate-300 hover:text-white border border-slate-800/80 text-xs font-medium transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{t('credits', lang)}</span>
              </button>
            </div>
          </div>

          {/* Right Editorial Feature Showcase */}
          <div className="hidden lg:block lg:col-span-7 pl-10 pb-2">
            <div className="max-w-lg ml-auto bg-[#0b1019]/80 border border-white/10 rounded-xl p-6 space-y-4">
              <div className="text-xs text-amber-300 font-medium tracking-wider">
                Global Historical Grand Strategy Simulator
              </div>
              <h2
                className="text-2xl font-semibold text-white leading-snug"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Command empires across 3D Earth, 2D strategic layers, and live satellite recon.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Every decision has consequences. Every territory has context. Govern documented historical states from 1279 BCE through World War II and the Cold War, lead modern nations, or study original realms in Fictional Sandbox.
              </p>
              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/10 text-xs">
                <div>
                  <div className="text-slate-400">Map Architecture</div>
                  <div className="text-slate-100 font-semibold mt-0.5">3D Globe + 10 Layers</div>
                </div>
                <div>
                  <div className="text-slate-400">Historical Span</div>
                  <div className="text-slate-100 font-semibold mt-0.5">1279 BCE – 2026 CE</div>
                </div>
                <div>
                  <div className="text-slate-400">Real Geography</div>
                  <div className="text-slate-100 font-semibold mt-0.5">Satellite &amp; Routes</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Hints Line */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400 border-t border-white/10 pt-3">
          <span>3D Globe Drag Orbit · Scroll Zoom · Click Provinces to Invest &amp; Deploy · 10 Strategic Map Layers</span>
          <span>Local IndexedDB &amp; optional Google Cloud Sync persistence</span>
        </div>
      </div>
    </div>
  );
};
