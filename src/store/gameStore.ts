import { create } from 'zustand';
import { sfx } from '../audio/sfx';
import type { HistoricalScenario } from '../data/types';
import { signInWithGoogle, signOutUser } from '../firebase';
import {
  adjustMilitary,
  clearBattlePlans,
  createBattlePlan,
  createInitialCampaign,
  declareWar,
  dismissAdvisorAlert,
  imposeSanctions,
  investInTerritory,
  negotiatePeace,
  performDiplomaticAction,
  proposeSummitResolution,
  recruitForceInTerritory,
  redeployForce,
  removeBattlePlan,
  resolveCabinetDecision,
  setDepartmentBudget,
  setForeignPolicyPosture,
  setMobilizationLaw,
  setTaxRate,
  startNuclearProgram,
  startResearch,
  stepSimulation,
  toggleBattlePlanActive,
  toggleMinisterAutomation,
  togglePolicy,
  trainForcesInTerritory,
  type CampaignInitInput,
} from '../sim/engine';
import type {
  BattlePlanPosture,
  BattlePlanType,
  CampaignState,
  DepartmentId,
  ForeignPolicyPosture,
  MapLayerId,
  MapViewMode,
  MobilizationLaw,
  TerritoryProjectId,
} from '../sim/types';
import {
  DEFAULT_SETTINGS,
  deleteCampaign,
  getLastActiveCampaign,
  listCampaigns,
  loadSettings,
  saveCampaign,
  saveSettings,
  type GameSettings,
} from '../storage/campaignDb';
import {
  deleteCloudCampaign,
  deleteCustomScenarioFromCloud,
  listCloudCampaigns,
  listCustomScenariosFromCloud,
  saveCampaignToCloud,
  saveCustomScenarioToCloud,
} from '../storage/cloudSync';

const CUSTOM_SCENARIOS_KEY = 'imperia_custom_scenarios_v1';

export interface AuthUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export type AppScreen =
  | 'MAIN_MENU'
  | 'CAMPAIGN_SETUP'
  | 'LOAD_CAMPAIGN'
  | 'WORLD_EXPLORER'
  | 'HISTORY_LEARNING'
  | 'TUTORIALS'
  | 'SETTINGS'
  | 'CREDITS'
  | 'PLAYING';

export type SetupInitialTab = 'historical' | 'modern' | 'fictional';

export type ActiveDrawer =
  | 'none'
  | 'economy'
  | 'government'
  | 'tech'
  | 'diplomacy'
  | 'military'
  | 'missions'
  | 'world_map'
  | 'events';

interface GameStoreState {
  screen: AppScreen;
  setupInitialTab: SetupInitialTab;
  campaign: CampaignState | null;
  savedCampaigns: CampaignState[];
  cloudCampaigns: CampaignState[];
  customScenarios: HistoricalScenario[];
  lastActiveCampaign: CampaignState | null;
  settings: GameSettings;

  authReady: boolean;
  authUser: AuthUserSummary | null;
  cloudBusy: boolean;

  mapViewMode: MapViewMode;
  activeMapLayers: MapLayerId[];
  activeDrawer: ActiveDrawer;
  advisorOpen: boolean;
  territoryDockOpen: boolean;
  selectedCountryName: string | null;
  selectedCountryIso: string | null;
  toastMessage: { text: string; tone: 'info' | 'success' | 'error' } | null;
  cameraCommand: { type: 'reset' | 'zoom_in' | 'zoom_out' | 'focus'; seq: number } | null;

  initApp: () => Promise<void>;
  setAuthState: (user: AuthUserSummary | null) => void;
  signInGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  syncCloudData: () => Promise<void>;
  saveCustomScenario: (scen: HistoricalScenario) => Promise<void>;
  deleteCustomScenario: (id: string) => Promise<void>;

  navigate: (screen: AppScreen, setupTab?: SetupInitialTab) => void;
  startNewCampaign: (input: CampaignInitInput) => Promise<void>;
  resumeLastCampaign: () => Promise<void>;
  loadCampaignSlot: (campaign: CampaignState) => void;
  deleteCampaignSlot: (id: string) => Promise<void>;
  saveCurrentCampaign: (silent?: boolean) => Promise<void>;

  setMapViewMode: (mode: MapViewMode) => void;
  toggleMapLayer: (layer: MapLayerId) => void;
  selectTerritory: (territoryId: string, countryMeta?: { name: string; iso: string } | null) => void;
  setTerritoryDockOpen: (open: boolean) => void;
  setActiveDrawer: (drawer: ActiveDrawer) => void;
  setAdvisorOpen: (open: boolean) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
  clearToast: () => void;
  issueCameraCommand: (type: 'reset' | 'zoom_in' | 'zoom_out' | 'focus') => void;

  // Authoritative Grand Strategy simulation dispatchers
  tickSim: (steps?: number) => void;
  setSimSpeed: (speed: 0 | 1 | 2 | 4) => void;
  togglePause: (forcePaused?: boolean) => void;
  dispatchInvestTerritory: (territoryId: string, projectId: TerritoryProjectId) => boolean;
  dispatchRecruitForce: (territoryId: string, branch: 'army' | 'navy' | 'air', delta: number) => boolean;
  dispatchTrainForces: (territoryId: string, count?: number) => boolean;
  dispatchStartNuclearProgram: () => boolean;
  dispatchRedeployForce: (
    fromTerritoryId: string,
    toTerritoryId: string,
    branch: 'army' | 'navy' | 'air',
    count?: number
  ) => boolean;
  dispatchStartResearch: (techId: string) => boolean;
  dispatchDepartmentBudget: (deptId: DepartmentId, budget: number) => void;
  dispatchToggleMinisterAuto: (deptId: DepartmentId) => void;
  dispatchTogglePolicy: (policyId: string) => void;
  dispatchDiplomacy: (
    targetId: string,
    action: 'send_envoy' | 'trade_pact' | 'non_aggression' | 'alliance' | 'foreign_aid'
  ) => void;
  dispatchMilitary: (branch: 'army' | 'navy' | 'air', delta: number) => void;

  // Warfare, Frontlines, IR & Presidential Dispatchers
  dispatchCreateBattlePlan: (input: {
    type: BattlePlanType;
    fromTerritoryId: string;
    toTerritoryId: string;
    waypoints: Array<[number, number]>;
    posture?: BattlePlanPosture;
    assignedDivisions?: number;
    assignedFleets?: number;
    assignedAir?: number;
  }) => boolean;
  dispatchToggleBattlePlan: (planId: string) => void;
  dispatchRemoveBattlePlan: (planId: string) => void;
  dispatchClearBattlePlans: () => void;
  dispatchDeclareWar: (targetId: string, casusBelli?: string) => boolean;
  dispatchNegotiatePeace: (enemyId: string, terms: 'white_peace' | 'annex_occupied' | 'reparations') => boolean;
  dispatchImposeSanctions: (targetId: string) => void;
  dispatchProposeResolution: (resolutionId: string) => void;
  dispatchResolveDecision: (optionId: string) => void;
  dispatchDismissAdvisorAlert: (alertId: string) => void;
  dispatchSetTaxRate: (rate: number) => void;
  dispatchSetMobilizationLaw: (law: MobilizationLaw) => void;
  dispatchSetForeignPosture: (posture: ForeignPolicyPosture) => void;

  updateSettings: (partial: Partial<GameSettings>) => Promise<void>;
}

function normalizeCampaign(raw: CampaignState): CampaignState {
  return {
    ...raw,
    territories: (raw.territories ?? []).map((t) => ({
      ...t,
      trainedDivisions:
        typeof t.trainedDivisions === 'number'
          ? t.trainedDivisions
          : Math.max(0, Math.floor((t.armyDivisions ?? 0) * 0.45)),
      capturedByPlayer:
        typeof t.capturedByPlayer === 'boolean'
          ? t.capturedByPlayer
          : t.ownerId === 'player' && Boolean(t.occupiedBy || t.contestedBy?.includes('Ceded')),
    })),
    battlePlans: Array.isArray(raw.battlePlans) ? raw.battlePlans : [],
    wars: Array.isArray(raw.wars)
      ? raw.wars.map((w) => ({
          ...w,
          alliedEnemyIds: Array.isArray(w.alliedEnemyIds) ? w.alliedEnemyIds : [],
        }))
      : [],
    taxRate: typeof raw.taxRate === 'number' ? raw.taxRate : 22,
    mobilizationLaw: raw.mobilizationLaw ?? 'volunteer',
    foreignPolicyPosture: raw.foreignPolicyPosture ?? 'realpolitik',
    worldOrg: raw.worldOrg ?? {
      orgName: 'United Nations General Assembly',
      reputation: 64,
      memberCount: 48,
      resolutions: [],
    },
    nuclear: raw.nuclear ?? {
      status: 'none',
      progress: 0,
      warheads: 0,
      deterrenceOnly: true,
    },
    activeDecision: raw.activeDecision ?? null,
    advisorAlerts: Array.isArray(raw.advisorAlerts) ? raw.advisorAlerts : [],
    lastAnnualReportYear: typeof raw.lastAnnualReportYear === 'number' ? raw.lastAnnualReportYear : raw.year,
  };
}

let toastTimer: number | null = null;

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'MAIN_MENU',
  setupInitialTab: 'historical',
  campaign: null,
  savedCampaigns: [],
  cloudCampaigns: [],
  customScenarios: [],
  lastActiveCampaign: null,
  settings: DEFAULT_SETTINGS,

  authReady: false,
  authUser: null,
  cloudBusy: false,

  mapViewMode: 'globe3d',
  activeMapLayers: ['political'],
  activeDrawer: 'none',
  advisorOpen: false,
  territoryDockOpen: false,
  selectedCountryName: null,
  selectedCountryIso: null,
  toastMessage: null,
  cameraCommand: null,

  initApp: async () => {
    const [settings, saved, last] = await Promise.all([
      loadSettings(),
      listCampaigns().catch(() => []),
      getLastActiveCampaign().catch(() => undefined),
    ]);
    sfx.setMuted(settings.muted);
    let localCustom: HistoricalScenario[] = [];
    try {
      const rawCustom = localStorage.getItem(CUSTOM_SCENARIOS_KEY);
      if (rawCustom) {
        const parsed = JSON.parse(rawCustom);
        if (Array.isArray(parsed)) localCustom = parsed;
      }
    } catch {
      localCustom = [];
    }
    // Filter out legacy city-grid saves lacking territories array so app never crashes on old save schema
    const validSaved = saved
      .filter((c) => Array.isArray((c as CampaignState).territories))
      .map((c) => normalizeCampaign(c));
    const validLast =
      last && Array.isArray((last as CampaignState).territories) ? normalizeCampaign(last) : undefined;
    set({
      settings,
      savedCampaigns: validSaved,
      lastActiveCampaign: validLast ?? null,
      customScenarios: localCustom,
    });
  },

  setAuthState: (user) => {
    set({
      authReady: true,
      authUser: user,
      ...(user ? {} : { cloudCampaigns: [] }),
    });
  },

  signInGoogle: async () => {
    try {
      await signInWithGoogle();
      get().showToast('Signed in with Google. Syncing cloud saves...', 'success');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : 'Google sign-in cancelled.', 'error');
    }
  },

  signOutGoogle: async () => {
    await signOutUser().catch(() => undefined);
    set({ authUser: null, cloudCampaigns: [] });
    get().showToast('Signed out from cloud sync.', 'info');
  },

  syncCloudData: async () => {
    const user = get().authUser;
    if (!user) return;
    set({ cloudBusy: true });
    try {
      const [cloudSummaries, cloudCustom] = await Promise.all([
        listCloudCampaigns(user.uid).catch(() => []),
        listCustomScenariosFromCloud(user.uid).catch(() => []),
      ]);
      const normalizedCloud = cloudSummaries
        .map((s) => s.state)
        .filter((c) => Array.isArray(c?.territories))
        .map((c) => normalizeCampaign(c));

      const mergedCustomMap = new Map<string, HistoricalScenario>();
      for (const sc of get().customScenarios) mergedCustomMap.set(sc.id, sc);
      for (const sc of cloudCustom) mergedCustomMap.set(sc.id, sc);
      const mergedCustom = [...mergedCustomMap.values()];
      try {
        localStorage.setItem(CUSTOM_SCENARIOS_KEY, JSON.stringify(mergedCustom));
      } catch {
        // Ignore storage quota errors
      }
      set({ cloudCampaigns: normalizedCloud, customScenarios: mergedCustom });
    } finally {
      set({ cloudBusy: false });
    }
  },

  saveCustomScenario: async (scen) => {
    const updated = [scen, ...get().customScenarios.filter((s) => s.id !== scen.id)];
    try {
      localStorage.setItem(CUSTOM_SCENARIOS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
    set({ customScenarios: updated });
    const user = get().authUser;
    if (user) {
      await saveCustomScenarioToCloud(user.uid, scen, scen.baseScenarioId ?? scen.id).catch(() => undefined);
    }
    get().showToast(`Saved custom scenario "${scen.empireName}".`, 'success');
  },

  deleteCustomScenario: async (id) => {
    const updated = get().customScenarios.filter((s) => s.id !== id);
    try {
      localStorage.setItem(CUSTOM_SCENARIOS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
    set({ customScenarios: updated });
    const user = get().authUser;
    if (user) {
      await deleteCustomScenarioFromCloud(user.uid, id).catch(() => undefined);
    }
  },

  navigate: (screen, setupTab) => {
    sfx.playClick();
    set((s) => ({
      screen,
      setupInitialTab: setupTab ?? s.setupInitialTab,
      activeDrawer: 'none',
    }));
  },

  startNewCampaign: async (input) => {
    const campaign = createInitialCampaign(input);
    await saveCampaign(campaign).catch(() => undefined);
    const user = get().authUser;
    if (user) {
      void saveCampaignToCloud(user.uid, campaign)
        .then(() => get().syncCloudData())
        .catch(() => undefined);
    }
    const savedCampaigns = (await listCampaigns().catch(() => [campaign])).filter((c) =>
      Array.isArray((c as CampaignState).territories)
    );
    sfx.playUpgrade();
    set({
      campaign,
      lastActiveCampaign: campaign,
      savedCampaigns,
      screen: 'PLAYING',
      mapViewMode: 'globe3d',
      activeDrawer: 'none',
      territoryDockOpen: false,
      advisorOpen: get().settings.instructorEnabled && input.difficulty === 'beginner',
    });
  },

  resumeLastCampaign: async () => {
    const last = get().lastActiveCampaign ?? (await getLastActiveCampaign().catch(() => undefined));
    if (!last || !Array.isArray(last.territories)) return;
    sfx.playClick();
    set({
      campaign: normalizeCampaign(last),
      screen: 'PLAYING',
      mapViewMode: 'globe3d',
      activeDrawer: 'none',
      territoryDockOpen: false,
    });
  },

  loadCampaignSlot: (campaign) => {
    if (!Array.isArray(campaign.territories)) return;
    sfx.playClick();
    const norm = normalizeCampaign(campaign);
    set({
      campaign: norm,
      lastActiveCampaign: norm,
      screen: 'PLAYING',
      mapViewMode: 'globe3d',
      activeDrawer: 'none',
      territoryDockOpen: false,
    });
  },

  deleteCampaignSlot: async (id) => {
    await deleteCampaign(id).catch(() => undefined);
    const user = get().authUser;
    if (user) {
      await deleteCloudCampaign(user.uid, id).catch(() => undefined);
    }
    const saved = (await listCampaigns().catch(() => [])).filter((c) =>
      Array.isArray((c as CampaignState).territories)
    );
    const last = await getLastActiveCampaign().catch(() => undefined);
    const validLast = last && Array.isArray(last.territories) ? last : null;
    set((s) => ({
      savedCampaigns: saved,
      cloudCampaigns: s.cloudCampaigns.filter((c) => c.id !== id),
      lastActiveCampaign: validLast,
    }));
  },

  saveCurrentCampaign: async (silent = false) => {
    const c = get().campaign;
    if (!c) return;
    await saveCampaign(c).catch(() => undefined);
    const user = get().authUser;
    if (user) {
      await saveCampaignToCloud(user.uid, c).catch(() => undefined);
      void get().syncCloudData();
    }
    const saved = (await listCampaigns().catch(() => [c])).filter((s) =>
      Array.isArray((s as CampaignState).territories)
    );
    set({ savedCampaigns: saved, lastActiveCampaign: c });
    if (!silent) {
      sfx.playClick();
      get().showToast(
        user ? 'Campaign saved locally & synced to Cloud.' : 'Campaign saved to local browser storage.',
        'success'
      );
    }
  },

  setMapViewMode: (mode) => {
    sfx.playClick();
    set({ mapViewMode: mode });
  },

  toggleMapLayer: (layer) => {
    sfx.playClick();
    set((s) => {
      const exists = s.activeMapLayers.includes(layer);
      const next = exists
        ? s.activeMapLayers.filter((l) => l !== layer)
        : [...s.activeMapLayers, layer];
      return { activeMapLayers: next.length > 0 ? next : ['political'] };
    });
  },

  selectTerritory: (territoryId, countryMeta = null) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set((s) => ({
      campaign: { ...c, selectedTerritoryId: territoryId },
      territoryDockOpen: true,
      selectedCountryName: countryMeta?.name ?? null,
      selectedCountryIso: countryMeta?.iso ?? null,
      cameraCommand: { type: 'focus', seq: (s.cameraCommand?.seq ?? 0) + 1 },
    }));
  },

  setTerritoryDockOpen: (open) => {
    set({ territoryDockOpen: open });
  },

  setActiveDrawer: (drawer) => {
    sfx.playClick();
    set((s) => ({ activeDrawer: s.activeDrawer === drawer ? 'none' : drawer }));
  },

  setAdvisorOpen: (open) => {
    sfx.playClick();
    set({ advisorOpen: open });
  },

  showToast: (text, tone = 'info') => {
    if (toastTimer) window.clearTimeout(toastTimer);
    set({ toastMessage: { text, tone } });
    toastTimer = window.setTimeout(() => {
      set({ toastMessage: null });
    }, 3400);
  },

  clearToast: () => set({ toastMessage: null }),

  issueCameraCommand: (type) => {
    set((s) => ({
      cameraCommand: { type, seq: (s.cameraCommand?.seq ?? 0) + 1 },
    }));
  },

  tickSim: (steps = 1) => {
    const c = get().campaign;
    if (!c || c.paused || c.speed === 0) return;
    const next = stepSimulation(c, steps);
    set({ campaign: next });
  },

  setSimSpeed: (speed) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({
      campaign: { ...c, speed, paused: speed === 0 },
    });
  },

  togglePause: (forcePaused) => {
    const c = get().campaign;
    if (!c) return;
    const nextPaused = forcePaused !== undefined ? forcePaused : !c.paused;
    set({
      campaign: {
        ...c,
        paused: nextPaused,
        speed: nextPaused ? 0 : c.speed === 0 ? 1 : c.speed,
      },
    });
  },

  dispatchInvestTerritory: (territoryId, projectId) => {
    const c = get().campaign;
    if (!c) return false;
    const res = investInTerritory(c, territoryId, projectId);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playBuild();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchRecruitForce: (territoryId, branch, delta) => {
    const c = get().campaign;
    if (!c) return false;
    const res = recruitForceInTerritory(c, territoryId, branch, delta);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playClick();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchTrainForces: (territoryId, count = 2) => {
    const c = get().campaign;
    if (!c) return false;
    const res = trainForcesInTerritory(c, territoryId, count);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchStartNuclearProgram: () => {
    const c = get().campaign;
    if (!c) return false;
    const res = startNuclearProgram(c);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchRedeployForce: (fromTerritoryId, toTerritoryId, branch, count = 2) => {
    const c = get().campaign;
    if (!c) return false;
    const res = redeployForce(c, fromTerritoryId, toTerritoryId, branch, count);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchStartResearch: (techId) => {
    const c = get().campaign;
    if (!c) return false;
    const res = startResearch(c, techId);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchDepartmentBudget: (deptId, budget) => {
    const c = get().campaign;
    if (!c) return;
    set({ campaign: setDepartmentBudget(c, deptId, budget) });
  },

  dispatchToggleMinisterAuto: (deptId) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: toggleMinisterAutomation(c, deptId) });
  },

  dispatchTogglePolicy: (policyId) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: togglePolicy(c, policyId) });
  },

  dispatchDiplomacy: (targetId, action) => {
    const c = get().campaign;
    if (!c) return;
    const res = performDiplomaticAction(c, targetId, action);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
  },

  dispatchMilitary: (branch, delta) => {
    const c = get().campaign;
    if (!c) return;
    const res = adjustMilitary(c, branch, delta);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return;
    }
    sfx.playClick();
    set({ campaign: res.state });
    get().showToast(res.message, 'info');
  },

  dispatchCreateBattlePlan: (input) => {
    const c = get().campaign;
    if (!c) return false;
    const res = createBattlePlan(c, input);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchToggleBattlePlan: (planId) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: toggleBattlePlanActive(c, planId) });
  },

  dispatchRemoveBattlePlan: (planId) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: removeBattlePlan(c, planId) });
  },

  dispatchClearBattlePlans: () => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: clearBattlePlans(c) });
  },

  dispatchDeclareWar: (targetId, casusBelli) => {
    const c = get().campaign;
    if (!c) return false;
    const res = declareWar(c, targetId, casusBelli);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playBuild();
    set({ campaign: res.state });
    get().showToast(res.message, 'error');
    return true;
  },

  dispatchNegotiatePeace: (enemyId, terms) => {
    const c = get().campaign;
    if (!c) return false;
    const res = negotiatePeace(c, enemyId, terms);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return false;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
    return true;
  },

  dispatchImposeSanctions: (targetId) => {
    const c = get().campaign;
    if (!c) return;
    const res = imposeSanctions(c, targetId);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return;
    }
    sfx.playClick();
    set({ campaign: res.state });
    get().showToast(res.message, 'info');
  },

  dispatchProposeResolution: (resolutionId) => {
    const c = get().campaign;
    if (!c) return;
    const res = proposeSummitResolution(c, resolutionId);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
  },

  dispatchResolveDecision: (optionId) => {
    const c = get().campaign;
    if (!c) return;
    const res = resolveCabinetDecision(c, optionId);
    if (!res.ok) {
      sfx.playError();
      get().showToast(res.message, 'error');
      return;
    }
    sfx.playUpgrade();
    set({ campaign: res.state });
    get().showToast(res.message, 'success');
  },

  dispatchDismissAdvisorAlert: (alertId) => {
    const c = get().campaign;
    if (!c) return;
    set({ campaign: dismissAdvisorAlert(c, alertId) });
  },

  dispatchSetTaxRate: (rate) => {
    const c = get().campaign;
    if (!c) return;
    set({ campaign: setTaxRate(c, rate) });
  },

  dispatchSetMobilizationLaw: (law) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: setMobilizationLaw(c, law) });
  },

  dispatchSetForeignPosture: (posture) => {
    const c = get().campaign;
    if (!c) return;
    sfx.playClick();
    set({ campaign: setForeignPolicyPosture(c, posture) });
  },

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    sfx.setMuted(next.muted);
    set({ settings: next });
    await saveSettings(next);
  },
}));
