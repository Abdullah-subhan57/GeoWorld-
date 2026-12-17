import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Compass,
  Cpu,
  Factory,
  Focus,
  Globe,
  Globe2,
  GraduationCap,
  Handshake,
  Landmark,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Pause,
  Plane,
  Play,
  Satellite,
  Save,
  ScrollText,
  Settings,
  Shield,
  Ship,
  Smile,
  Swords,
  Train,
  Users,
  Wheat,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MAX_SUBSYSTEM_LEVEL,
  TERRITORY_PROJECT_COSTS,
  getTerritoryUpgradeCost,
} from '../sim/engine';
import { TECH_TREE } from '../sim/techTree';
import type { TerritoryProjectId } from '../sim/types';
import { useGameStore } from '../store/gameStore';
import { AiAdvisorPanel } from './AiAdvisorPanel';
import { CampaignSatelliteView } from './CampaignSatelliteView';
import { EarthGlobeViewport } from './EarthGlobeViewport';
import { FlagBadge } from './FlagBadge';
import { GameplayDrawers } from './GameplayDrawers';
import { ImperiaAiCrest } from './ImperiaCrests';
import { ProvinceSubsystemModal } from './ProvinceSubsystemModal';
import { StrategicMap2D } from './StrategicMap2D';

export const GameHUD: React.FC = () => {
  const campaign = useGameStore((s) => s.campaign);
  const mapViewMode = useGameStore((s) => s.mapViewMode);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const advisorOpen = useGameStore((s) => s.advisorOpen);
  const territoryDockOpen = useGameStore((s) => s.territoryDockOpen);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const tickSim = useGameStore((s) => s.tickSim);
  const setSimSpeed = useGameStore((s) => s.setSimSpeed);
  const togglePause = useGameStore((s) => s.togglePause);
  const setMapViewMode = useGameStore((s) => s.setMapViewMode);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setAdvisorOpen = useGameStore((s) => s.setAdvisorOpen);
  const setTerritoryDockOpen = useGameStore((s) => s.setTerritoryDockOpen);
  const issueCameraCommand = useGameStore((s) => s.issueCameraCommand);
  const saveCurrentCampaign = useGameStore((s) => s.saveCurrentCampaign);
  const dispatchRecruitForce = useGameStore((s) => s.dispatchRecruitForce);
  const dispatchTrainForces = useGameStore((s) => s.dispatchTrainForces);
  const dispatchRedeployForce = useGameStore((s) => s.dispatchRedeployForce);
  const dispatchDismissAdvisorAlert = useGameStore((s) => s.dispatchDismissAdvisorAlert);
  const selectedCountryName = useGameStore((s) => s.selectedCountryName);
  const navigate = useGameStore((s) => s.navigate);

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [stateMenuOpen, setStateMenuOpen] = useState(false);
  const [subsystemTab, setSubsystemTab] = useState<TerritoryProjectId | null>(null);
  const [commandDockTab, setCommandDockTab] = useState<'build' | 'forces' | 'intel'>('build');
  const [redeployTargetId, setRedeployTargetId] = useState<string>('');

  const saveRef = useRef(saveCurrentCampaign);
  saveRef.current = saveCurrentCampaign;

  // Simulation tick loop scaled by speed (1x = 1200ms, 2x = 600ms, 4x = 300ms)
  useEffect(() => {
    if (!campaign || campaign.paused || campaign.speed === 0 || pauseModalOpen) return;
    const intervalMs = campaign.speed === 4 ? 300 : campaign.speed === 2 ? 600 : 1200;
    const timer = window.setInterval(() => {
      tickSim(1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [campaign?.paused, campaign?.speed, pauseModalOpen, tickSim, campaign]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        togglePause(true);
        void saveRef.current(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [togglePause]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void saveRef.current(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Keyboard shortcuts: Space pause/resume, F focus selected territory, Esc close drawer/pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        issueCameraCommand('focus');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (activeDrawer !== 'none') setActiveDrawer('none');
        else setPauseModalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, togglePause, issueCameraCommand, setActiveDrawer]);

  const selectedTerritory = useMemo(() => {
    if (!campaign) return null;
    return (
      campaign.territories.find((t) => t.id === campaign.selectedTerritoryId) ??
      campaign.territories.find((t) => t.id === campaign.homeTerritoryId) ??
      campaign.territories[0] ??
      null
    );
  }, [campaign]);

  const ownedConnectableTargets = useMemo(() => {
    if (!campaign || !selectedTerritory) return [];
    return campaign.territories.filter(
      (t) =>
        t.id !== selectedTerritory.id &&
        t.ownerId === 'player' &&
        (selectedTerritory.adjacentIds.includes(t.id) ||
          selectedTerritory.seaLinks.includes(t.id) ||
          selectedTerritory.airSquadrons !== null)
    );
  }, [campaign, selectedTerritory]);

  useEffect(() => {
    if (ownedConnectableTargets.length > 0 && !ownedConnectableTargets.some((t) => t.id === redeployTargetId)) {
      setRedeployTargetId(ownedConnectableTargets[0].id);
    }
  }, [ownedConnectableTargets, redeployTargetId]);

  if (!campaign) return null;

  const activeMission = campaign.missions.find((m) => !m.completed);
  const activeWarsCount = campaign.wars.filter((w) => w.active).length;
  const hasPendingDecision = Boolean(campaign.activeDecision);
  const activeTechDef = campaign.tech.activeTechId
    ? TECH_TREE.find((t) => t.id === campaign.tech.activeTechId)
    : null;
  const isPlayerOwned = selectedTerritory?.ownerId === 'player';
  const advisorAlerts = campaign.advisorAlerts ?? [];
  const topAdvisorAlert = advisorAlerts[0] ?? null;

  const projectOrderButtons: Array<{ id: TerritoryProjectId; icon: React.ReactNode; shortLabel: string }> = [
    { id: 'infrastructure', icon: <Train className="w-3.5 h-3.5 text-amber-300" />, shortLabel: 'Rail & Grid' },
    { id: 'industry', icon: <Factory className="w-3.5 h-3.5 text-sky-300" />, shortLabel: 'Industry' },
    { id: 'agriculture', icon: <Wheat className="w-3.5 h-3.5 text-emerald-300" />, shortLabel: 'Agriculture' },
    { id: 'education', icon: <GraduationCap className="w-3.5 h-3.5 text-purple-300" />, shortLabel: 'Education' },
    { id: 'naval_port', icon: <Ship className="w-3.5 h-3.5 text-cyan-300" />, shortLabel: 'Naval Port' },
    { id: 'fortification', icon: <Shield className="w-3.5 h-3.5 text-rose-300" />, shortLabel: 'Forts & Air' },
  ];

  const stateNavItems = [
    { id: 'economy' as const, label: 'Economy', icon: Coins },
    { id: 'government' as const, label: 'Cabinet & Laws', icon: Landmark },
    { id: 'tech' as const, label: 'Technology', icon: Cpu },
    { id: 'diplomacy' as const, label: 'Diplomacy & IR', icon: Handshake },
    { id: 'military' as const, label: 'Armed Forces', icon: Swords },
    { id: 'world_map' as const, label: 'World Powers', icon: Globe2 },
    { id: 'missions' as const, label: 'Objectives', icon: CheckCircle2 },
    { id: 'events' as const, label: 'Chronicle', icon: ScrollText },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040812] select-none">
      {/* ================= PRIMARY MAP VIEWPORT (3D Globe / 2D Strategic / Satellite Recon) ================= */}
      {mapViewMode === 'globe3d' && <EarthGlobeViewport campaign={campaign} />}
      {mapViewMode === 'strategic2d' && <StrategicMap2D campaign={campaign} />}
      {mapViewMode === 'satellite' && <CampaignSatelliteView campaign={campaign} />}

      {/* ================= STRATEGIC COMMAND HUD OVERLAY ================= */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
        {/* TOP BAR */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          {/* Top-Left: Enlarged Nation Identity, Year, Leader & Vital Stats */}
          <div className="pointer-events-auto bg-slate-950/95 border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-xl flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <div className="flex items-center gap-3">
              <FlagBadge flag={campaign.flag} className="w-14 h-9 shrink-0 shadow-md" />
              <div>
                <div className="text-sm font-bold text-white leading-tight flex items-center gap-2">
                  <span style={{ fontFamily: 'var(--font-display)' }}>{campaign.nationName}</span>
                  <span className="text-xs text-amber-300 font-semibold tabular-nums">
                    {campaign.yearLabel}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 leading-tight mt-0.5">
                  {campaign.leader.name} · <span className="text-slate-400">{campaign.tier}</span>
                </div>
              </div>
            </div>

            <div className="h-5 w-px bg-slate-800 hidden sm:block" />

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 text-xs tabular-nums">
              <div className="flex items-center gap-1" title="National Treasury">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span className={`font-bold ${campaign.treasury < 0 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {campaign.treasury.toLocaleString()} {campaign.currencyCode}
                </span>
              </div>
              <div className="flex items-center gap-1" title="National Population">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span className="font-semibold text-white">
                  {(campaign.population / 1_000_000).toFixed(1)}M
                </span>
              </div>
              <div className="flex items-center gap-1" title="People's Happiness">
                <Smile className="w-3.5 h-3.5 text-amber-300" />
                <span className={`font-semibold ${campaign.happiness < 45 ? 'text-rose-300' : 'text-amber-200'}`}>
                  {Math.round(campaign.happiness)}%
                </span>
              </div>
              <div className="flex items-center gap-1" title="National Stability">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-semibold text-emerald-300">{Math.round(campaign.stability)}%</span>
              </div>
              <div className="hidden md:flex items-center gap-1" title="Active Forces (Army / Navy / Air)">
                <Swords className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-slate-200 font-semibold">
                  {campaign.military.armyStrength}A · {campaign.military.navyStrength}N
                  {campaign.military.airForceStrength !== null ? ` · ${campaign.military.airForceStrength}Air` : ''}
                </span>
              </div>
              {activeTechDef && (
                <button
                  onClick={() => setActiveDrawer('tech')}
                  className="hidden xl:flex items-center gap-1 text-sky-300 hover:text-white cursor-pointer"
                  title="Active Research Progress"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>{Math.round(campaign.tech.activeProgress)}%</span>
                </button>
              )}
            </div>
          </div>

          {/* Center-Top: 3 Map View Switcher (3D Globe | 2D Strategic | Satellite Recon) */}
          <div className="pointer-events-auto bg-slate-950/95 border border-slate-700/80 rounded-xl p-1 shadow-xl flex items-center gap-1 text-xs">
            <button
              onClick={() => setMapViewMode('globe3d')}
              className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                mapViewMode === 'globe3d'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">3D Globe</span>
            </button>
            <button
              onClick={() => setMapViewMode('strategic2d')}
              className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                mapViewMode === 'strategic2d'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">2D Strategic</span>
            </button>
            <button
              onClick={() => setMapViewMode('satellite')}
              className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                mapViewMode === 'satellite'
                  ? 'bg-sky-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Satellite</span>
            </button>
          </div>

          {/* Top-Right: Clock, Compact State Menu Toggle, Advisor, Save, Settings */}
          <div className="pointer-events-auto relative flex flex-wrap items-center gap-1.5">
            {/* Speed & Date */}
            <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl px-2.5 py-1 shadow-xl flex items-center gap-1.5 text-xs">
              <span className="text-slate-200 tabular-nums font-medium hidden sm:inline">
                D{campaign.day} · M{campaign.month}
              </span>
              <div className="flex items-center gap-1 sm:border-l sm:border-slate-800 sm:pl-1.5">
                <button
                  onClick={() => togglePause()}
                  className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer ${
                    campaign.paused ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                  title="Pause / Resume (Space)"
                  aria-label="Toggle pause"
                >
                  {campaign.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                {([1, 2, 4] as const).map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setSimSpeed(sp)}
                    className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      !campaign.paused && campaign.speed === sp
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            {/* Compact State Menu Button + Alerts + Quick Actions (War button moved cleanly to bottom cluster) */}
            <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl p-1 shadow-xl flex items-center gap-1">
              {hasPendingDecision && (
                <button
                  onClick={() => setActiveDrawer('government')}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Pending Presidential Cabinet Decision"
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cabinet</span>
                </button>
              )}
              <button
                onClick={() => setStateMenuOpen((v) => !v)}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  stateMenuOpen || activeDrawer !== 'none'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-200 hover:bg-slate-800'
                }`}
                title="Open State Ministries, Economy, Diplomacy, Tech & Military Menu"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>State</span>
              </button>
              <button
                onClick={() => setAdvisorOpen(!advisorOpen)}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                  advisorOpen ? 'bg-amber-400 text-slate-950' : 'text-amber-300 hover:bg-slate-800'
                }`}
                title="AI Strategic Advisor & Live Hotline"
              >
                <ImperiaAiCrest className="w-5 h-5" />
                {advisorAlerts.length > 0 && (
                  <span className="text-[10px] font-bold tabular-nums">({advisorAlerts.length})</span>
                )}
              </button>
              <button
                onClick={() => void saveCurrentCampaign(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                title="Quick Save Campaign"
                aria-label="Save campaign"
              >
                <Save className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPauseModalOpen(true)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                title="Campaign Menu (Esc)"
                aria-label="Open pause menu"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>

            {/* Collapsible State & Governance Popover */}
            {stateMenuOpen && (
              <div className="absolute top-14 right-0 w-72 sm:w-80 max-h-[68vh] overflow-y-auto wc-scroll bg-slate-950/95 border border-slate-700 rounded-2xl p-2.5 shadow-2xl z-40 grid grid-cols-2 gap-1.5">
                {stateNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeDrawer === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveDrawer(item.id);
                        setStateMenuOpen(false);
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    setStateMenuOpen(false);
                    navigate('WORLD_EXPLORER');
                  }}
                  className="col-span-2 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-300 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Open Real-World Explorer</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* MIDDLE: PROACTIVE ADVISOR ALERT & ACTIVE OBJECTIVE */}
        <div className="flex-1 relative flex flex-col items-end justify-start pt-2 gap-2">
          {topAdvisorAlert && (
            <div
              className={`pointer-events-auto max-w-sm rounded-xl border px-3.5 py-2.5 shadow-2xl space-y-1.5 ${
                topAdvisorAlert.severity === 'urgent'
                  ? 'bg-rose-950/95 border-rose-500/70 text-rose-100'
                  : topAdvisorAlert.severity === 'warning'
                    ? 'bg-amber-950/95 border-amber-500/70 text-amber-100'
                    : 'bg-slate-950/95 border-sky-500/60 text-slate-100'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-amber-300">
                    {topAdvisorAlert.advisorPersona} · {topAdvisorAlert.yearLabel}
                  </div>
                  <div className="text-xs font-bold text-white">{topAdvisorAlert.title}</div>
                </div>
                <button
                  onClick={() => dispatchDismissAdvisorAlert(topAdvisorAlert.id)}
                  className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 cursor-pointer"
                  aria-label="Dismiss advisor alert"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] leading-snug text-slate-200">{topAdvisorAlert.message}</p>
              <div className="flex items-center gap-2 pt-0.5">
                {topAdvisorAlert.suggestedDrawer && (
                  <button
                    onClick={() => setActiveDrawer(topAdvisorAlert.suggestedDrawer!)}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Inspect {topAdvisorAlert.suggestedDrawer}
                  </button>
                )}
                <button
                  onClick={() => setAdvisorOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-200 text-[11px] font-semibold cursor-pointer"
                >
                  Brief Me
                </button>
              </div>
            </div>
          )}

          {activeMission && mapViewMode !== 'strategic2d' && !topAdvisorAlert && (
            <div className="pointer-events-auto max-w-xs self-start bg-slate-950/92 border border-slate-700/80 rounded-xl px-3.5 py-2.5 shadow-lg">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-amber-400">
                Strategic Objective · +{activeMission.rewardTreasury} {campaign.currencyCode}
              </div>
              <div className="text-xs font-semibold text-white mt-0.5">{activeMission.title}</div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{activeMission.description}</div>
            </div>
          )}
        </div>

        {/* TOAST */}
        {toastMessage && (
          <div className="pointer-events-none flex justify-center mb-2">
            <div
              className={`px-4 py-2 rounded-xl border text-xs font-medium shadow-xl ${
                toastMessage.tone === 'error'
                  ? 'bg-rose-950/95 border-rose-500 text-rose-200'
                  : toastMessage.tone === 'success'
                    ? 'bg-emerald-950/95 border-emerald-500 text-emerald-200'
                    : 'bg-slate-950/95 border-slate-700 text-slate-200'
              }`}
            >
              {toastMessage.text}
            </div>
          </div>
        )}

        {/* ================= BOTTOM TERRITORY COMMAND DOCK & GLOBE CAMERA ================= */}
        <div className="flex items-end justify-between gap-3">
          {/* Bottom-Left Controls (Camera + Active War Desk separated from top-right speed bar) */}
          <div className="flex flex-col items-start gap-2">
            {activeWarsCount > 0 && (
              <button
                onClick={() => setActiveDrawer('diplomacy')}
                className="pointer-events-auto min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 border border-rose-400/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-xl cursor-pointer"
                title="Active Wars — Inspect War Score & Negotiate Peace"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Active War Desk ({activeWarsCount})</span>
              </button>
            )}

            {mapViewMode === 'globe3d' ? (
              <div className="pointer-events-auto bg-slate-950/95 border border-slate-700/80 rounded-xl p-1.5 shadow-xl flex items-center gap-1">
                <button
                  onClick={() => issueCameraCommand('zoom_in')}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => issueCameraCommand('zoom_out')}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => issueCameraCommand('focus')}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title="Focus Selected Territory (F)"
                >
                  <Focus className="w-4 h-4" />
                </button>
                <button
                  onClick={() => issueCameraCommand('reset')}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title="Reset Globe View"
                >
                  <Compass className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-24" />
            )}
          </div>

          {/* Selected Territory Map-Direct Command Panel (Hidden by default until province clicked or opened) */}
          {selectedTerritory && !territoryDockOpen && (
            <button
              type="button"
              onClick={() => setTerritoryDockOpen(true)}
              className="pointer-events-auto mx-auto min-h-[40px] px-4 py-2 rounded-xl bg-slate-950/95 hover:bg-slate-900 border border-slate-700/90 hover:border-amber-400/60 shadow-xl flex items-center gap-2 text-xs font-semibold text-amber-200 cursor-pointer transition-colors"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: selectedTerritory.ownerColor }}
              />
              <span>
                Inspect {selectedTerritory.capital} ({selectedTerritory.name})
              </span>
            </button>
          )}

          {selectedTerritory && territoryDockOpen && (
            <div className="pointer-events-auto w-full max-w-3xl mx-auto bg-slate-950/95 border border-slate-700/90 rounded-2xl shadow-2xl p-3 space-y-2">
              {/* Territory Header & Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                    style={{ backgroundColor: selectedTerritory.ownerColor }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                      <span>
                        {selectedCountryName ? `${selectedCountryName} · ` : ''}
                        {selectedTerritory.name}
                      </span>
                      <span className="text-amber-300 font-medium">· {selectedTerritory.capital}</span>
                      {(selectedTerritory.capturedByPlayer || selectedTerritory.occupiedBy === 'player') && (
                        <span className="text-[10px] font-semibold text-amber-300">· Captured</span>
                      )}
                      {selectedTerritory.contestedBy && (
                        <span className="text-[10px] font-semibold text-rose-300">· {selectedTerritory.contestedBy}</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Controller: <strong className="text-slate-200">{selectedTerritory.ownerName}</strong> · Terrain:{' '}
                      <span className="capitalize">{selectedTerritory.terrain.replace('_', ' ')}</span> · Supply:{' '}
                      <strong className={selectedTerritory.supplyScore >= 70 ? 'text-emerald-400' : 'text-amber-300'}>
                        {selectedTerritory.supplyScore}%
                      </strong>{' '}
                      · Pop: {(selectedTerritory.population / 1_000_000).toFixed(1)}M · {campaign.yearLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
                    <button
                      onClick={() => setCommandDockTab('build')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        commandDockTab === 'build' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      Province Projects
                    </button>
                    <button
                      onClick={() => setCommandDockTab('forces')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        commandDockTab === 'forces' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      Forces &amp; Logistics
                    </button>
                    <button
                      onClick={() => setCommandDockTab('intel')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        commandDockTab === 'intel' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      Context
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTerritoryDockOpen(false)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close territory panel"
                    title="Hide Province Panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* TAB 1: DIRECT PROVINCE SUBSYSTEMS (Click any card to open its full Subsystem Page) */}
              {commandDockTab === 'build' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {projectOrderButtons.map((btn) => {
                      const def = TERRITORY_PROJECT_COSTS[btn.id];
                      const lvl =
                        btn.id === 'infrastructure'
                          ? selectedTerritory.infrastructureLevel
                          : btn.id === 'industry'
                            ? selectedTerritory.industryLevel
                            : btn.id === 'agriculture'
                              ? selectedTerritory.agricultureLevel
                              : btn.id === 'education'
                                ? selectedTerritory.educationLevel
                                : btn.id === 'naval_port'
                                  ? selectedTerritory.navalPortLevel
                                  : selectedTerritory.fortificationLevel;
                      const nextCost = getTerritoryUpgradeCost(btn.id, lvl);
                      return (
                        <button
                          key={btn.id}
                          onClick={() => setSubsystemTab(btn.id)}
                          title={`${def.summary} — Click to inspect & organize`}
                          className="min-h-[44px] p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-400/60 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[11px] font-semibold text-white">
                            <span className="flex items-center gap-1 truncate">
                              {btn.icon}
                              {btn.shortLabel}
                            </span>
                            <span className="text-amber-300 tabular-nums">L{lvl}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                            {isPlayerOwned ? (lvl >= MAX_SUBSYSTEM_LEVEL ? 'Inspect · Max' : `Inspect · ${nextCost}`) : 'Inspect'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {!isPlayerOwned && (
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300">
                        Controlled by <strong className="text-white">{selectedTerritory.ownerName}</strong> · Army:{' '}
                        {selectedTerritory.armyDivisions} · Navy: {selectedTerritory.navalFleets}
                      </span>
                      <button
                        onClick={() => setActiveDrawer('diplomacy')}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold cursor-pointer"
                      >
                        Open Diplomacy &amp; Treaties
                      </button>
                    </div>
                  )}

                  {isPlayerOwned && selectedTerritory.investmentQueue.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-300 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-1.5">
                      <span className="font-semibold">In Progress:</span>
                      {selectedTerritory.investmentQueue.map((q) => (
                        <span key={q.id} className="tabular-nums">
                          {q.label} ({Math.round(q.progress)}%)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: FORCES & MAP REDEPLOYMENT */}
              {commandDockTab === 'forces' && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      disabled={!isPlayerOwned}
                      onClick={() => dispatchRecruitForce(selectedTerritory.id, 'army', 2)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Army ({selectedTerritory.armyDivisions} · {selectedTerritory.trainedDivisions ?? 0} Elite) +2 (90)
                      </span>
                    </button>
                    <button
                      disabled={!isPlayerOwned || selectedTerritory.armyDivisions <= (selectedTerritory.trainedDivisions ?? 0)}
                      onClick={() => dispatchTrainForces(selectedTerritory.id, 2)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      title="Upgrade raw levies into 2.4x combat power Elite Regulars"
                    >
                      <Swords className="w-3.5 h-3.5 text-amber-300" />
                      <span>Train Elites +2 (110)</span>
                    </button>
                    <button
                      disabled={!isPlayerOwned}
                      onClick={() => dispatchRecruitForce(selectedTerritory.id, 'navy', 2)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Ship className="w-3.5 h-3.5 text-sky-400" />
                      <span>Navy ({selectedTerritory.navalFleets}) +2 (130)</span>
                    </button>
                    {selectedTerritory.airSquadrons !== null ? (
                      <button
                        disabled={!isPlayerOwned}
                        onClick={() => dispatchRecruitForce(selectedTerritory.id, 'air', 2)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Plane className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Air ({selectedTerritory.airSquadrons}) +2 (165)</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-amber-300/80">
                        Air Forces era-locked ({campaign.yearLabel})
                      </span>
                    )}
                  </div>

                  {isPlayerOwned && ownedConnectableTargets.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={redeployTargetId}
                        onChange={(e) => setRedeployTargetId(e.target.value)}
                        className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        {ownedConnectableTargets.map((t) => (
                          <option key={t.id} value={t.id}>
                            Move to {t.capital} ({t.name})
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => dispatchRedeployForce(selectedTerritory.id, redeployTargetId, 'army', 2)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Deploy 2</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: GEOGRAPHICAL & HISTORICAL CONTEXT */}
              {commandDockTab === 'intel' && (
                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    <strong className="text-amber-300">Strategic Context:</strong> {selectedTerritory.historicalContext}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Key Resources: {selectedTerritory.resources.join(' · ')} · Strategic Role:{' '}
                    {selectedTerritory.strategicRole.replace('_', ' ')} · Data Confidence: {campaign.dataCompletenessPct}%
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bottom-Right Owned Provinces Badge */}
          <div className="pointer-events-auto hidden lg:flex items-center gap-2 bg-slate-950/95 border border-slate-700/80 rounded-xl px-3 py-2 text-[11px] text-slate-300">
            <Globe2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="tabular-nums">
              {campaign.territories.filter((t) => t.ownerId === 'player').length} Controlled Regions
            </span>
          </div>
        </div>
      </div>

      {/* Drawers, Province Subsystem Modal & AI Advisor */}
      <GameplayDrawers
        campaign={campaign}
        activeDrawer={activeDrawer}
        onClose={() => setActiveDrawer('none')}
      />
      {selectedTerritory && (
        <ProvinceSubsystemModal
          campaign={campaign}
          territory={selectedTerritory}
          activeTab={subsystemTab}
          selectedCountryName={selectedCountryName}
          onSelectTab={(tab) => setSubsystemTab(tab)}
          onClose={() => setSubsystemTab(null)}
        />
      )}
      <AiAdvisorPanel
        campaign={campaign}
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
      />

      {/* Pause & Campaign Menu Modal */}
      {pauseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <FlagBadge flag={campaign.flag} size="md" />
              <div>
                <h2 className="text-lg font-bold text-white">{campaign.nationName}</h2>
                <p className="text-xs text-slate-400">
                  {campaign.capitalName} · {campaign.yearLabel}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={() => setPauseModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Resume Campaign
              </button>
              <button
                onClick={async () => {
                  await saveCurrentCampaign(false);
                  setPauseModalOpen(false);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm cursor-pointer"
              >
                Save Campaign Now
              </button>
              <button
                onClick={async () => {
                  await saveCurrentCampaign(true);
                  setPauseModalOpen(false);
                  navigate('HISTORY_LEARNING');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 font-medium text-sm cursor-pointer"
              >
                Open History Learning Mode
              </button>
              <button
                onClick={async () => {
                  await saveCurrentCampaign(true);
                  setPauseModalOpen(false);
                  navigate('WORLD_EXPLORER');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-medium text-sm cursor-pointer"
              >
                Open Real-World Explorer
              </button>
              <button
                onClick={async () => {
                  await saveCurrentCampaign(true);
                  setPauseModalOpen(false);
                  navigate('MAIN_MENU');
                }}
                className="w-full py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-medium text-sm cursor-pointer"
              >
                Save &amp; Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
