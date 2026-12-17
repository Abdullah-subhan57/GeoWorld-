import type {
  ArchitecturalStyle,
  BiomeType,
  Difficulty,
  EpistemicTag,
  EraId,
  FlagPattern,
  GeoTerrain,
  HistoryModePreference,
  LeaderProfile,
  SourceProvenance,
  WorldMode,
} from '../data/types';

export type MapViewMode = 'globe3d' | 'strategic2d' | 'satellite';

export type MapLayerId =
  | 'political'
  | 'physical'
  | 'population'
  | 'economic'
  | 'military'
  | 'diplomatic'
  | 'infrastructure'
  | 'trade'
  | 'administrative'
  | 'historical';

export type ProgressionTier =
  | 'Regional State'
  | 'Sovereign Kingdom'
  | 'Continental Power'
  | 'Industrial Powerhouse'
  | 'Maritime Hegemon'
  | 'Great Power'
  | 'Global Superpower';

export type DepartmentId =
  | 'finance'
  | 'education'
  | 'health'
  | 'infrastructure'
  | 'industry'
  | 'agriculture'
  | 'energy'
  | 'transport'
  | 'defence'
  | 'foreign_affairs'
  | 'research';

export type TreatyType = 'none' | 'non_aggression' | 'trade_pact' | 'alliance';

export type WeatherState = 'clear' | 'rain' | 'overcast';

export type TerritoryProjectId =
  | 'infrastructure'
  | 'industry'
  | 'agriculture'
  | 'education'
  | 'fortification'
  | 'naval_port';

export interface TerritoryProjectOrder {
  id: string;
  projectId: TerritoryProjectId;
  label: string;
  progress: number; // 0..100
  ticksRequired: number;
}

export interface TerritoryState {
  id: string;
  name: string;
  region: string;
  capital: string;
  lat: number;
  lng: number;
  fictionalXY?: [number, number];
  polygon: Array<[number, number]>;
  terrain: GeoTerrain;
  strategicRole: string;
  adjacentIds: string[];
  seaLinks: string[];

  ownerId: string; // 'player' or ai nation id
  ownerName: string;
  ownerColor: string;
  deJureOwnerId: string;
  contestedBy: string | null;
  occupiedBy: string | null;
  capturedByPlayer?: boolean;

  population: number; // citizens in thousands or full units
  infrastructureLevel: number; // 1..10
  industryLevel: number; // 1..10
  agricultureLevel: number; // 1..10
  educationLevel: number; // 1..10
  fortificationLevel: number; // 0..10
  navalPortLevel: number; // 0..10

  supplyScore: number; // 0..100
  unrest: number; // 0..100
  resources: string[];
  historicalContext: string;

  armyDivisions: number;
  trainedDivisions?: number; // elite regulars <= armyDivisions (2.4x combat power)
  navalFleets: number;
  airSquadrons: number | null; // null in pre-aviation eras
  frontlineEntrenchment?: number; // 0..3 defensive frontline fortification bonus

  investmentQueue: TerritoryProjectOrder[];
}

export interface AiNationState {
  id: string;
  name: string;
  capital: string;
  color: string;
  government: string;
  treasury: number; // Same economic scale, no hidden cheats
  gdpScore: number;
  stability: number;
  relationToPlayer: number; // -100..100
  treaty: TreatyType;
  tradeValue: number;
  techCount: number;
  strategyFocus: 'economic' | 'diplomatic' | 'defensive';
  coalitionId?: string;
}

export type TransactionCategory =
  | 'tax_income'
  | 'business_income'
  | 'industrial_income'
  | 'trade_income'
  | 'tourism_income'
  | 'investment_income'
  | 'construction_expense'
  | 'government_salaries'
  | 'maintenance'
  | 'public_services'
  | 'imports'
  | 'infrastructure_cost'
  | 'diplomacy_cost'
  | 'policy_cost'
  | 'military_expense'
  | 'research_expense';

export interface LedgerTransaction {
  id: string;
  day: number;
  month: number;
  year: number;
  category: TransactionCategory;
  description: string;
  amount: number; // positive = income, negative = expense
}

export interface MonthlySettlement {
  month: number;
  year: number;
  openingBalance: number;
  totalIncome: number;
  totalExpenses: number;
  netChange: number;
  closingBalance: number;
  byCategory: Record<TransactionCategory, number>;
}

export interface ResourcePool {
  produced: number;
  consumed: number;
  net: number;
  stored: number;
}

export interface PopulationNeeds {
  employment: number;
  energy: number;
  food: number;
  healthcare: number;
  education: number;
  security: number;
  logistics: number;
}

export interface DepartmentState {
  id: DepartmentId;
  label: string;
  ministerName: string;
  budgetLevel: number; // 50..150 (%)
  autoManage: boolean;
}

export interface PolicyDefinition {
  id: string;
  name: string;
  description: string;
  monthlyCost: number;
  active: boolean;
  effectSummary: string;
}

export interface DiplomaticRelation {
  id: string;
  name: string;
  government: string;
  relation: number; // -100..100
  treaty: TreatyType;
  tradeValue: number;
  strategicThreat: number; // 0..100
  atWar?: boolean;
  sanctioned?: boolean;
  warScore?: number; // -100..100
}

export type BattlePlanType = 'offensive_arrow' | 'amphibious_assault' | 'defensive_frontline';
export type BattlePlanPosture = 'blitz' | 'balanced' | 'cautious';
export type IrTheoryTag = 'Realism' | 'Liberalism' | 'Constructivism';
export type ForeignPolicyPosture =
  | 'realpolitik'
  | 'liberal_institutionalism'
  | 'collective_security'
  | 'mercantilism';
export type MobilizationLaw = 'volunteer' | 'partial_conscription' | 'war_economy';

export interface BattlePlanOrder {
  id: string;
  ownerId: string; // 'player' or ai nation id
  type: BattlePlanType;
  label: string;
  fromTerritoryId: string;
  toTerritoryId: string;
  waypoints: Array<[number, number]>; // [lng, lat] or fictional [x, y]
  assignedDivisions: number;
  assignedFleets: number;
  assignedAir: number;
  posture: BattlePlanPosture;
  active: boolean;
  progress: number; // 0..100
}

export interface WarState {
  id: string;
  enemyId: string;
  enemyName: string;
  casusBelli: string;
  startedYearLabel: string;
  aggressor: 'player' | 'ai';
  playerWarScore: number; // -100..100
  active: boolean;
  playerCasualties: number;
  enemyCasualties: number;
  alliedEnemyIds?: string[];
}

export interface NuclearProgramState {
  status: 'none' | 'researching' | 'armed';
  progress: number; // 0..100
  warheads: number;
  deterrenceOnly: boolean;
}

export interface SummitResolution {
  id: string;
  title: string;
  category: 'collective_security' | 'free_trade' | 'arms_limitation' | 'sanctions_regime' | 'humanitarian_charter';
  summary: string;
  irTheory: IrTheoryTag;
  status: 'open' | 'passed' | 'rejected';
  votesFor: number;
  votesAgainst: number;
  effectSummary: string;
}

export interface WorldOrganizationState {
  orgName: string;
  reputation: number;
  memberCount: number;
  resolutions: SummitResolution[];
}

export interface CabinetDecisionOption {
  id: string;
  label: string;
  irTheory: IrTheoryTag;
  summary: string;
  effects: {
    treasury?: number;
    stability?: number;
    reputation?: number;
    army?: number;
    relationDelta?: number;
  };
}

export interface CabinetDecision {
  id: string;
  title: string;
  prompt: string;
  eraContext: string;
  options: CabinetDecisionOption[];
}

export interface MilitaryState {
  defenceBudget: number; // % 50..150
  armyStrength: number;
  navyStrength: number;
  airForceStrength: number | null; // null in pre-aviation historical eras
  readiness: number; // 0..100
  nationalSecurity: number; // 0..100
  techLevel: number;
}

export interface TechState {
  unlockedIds: string[];
  activeTechId: string | null;
  activeProgress: number; // 0..100
}

export interface MissionObjective {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  rewardTreasury: number;
  targetType:
    | 'territory_upgrade'
    | 'population'
    | 'stability'
    | 'trade_pact'
    | 'positive_net'
    | 'research'
    | 'tier';
  targetValue: string | number;
}

export interface SimulationEvent {
  id: string;
  day: number;
  month: number;
  year: number;
  yearLabel: string;
  title: string;
  summary: string;
  isHistoricalFact: boolean;
  epistemicTag: EpistemicTag;
  provenance?: SourceProvenance;
}

export interface AdvisorAlert {
  id: string;
  severity: 'urgent' | 'warning' | 'report';
  title: string;
  message: string;
  yearLabel: string;
  advisorPersona: string;
  suggestedDrawer?: 'economy' | 'government' | 'diplomacy' | 'military' | 'tech';
  createdTick: number;
}

export interface CampaignState {
  id: string;
  slotName: string;
  worldMode: WorldMode;
  historyPreference: HistoryModePreference;
  dataCompletenessPct: number;
  eraId: EraId;
  eraLabel: string;
  architecturalStyle: ArchitecturalStyle;
  biome: BiomeType;
  nationId: string;
  nationName: string;
  capitalName: string;
  homeTerritoryId: string;
  currencyCode: string;
  coordinates: { lat: number; lng: number };
  flag: FlagPattern;
  leader: LeaderProfile;
  difficulty: Difficulty;
  provenance?: SourceProvenance;

  // Deterministic clock & PRNG
  tick: number;
  hourOfDay: number; // 0..23
  day: number; // 1..30
  month: number; // 1..12
  year: number;
  yearLabel: string;
  rngState: number;
  speed: 0 | 1 | 2 | 4;
  paused: boolean;
  weather: WeatherState;

  // Map-First Grand Strategy State
  territories: TerritoryState[];
  aiNations: AiNationState[];
  selectedTerritoryId: string;
  nextEntityId: number;

  // Warfare, Theater Battle Plans & IR Governance
  battlePlans: BattlePlanOrder[];
  wars: WarState[];
  taxRate: number; // 10..45 (%)
  mobilizationLaw: MobilizationLaw;
  foreignPolicyPosture: ForeignPolicyPosture;
  worldOrg: WorldOrganizationState;
  activeDecision: CabinetDecision | null;

  // Economy (Authoritative Ledger)
  treasury: number;
  monthOpeningBalance: number;
  ledger: LedgerTransaction[];
  monthlySummaries: MonthlySettlement[];

  // Strategic Resources & Output
  resources: {
    energy: ResourcePool;
    food: ResourcePool;
    industrialOutput: ResourcePool;
    logisticsCapacity: ResourcePool;
    researchPoints: ResourcePool;
  };

  // Population & Society
  population: number;
  happiness: number;
  needs: PopulationNeeds;

  // Government, Tech, Diplomacy, Military
  stability: number;
  livingStandards: number;
  reputation: number;
  departments: DepartmentState[];
  policies: PolicyDefinition[];
  diplomacy: DiplomaticRelation[];
  military: MilitaryState;
  tech: TechState;
  nuclear?: NuclearProgramState;

  // Progression & Events
  tier: ProgressionTier;
  missions: MissionObjective[];
  events: SimulationEvent[];
  advisorAlerts: AdvisorAlert[];
  lastAnnualReportYear: number;
  unlockedAchievements: string[];

  createdAt: number;
  updatedAt: number;
}
