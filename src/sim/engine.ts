import { FICTIONAL_NATIONS } from '../data/fictionalWorld';
import { HISTORICAL_SCENARIOS } from '../data/historicalScenarios';
import { MODERN_COUNTRIES } from '../data/modernCountries';
import type {
  Difficulty,
  EraId,
  FictionalNation,
  HistoricalScenario,
  HistoryModePreference,
  ModernCountry,
} from '../data/types';
import { FICTIONAL_TERRITORIES, WORLD_TERRITORIES, type WorldTerritoryDef } from '../data/worldGeo';
import { postTransaction, settleMonth } from './economy';
import { getStartingTechsForEra, isAviationEraSupported, TECH_TREE } from './techTree';
import type {
  AdvisorAlert,
  AiNationState,
  BattlePlanOrder,
  BattlePlanPosture,
  BattlePlanType,
  CabinetDecision,
  CampaignState,
  DepartmentId,
  DepartmentState,
  DiplomaticRelation,
  ForeignPolicyPosture,
  MissionObjective,
  MobilizationLaw,
  PolicyDefinition,
  ProgressionTier,
  SimulationEvent,
  TerritoryProjectId,
  TerritoryState,
  WorldOrganizationState,
} from './types';

export interface CampaignInitInput {
  slotName: string;
  difficulty: Difficulty;
  historyPreference?: HistoryModePreference;
  customStartYear?: number;
  modernCountry?: ModernCountry;
  historicalScenario?: HistoricalScenario;
  fictionalNation?: FictionalNation;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  state: CampaignState;
}

const DEFAULT_DEPARTMENTS: Array<{ id: DepartmentId; label: string; ministerName: string }> = [
  { id: 'finance', label: 'Finance & Treasury', ministerName: 'Minister of Finance' },
  { id: 'education', label: 'Education & Science', ministerName: 'Minister of Education' },
  { id: 'health', label: 'Public Health', ministerName: 'Minister of Health' },
  { id: 'infrastructure', label: 'Public Works', ministerName: 'Minister of Infrastructure' },
  { id: 'industry', label: 'Industry & Commerce', ministerName: 'Minister of Industry' },
  { id: 'agriculture', label: 'Agriculture & Food', ministerName: 'Minister of Agriculture' },
  { id: 'energy', label: 'Energy & Power Grid', ministerName: 'Minister of Energy' },
  { id: 'transport', label: 'Transport & Rail', ministerName: 'Minister of Transport' },
  { id: 'defence', label: 'Defence & Logistics', ministerName: 'Minister of Defence' },
  { id: 'foreign_affairs', label: 'Foreign Affairs', ministerName: 'Foreign Minister' },
  { id: 'research', label: 'Strategic Research', ministerName: 'Chief Scientist' },
];

const DEFAULT_POLICIES: PolicyDefinition[] = [
  {
    id: 'pol_universal_literacy',
    name: 'National Literacy & Academies Act',
    description: 'Funds regional universities and technical institutes across every province.',
    monthlyCost: 110,
    active: false,
    effectSummary: '+25% Research output · +4 Stability',
  },
  {
    id: 'pol_trade_charter',
    name: 'Open Maritime & Rail Commerce Charter',
    description: 'Standardizes customs tariffs across friendly corridors and commercial ports.',
    monthlyCost: 85,
    active: false,
    effectSummary: '+20% Trade & Port Income · +6 Diplomatic Standing',
  },
  {
    id: 'pol_strategic_stockpile',
    name: 'National Grain & Logistics Reserve',
    description: 'Maintains strategic granaries and transport depots for crisis resilience.',
    monthlyCost: 95,
    active: false,
    effectSummary: '+15% Territory Supply · Prevents famine unrest',
  },
  {
    id: 'pol_industrial_subsidy',
    name: 'Heavy Industry & Modernization Edict',
    description: 'Directs state credit toward regional factories, mines, and workshops.',
    monthlyCost: 130,
    active: false,
    effectSummary: '+20% Industrial Revenue · Faster province projects',
  },
];

export const TERRITORY_PROJECT_COSTS: Record<
  TerritoryProjectId,
  { label: string; cost: number; ticksRequired: number; summary: string }
> = {
  infrastructure: {
    label: 'Rail, Highways & Power Grid',
    cost: 220,
    ticksRequired: 4,
    summary: '+1 Infrastructure · +10 Supply · Raises province tax & transit speed',
  },
  industry: {
    label: 'Industrial Complex & Workshops',
    cost: 280,
    ticksRequired: 5,
    summary: '+1 Industry · +Industrial Revenue & Manufacturing Output',
  },
  agriculture: {
    label: 'Irrigation & Agrarian Estates',
    cost: 190,
    ticksRequired: 4,
    summary: '+1 Agriculture · +Food Surplus & Population Growth',
  },
  education: {
    label: 'University & Research Center',
    cost: 240,
    ticksRequired: 5,
    summary: '+1 Education · +Research Points/cycle & +Stability',
  },
  naval_port: {
    label: 'Deepwater Naval & Trade Port',
    cost: 260,
    ticksRequired: 5,
    summary: '+1 Port Level · +Maritime Trade & Naval Capacity',
  },
  fortification: {
    label: 'Border Fortifications & Airfield',
    cost: 230,
    ticksRequired: 4,
    summary: '+1 Fortification · Strong defensive modifier & air/garrison readiness',
  },
};

export const MAX_SUBSYSTEM_LEVEL = 10;

export function getTerritoryUpgradeCost(projectId: TerritoryProjectId, currentLevel: number): number {
  const base = TERRITORY_PROJECT_COSTS[projectId].cost;
  return Math.round(base * (1 + Math.max(0, currentLevel) * 0.45));
}

const NATION_COLORS = [
  '#f59e0b', // Player Amber Gold
  '#38bdf8', // Sky
  '#34d399', // Emerald
  '#fb7185', // Rose
  '#a78bfa', // Violet
  '#2dd4bf', // Teal
  '#f97316', // Orange
  '#818cf8', // Indigo
  '#a3e635', // Lime
  '#e879f9', // Fuchsia
];

export function nextRng(state: CampaignState): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function formatYearLabel(year: number): string {
  if (year < 0) return `${Math.abs(year)} BCE`;
  return `${year} CE`;
}

export function computeHistoricalCompleteness(year: number, baseScore?: number): number {
  if (typeof baseScore === 'number') return baseScore;
  if (year >= 1950) return 99;
  if (year >= 1900) return 96;
  if (year >= 1800) return 93;
  if (year >= 1450) return 88;
  if (year >= 500) return 82;
  if (year >= -500) return 78;
  return 72;
}

function getModernHomeTerritoryId(countryId: string): string {
  const match = WORLD_TERRITORIES.find((t) => t.defaultModernId === countryId);
  return match?.id ?? 'terr_britain';
}

function getHistoricalHomeTerritoryId(scen: HistoricalScenario): string {
  const lookupId = scen.baseScenarioId ?? scen.id;
  switch (lookupId) {
    case 'hist_new_kingdom_egypt':
      return 'terr_egypt';
    case 'hist_achaemenid_persia':
      return 'terr_persia';
    case 'hist_classical_athens':
      return 'terr_balkans';
    case 'hist_maurya_empire':
      return 'terr_india';
    case 'hist_han_dynasty':
      return 'terr_east_asia';
    case 'hist_roman_empire':
      return 'terr_italy';
    case 'hist_abbasid_caliphate':
      return 'terr_levant';
    case 'hist_mongol_empire':
      return 'terr_east_asia';
    case 'hist_ottoman_1455':
    case 'hist_ottoman_empire':
      return 'terr_anatolia';
    case 'hist_mughal_empire':
      return 'terr_india';
    case 'hist_tokugawa_japan':
      return 'terr_japan';
    case 'hist_british_empire':
    case 'hist_ww2_britain':
      return 'terr_britain';
    case 'hist_ww1_france':
      return 'terr_france';
    case 'hist_russian_empire_1914':
    case 'hist_cold_war_ussr_1962':
      return 'terr_russia';
    case 'hist_ww2_usa':
    case 'hist_cold_war_1962':
      return 'terr_usa_east';
    case 'hist_decolonization_pakistan':
      return 'terr_pakistan';
    case 'hist_india_1956':
      return 'terr_india';
    default:
      return 'terr_egypt';
  }
}

function getHistoricalEmpireTerritories(scenId: string, baseScenId?: string): string[] {
  const lookupId = baseScenId ?? scenId;
  switch (lookupId) {
    case 'hist_new_kingdom_egypt':
      return ['terr_egypt'];
    case 'hist_achaemenid_persia':
      return ['terr_persia', 'terr_levant', 'terr_anatolia', 'terr_egypt'];
    case 'hist_classical_athens':
      return ['terr_balkans'];
    case 'hist_maurya_empire':
      return ['terr_india', 'terr_pakistan'];
    case 'hist_han_dynasty':
      return ['terr_east_asia'];
    case 'hist_roman_empire':
      return ['terr_italy', 'terr_france', 'terr_iberia', 'terr_balkans', 'terr_anatolia', 'terr_egypt', 'terr_maghreb', 'terr_britain'];
    case 'hist_abbasid_caliphate':
      return ['terr_levant', 'terr_arabia', 'terr_persia', 'terr_egypt', 'terr_maghreb'];
    case 'hist_mongol_empire':
      return ['terr_east_asia', 'terr_korea', 'terr_russia'];
    case 'hist_ottoman_1455':
      // 1455 CE Mehmed II: Anatolia and Rumelia/Balkans ONLY; Syria & Egypt belonged to Mamluk Sultanate until 1517 CE
      return ['terr_anatolia', 'terr_balkans'];
    case 'hist_ottoman_empire':
      // 1520 CE Suleiman I: Post-1517 annexation of Levant & Egypt
      return ['terr_anatolia', 'terr_balkans', 'terr_levant', 'terr_egypt'];
    case 'hist_mughal_empire':
      return ['terr_india', 'terr_pakistan'];
    case 'hist_tokugawa_japan':
      return ['terr_japan'];
    case 'hist_british_empire':
      // 1858 CE Victorian: Egypt remained Ottoman Khedivate until 1882
      return ['terr_britain', 'terr_canada', 'terr_india', 'terr_pakistan', 'terr_australia', 'terr_se_asia', 'terr_south_africa'];
    case 'hist_ww1_france':
      return ['terr_france', 'terr_maghreb', 'terr_west_africa', 'terr_se_asia'];
    case 'hist_russian_empire_1914':
      return ['terr_russia', 'terr_ukraine', 'terr_eastern_europe'];
    case 'hist_ww2_britain':
      return ['terr_britain', 'terr_canada', 'terr_egypt', 'terr_india', 'terr_pakistan', 'terr_east_africa', 'terr_south_africa', 'terr_australia'];
    case 'hist_ww2_usa':
    case 'hist_cold_war_1962':
      return ['terr_usa_east', 'terr_usa_west'];
    case 'hist_cold_war_ussr_1962':
      return ['terr_russia', 'terr_ukraine', 'terr_eastern_europe'];
    case 'hist_decolonization_pakistan':
      return ['terr_pakistan'];
    case 'hist_india_1956':
      return ['terr_india'];
    default:
      return ['terr_egypt'];
  }
}

function createTerritoryFromDef(
  def: WorldTerritoryDef,
  ownerId: string,
  ownerName: string,
  ownerColor: string,
  eraId: EraId,
  year: number,
  aviationReady: boolean,
  contestedBy: string | null = null
): TerritoryState {
  const isHistoricalPreModern = year < 1850;
  const popScale = year < 0 ? 0.08 : year < 1500 ? 0.16 : year < 1900 ? 0.38 : 1.0;
  const infraBase = isHistoricalPreModern ? 2 : 3;
  const indBase = isHistoricalPreModern ? Math.max(1, def.baseIndustry - 2) : def.baseIndustry;

  return {
    id: def.id,
    name: def.name,
    region: def.region,
    capital: def.capital,
    lat: def.lat,
    lng: def.lng,
    polygon: def.polygon,
    terrain: def.terrain,
    strategicRole: def.strategicRole,
    adjacentIds: def.adjacentIds,
    seaLinks: def.seaLinks,
    ownerId,
    ownerName,
    ownerColor,
    deJureOwnerId: ownerId,
    contestedBy,
    occupiedBy: null,
    population: Math.max(120_000, Math.round(def.basePopulationM * 1_000_000 * popScale)),
    infrastructureLevel: infraBase,
    industryLevel: indBase,
    agricultureLevel: def.baseAgriculture,
    educationLevel: isHistoricalPreModern ? 2 : 3,
    fortificationLevel: def.strategicRole === 'naval_chokepoint' ? 2 : 1,
    navalPortLevel: def.terrain === 'coastal' || def.seaLinks.length > 0 ? 2 : 0,
    supplyScore: def.terrain === 'mountains' || def.terrain === 'desert' ? 62 : 82,
    unrest: 12,
    resources: def.baseResources,
    historicalContext: def.historicalContext,
    armyDivisions: ownerId === 'player' ? 12 : 8 + def.baseIndustry,
    trainedDivisions: ownerId === 'player' ? 4 : 3,
    navalFleets: def.seaLinks.length > 0 ? (ownerId === 'player' ? 6 : 4) : 0,
    airSquadrons: aviationReady ? (ownerId === 'player' ? 4 : 3) : null,
    frontlineEntrenchment: 0,
    investmentQueue: [],
  };
}

export function createInitialCampaign(input: CampaignInitInput): CampaignState {
  const worldMode = input.fictionalNation
    ? 'fictional'
    : input.historicalScenario
      ? 'historical'
      : 'modern';

  const historyPreference: HistoryModePreference = input.historyPreference ?? 'historical_accuracy';
  const difficulty = input.difficulty;

  const year =
    input.customStartYear !== undefined && worldMode === 'historical'
      ? input.customStartYear
      : input.historicalScenario?.year ?? (worldMode === 'modern' ? 2026 : 412);

  const eraId: EraId = input.historicalScenario?.eraId ?? (worldMode === 'modern' ? 'modern' : 'early_modern');
  const eraLabel =
    input.historicalScenario?.eraLabel ??
    (worldMode === 'modern' ? 'Modern Era (2026)' : 'Aethelgard Charter Era');

  const startingTechs = getStartingTechsForEra(eraId, year);
  const aviationReady = isAviationEraSupported(eraId, year, startingTechs);

  const nationId =
    input.modernCountry?.id ?? input.historicalScenario?.id ?? input.fictionalNation?.id ?? 'custom';
  const nationName =
    input.modernCountry?.name ?? input.historicalScenario?.empireName ?? input.fictionalNation?.name ?? 'Sovereign State';
  const capitalName =
    input.modernCountry?.capital ?? input.historicalScenario?.capital ?? input.fictionalNation?.capital ?? 'Capital';
  const currencyCode =
    input.modernCountry?.currencyCode ??
    (input.historicalScenario ? 'CRED' : 'VFL');
  const coordinates =
    input.modernCountry?.coordinates ??
    input.historicalScenario?.coordinates ?? { lat: 36.0, lng: 14.0 };

  const flag =
    input.modernCountry?.flag ??
    input.historicalScenario?.banner ??
    input.fictionalNation?.flag ?? { type: 'horizontal_tri', colors: ['#1e3a8a', '#f8fafc', '#f59e0b'] };

  const leader =
    input.modernCountry?.leader ??
    input.historicalScenario?.leader ??
    input.fictionalNation?.leader ?? {
      name: 'Chief Executive',
      title: 'Head of State',
      reignOrTerm: 'Current Term',
      biography: 'Elected leader guiding national strategy.',
      achievements: ['Inaugurated strategic governance'],
      isVerified: false,
    };

  const startingTreasury = difficulty === 'beginner' ? 3200 : difficulty === 'normal' ? 2200 : 1450;

  let territories: TerritoryState[] = [];
  let aiNations: AiNationState[] = [];
  let homeTerritoryId = 'terr_britain';

  if (worldMode === 'fictional') {
    homeTerritoryId =
      FICTIONAL_TERRITORIES.find((t) => t.ownerNationId === nationId)?.id ?? 'fic_terr_aurelian_isles';

    territories = FICTIONAL_TERRITORIES.map((ft, idx) => {
      const isPlayer = ft.id === homeTerritoryId;
      const matchedFic = FICTIONAL_NATIONS.find((fn) => fn.id === ft.ownerNationId);
      const ownerId = isPlayer ? 'player' : ft.ownerNationId;
      const ownerName = isPlayer ? nationName : matchedFic?.name ?? 'Aurelian Freeholds';
      const ownerColor = isPlayer ? NATION_COLORS[0] : NATION_COLORS[(idx % (NATION_COLORS.length - 1)) + 1];

      return {
        id: ft.id,
        name: ft.name,
        region: 'Aethelgard & Valoria',
        capital: ft.capital,
        lat: 0,
        lng: 0,
        fictionalXY: [ft.x, ft.y],
        polygon: ft.polygon,
        terrain: ft.terrain,
        strategicRole: 'capital',
        adjacentIds: ft.adjacentIds,
        seaLinks: ft.seaLinks,
        ownerId,
        ownerName,
        ownerColor,
        deJureOwnerId: ownerId,
        contestedBy: null,
        occupiedBy: null,
        population: ft.basePopulationM * 1_000_000,
        infrastructureLevel: 2,
        industryLevel: 3,
        agricultureLevel: 3,
        educationLevel: 3,
        fortificationLevel: 1,
        navalPortLevel: ft.seaLinks.length > 0 ? 2 : 0,
        supplyScore: 84,
        unrest: 10,
        resources: ft.baseResources,
        historicalContext: 'Original fictional archipelago province separate from real-world geography.',
        armyDivisions: isPlayer ? 12 : 9,
        trainedDivisions: isPlayer ? 4 : 3,
        navalFleets: ft.seaLinks.length > 0 ? 5 : 0,
        airSquadrons: null,
        investmentQueue: [],
      };
    });

    aiNations = FICTIONAL_NATIONS.filter((f) => f.id !== nationId).map((f, idx) => ({
      id: f.id,
      name: f.name,
      capital: f.capital,
      color: NATION_COLORS[(idx % (NATION_COLORS.length - 1)) + 1],
      government: f.governmentSystem,
      treasury: 1800,
      gdpScore: 100,
      stability: 74,
      relationToPlayer: f.neighbors[0]?.relation ?? 40,
      treaty: 'none',
      tradeValue: 0,
      techCount: startingTechs.length,
      strategyFocus: idx % 3 === 0 ? 'economic' : idx % 3 === 1 ? 'diplomatic' : 'defensive',
    }));
  } else {
    // Real-World Globe & 2D Strategic Territories
    homeTerritoryId =
      worldMode === 'historical' && input.historicalScenario
        ? getHistoricalHomeTerritoryId(input.historicalScenario)
        : getModernHomeTerritoryId(nationId);

    const playerOwnedIds =
      worldMode === 'historical' && input.historicalScenario
        ? getHistoricalEmpireTerritories(input.historicalScenario.id, input.historicalScenario.baseScenarioId)
        : [homeTerritoryId];

    const is1455Era = input.historicalScenario?.id === 'hist_ottoman_1455' || (worldMode === 'historical' && year >= 1450 && year <= 1515);
    const isEarlyModern = worldMode === 'historical' && year >= 1516 && year < 1700;
    const isWw1 = worldMode === 'historical' && year >= 1914 && year <= 1918;
    const isWw2 = worldMode === 'historical' && year >= 1939 && year <= 1945;
    const isColdWar = worldMode === 'historical' && year >= 1948 && year <= 1991;

    const aiPowerLookup: Record<string, { id: string; name: string; color: string; gov: string; coalitionId?: string }> = {
      terr_britain: { id: 'ai_uk', name: is1455Era ? 'Kingdom of England' : 'United Kingdom', color: '#38bdf8', gov: 'Parliamentary Monarchy', coalitionId: isWw1 ? 'entente' : isWw2 ? 'allies' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_france: { id: 'ai_france', name: is1455Era ? 'Kingdom of France' : isWw2 ? 'Occupied Western Europe' : 'France', color: isWw2 ? '#dc2626' : '#60a5fa', gov: 'Republic / Monarchy', coalitionId: isWw1 ? 'entente' : isWw2 ? 'axis' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_iberia: { id: 'ai_iberia', name: is1455Era ? 'Castile, Aragon & Portugal' : 'Spain & Iberia', color: '#f97316', gov: 'Constitutional Monarchy', coalitionId: worldMode === 'modern' ? 'nato' : undefined },
      terr_germany: { id: 'ai_germany', name: is1455Era ? 'Holy Roman Empire' : isWw1 ? 'German Empire' : isWw2 ? 'German Reich (Axis)' : 'Germany', color: isWw2 || isWw1 ? '#dc2626' : '#94a3b8', gov: 'Federal State', coalitionId: isWw1 ? 'central_powers' : isWw2 ? 'axis' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_italy: { id: 'ai_italy', name: is1455Era ? 'Republic of Venice & Italian States' : 'Italy', color: '#34d399', gov: 'Maritime Republic / State', coalitionId: isWw2 ? 'axis' : worldMode === 'modern' ? 'nato' : undefined },
      terr_nordics: { id: 'ai_nordics', name: is1455Era ? 'Kalmar Union' : 'Nordic Union', color: '#2dd4bf', gov: 'Parliamentary Federation', coalitionId: worldMode === 'modern' ? 'nato' : undefined },
      terr_eastern_europe: { id: 'ai_east_eu', name: is1455Era ? 'Kingdom of Hungary & Poland' : isColdWar ? 'Warsaw Pact (Poland)' : 'Poland & Central-East Europe', color: '#a78bfa', gov: 'Kingdom / Republic', coalitionId: isColdWar ? 'warsaw_pact' : worldMode === 'modern' ? 'nato' : undefined },
      terr_ukraine: { id: 'ai_ukraine', name: is1455Era ? 'Polish-Lithuanian Steppe' : isColdWar ? 'Ukrainian SSR' : 'Ukraine', color: '#38bdf8', gov: 'Republic', coalitionId: isColdWar ? 'warsaw_pact' : undefined },
      terr_russia: { id: 'ai_eurasia', name: is1455Era ? 'Grand Duchy of Moscow' : isWw2 || isColdWar ? 'Soviet Union (USSR)' : isWw1 ? 'Russian Empire' : 'Russia', color: '#fb7185', gov: 'Federal State', coalitionId: isWw1 ? 'entente' : isColdWar ? 'warsaw_pact' : undefined },
      terr_balkans: { id: 'ai_balkans', name: is1455Era ? 'Ottoman Rumelia / Balkan States' : 'Aegean League', color: '#22d3ee', gov: 'Republic' },
      terr_anatolia: { id: 'ai_turkiye', name: worldMode === 'historical' && year < 1923 ? 'Ottoman Anatolia' : 'Türkiye', color: '#f43f5e', gov: 'Republic / Sultanate', coalitionId: isWw1 ? 'central_powers' : isColdWar ? 'nato' : undefined },
      terr_maghreb: { id: 'ai_maghreb', name: is1455Era ? 'Hafsid & Marinid Sultanates' : 'Maghreb Union', color: '#a3e635', gov: 'Regional Coalition' },
      terr_egypt: { id: 'ai_egypt', name: is1455Era ? 'Mamluk Sultanate (Cairo)' : 'Egypt', color: is1455Era ? '#10b981' : '#eab308', gov: is1455Era ? 'Sultanate' : 'Republic', coalitionId: is1455Era ? 'mamluk_sultanate' : undefined },
      terr_levant: { id: 'ai_levant', name: is1455Era ? 'Mamluk Syria & Levant' : isEarlyModern ? 'Ottoman Levant / Mesopotamia' : 'Levant & Mesopotamia', color: '#10b981', gov: 'Regional States', coalitionId: is1455Era ? 'mamluk_sultanate' : undefined },
      terr_arabia: { id: 'ai_arabia', name: is1455Era ? 'Hejaz & Arabian Emirates' : 'Saudi Arabia & Gulf', color: '#22c55e', gov: 'Monarchy', coalitionId: is1455Era ? 'mamluk_sultanate' : undefined },
      terr_persia: { id: 'ai_persia', name: is1455Era ? 'Aq Qoyunlu & Timurid Persia' : isEarlyModern ? 'Safavid Persia' : 'Iran', color: '#c084fc', gov: 'Regional State' },
      terr_pakistan: { id: 'ai_pakistan', name: is1455Era ? 'Delhi Sultanate / Indus' : 'Pakistan', color: '#22c55e', gov: 'Federal Republic' },
      terr_india: { id: 'ai_india', name: is1455Era ? 'Delhi Sultanate & Vijayanagara' : 'India', color: '#fb923c', gov: 'Federal Republic' },
      terr_east_asia: { id: 'ai_east_asia', name: is1455Era || isEarlyModern ? 'Ming Dynasty' : 'China', color: '#ef4444', gov: 'Centralized State' },
      terr_korea: { id: 'ai_korea', name: is1455Era ? 'Joseon Dynasty' : 'South Korea', color: '#3b82f6', gov: 'Republic' },
      terr_japan: { id: 'ai_japan', name: isWw2 ? 'Empire of Japan' : 'Japan', color: '#e879f9', gov: 'Constitutional Monarchy', coalitionId: isWw2 ? 'axis' : undefined },
      terr_se_asia: { id: 'ai_se_asia', name: 'Vietnam & Indochina', color: '#14b8a6', gov: 'Republic', coalitionId: worldMode === 'modern' ? 'asean' : undefined },
      terr_indonesia: { id: 'ai_indonesia', name: is1455Era ? 'Majapahit & Archipelago' : 'Indonesia', color: '#0ea5e9', gov: 'Presidential Republic', coalitionId: worldMode === 'modern' ? 'asean' : undefined },
      terr_australia: { id: 'ai_oceania', name: 'Australia', color: '#0ea5e9', gov: 'Federal Commonwealth', coalitionId: isWw2 ? 'allies' : undefined },
      terr_west_africa: { id: 'ai_west_africa', name: is1455Era ? 'Songhai & Mali Empires' : 'Nigeria & West Africa', color: '#84cc16', gov: 'Federal Republic' },
      terr_east_africa: { id: 'ai_kenya', name: is1455Era ? 'Ethiopian & Swahili States' : 'Kenya & East Africa', color: '#16a34a', gov: 'Republic' },
      terr_south_africa: { id: 'ai_south_africa', name: is1455Era ? 'Mutapa & Southern Kingdoms' : 'South Africa', color: '#2dd4bf', gov: 'Parliamentary Republic' },
      terr_canada: { id: 'ai_canada', name: 'Canada', color: '#38bdf8', gov: 'Federal Commonwealth', coalitionId: isWw2 ? 'allies' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_usa_east: { id: 'ai_usa', name: 'United States', color: '#6366f1', gov: 'Federal Republic', coalitionId: isWw2 ? 'allies' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_usa_west: { id: 'ai_usa', name: 'United States', color: '#6366f1', gov: 'Federal Republic', coalitionId: isWw2 ? 'allies' : isColdWar || worldMode === 'modern' ? 'nato' : undefined },
      terr_mexico: { id: 'ai_mexico', name: is1455Era ? 'Mexica Empire (Tenochtitlan)' : 'Mexico', color: '#10b981', gov: 'Federal Republic' },
      terr_brazil: { id: 'ai_brazil', name: 'Brazil', color: '#10b981', gov: 'Federal Republic' },
      terr_argentina: { id: 'ai_argentina', name: 'Argentina', color: '#60a5fa', gov: 'Federal Republic' },
    };

    const aiMap = new Map<string, AiNationState>();

    territories = WORLD_TERRITORIES.map((def) => {
      const isPlayer = playerOwnedIds.includes(def.id);
      const aiMeta = aiPowerLookup[def.id] ?? {
        id: `ai_${def.id}`,
        name: def.name,
        color: '#64748b',
        gov: 'State',
      };

      const ownerId = isPlayer ? 'player' : aiMeta.id;
      const ownerName = isPlayer ? nationName : aiMeta.name;
      const ownerColor = isPlayer ? '#f59e0b' : aiMeta.color;
      const contestedBy =
        worldMode === 'historical' && def.id === 'terr_pakistan' && year === 1947
          ? 'Disputed Kashmir Frontier'
          : def.id === 'terr_levant' && year >= 1919 && year < 1945
            ? 'Imperial Mandate Frontier'
            : null;

      if (!isPlayer && !aiMap.has(aiMeta.id)) {
        const hostileDefault =
          (is1455Era && (aiMeta.id === 'ai_east_eu' || aiMeta.id === 'ai_italy' || aiMeta.id === 'ai_persia')) ||
          (isWw2 && (aiMeta.id === 'ai_germany' || aiMeta.id === 'ai_japan'));
        aiMap.set(aiMeta.id, {
          id: aiMeta.id,
          name: aiMeta.name,
          capital: def.capital,
          color: aiMeta.color,
          government: aiMeta.gov,
          treasury: 2000,
          gdpScore: def.baseIndustry * 25,
          stability: 70,
          relationToPlayer: hostileDefault ? -45 : 15,
          treaty: 'none',
          tradeValue: 0,
          techCount: startingTechs.length,
          strategyFocus: def.baseIndustry >= 4 ? 'economic' : def.strategicRole === 'naval_chokepoint' ? 'defensive' : 'diplomatic',
          coalitionId: aiMeta.coalitionId,
        });
      }

      return createTerritoryFromDef(def, ownerId, ownerName, ownerColor, eraId, year, aviationReady, contestedBy);
    });

    aiNations = Array.from(aiMap.values());
  }

  const neighborSource =
    input.modernCountry?.neighbors ??
    input.historicalScenario?.neighbors ??
    input.fictionalNation?.neighbors ??
    [];

  // Build diplomacy combining map-active AI powers (so war/peace works directly against any border power) + scenario neighbors
  const diplomacy: DiplomaticRelation[] = [];
  for (const ai of aiNations) {
    const scenarioMatch = neighborSource.find(
      (n) => n.name.toLowerCase().includes(ai.name.split(' ')[0].toLowerCase()) || n.id === ai.id
    );
    const relScore = scenarioMatch ? scenarioMatch.relation : ai.relationToPlayer;
    diplomacy.push({
      id: ai.id,
      name: ai.name,
      government: ai.government,
      relation: relScore,
      treaty: relScore >= 65 ? 'trade_pact' : 'none',
      tradeValue: relScore >= 65 ? 85 : 0,
      strategicThreat: relScore < 0 ? Math.min(95, Math.abs(relScore) + 25) : 18,
      atWar: false,
      sanctioned: false,
      warScore: 0,
    });
  }
  for (const n of neighborSource) {
    if (!diplomacy.some((d) => d.id === n.id || d.name.toLowerCase().includes(n.name.split(' ')[0].toLowerCase()))) {
      diplomacy.push({
        id: n.id,
        name: n.name,
        government: n.government,
        relation: n.relation,
        treaty: n.relation >= 65 ? 'trade_pact' : 'none',
        tradeValue: n.relation >= 65 ? 85 : 0,
        strategicThreat: n.relation < 0 ? Math.min(95, Math.abs(n.relation) + 25) : 15,
        atWar: false,
        sanctioned: false,
        warScore: 0,
      });
    }
  }

  const departments: DepartmentState[] = DEFAULT_DEPARTMENTS.map((d) => ({
    ...d,
    budgetLevel: 100,
    autoManage: difficulty === 'beginner',
  }));

  const playerTerritories = territories.filter((t) => t.ownerId === 'player');
  const totalPop = playerTerritories.reduce((acc, t) => acc + t.population, 0);
  const totalArmy = playerTerritories.reduce((acc, t) => acc + t.armyDivisions, 0);
  const totalNavy = playerTerritories.reduce((acc, t) => acc + t.navalFleets, 0);
  const totalAir = aviationReady
    ? playerTerritories.reduce((acc, t) => acc + (t.airSquadrons ?? 0), 0)
    : null;

  const missions: MissionObjective[] = [
    {
      id: 'm_infra',
      title: 'Modernize Regional Infrastructure',
      description: `Click ${capitalName}'s province on the map and start a Rail, Port, or Industrial project.`,
      completed: false,
      rewardTreasury: 350,
      targetType: 'territory_upgrade',
      targetValue: 1,
    },
    {
      id: 'm_trade',
      title: 'Establish Strategic Trade Corridor',
      description: 'Sign a Trade Pact or Alliance with another power in Diplomacy.',
      completed: diplomacy.some((d) => d.treaty === 'trade_pact' || d.treaty === 'alliance'),
      rewardTreasury: 400,
      targetType: 'trade_pact',
      targetValue: 1,
    },
    {
      id: 'm_research',
      title: 'Advance National Research',
      description: 'Select and complete a technology in the Tech & Science tree.',
      completed: false,
      rewardTreasury: 450,
      targetType: 'research',
      targetValue: startingTechs.length + 1,
    },
    {
      id: 'm_stability',
      title: 'Consolidate National Stability',
      description: 'Maintain 75%+ national stability with a positive monthly treasury surplus.',
      completed: false,
      rewardTreasury: 600,
      targetType: 'stability',
      targetValue: 75,
    },
  ];

  const baseEvents: SimulationEvent[] = (input.historicalScenario?.historicalEvents ?? []).map((he, i) => ({
    id: he.id || `hist_${i}`,
    day: 1,
    month: 1,
    year,
    yearLabel: he.yearLabel,
    title: he.title,
    summary: he.summary,
    isHistoricalFact: true,
    epistemicTag: he.epistemicTag ?? ('documented_fact' as const),
    provenance: he.provenance,
  }));

  baseEvents.unshift({
    id: 'ev_campaign_start',
    day: 1,
    month: 1,
    year,
    yearLabel: formatYearLabel(year),
    title: `Command Assumed: ${nationName}`,
    summary:
      worldMode === 'historical'
        ? `${leader.name} assumed strategic command in ${formatYearLabel(year)} (${historyPreference === 'historical_accuracy' ? 'Historical Accuracy Mode' : 'Alternate History Mode'}).`
        : `${leader.name} inaugurated the grand strategy command for ${nationName} from ${capitalName}.`,
    isHistoricalFact: false,
    epistemicTag: historyPreference === 'alternate_history' ? 'alternate_history' : 'documented_fact',
    provenance: input.modernCountry?.provenance ?? input.historicalScenario?.provenance,
  });

  const nextAvailableTech = TECH_TREE.find((t) => !startingTechs.includes(t.id))?.id ?? null;

  const state: CampaignState = {
    id: `camp_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    slotName: input.slotName,
    worldMode,
    historyPreference,
    dataCompletenessPct: computeHistoricalCompleteness(year, input.historicalScenario?.dataCompletenessPct),
    eraId,
    eraLabel,
    architecturalStyle:
      input.historicalScenario?.architecturalStyle ??
      input.fictionalNation?.architecturalStyle ??
      'modern_metropolitan',
    biome: input.modernCountry?.biome ?? input.historicalScenario?.biome ?? input.fictionalNation?.biome ?? 'temperate_valley',
    nationId,
    nationName,
    capitalName,
    homeTerritoryId,
    currencyCode,
    coordinates,
    flag,
    leader,
    difficulty,
    provenance: input.modernCountry?.provenance ?? input.historicalScenario?.provenance,

    tick: 0,
    hourOfDay: 8,
    day: 1,
    month: 1,
    year,
    yearLabel: formatYearLabel(year),
    rngState: 133742,
    speed: 1,
    paused: false,
    weather: 'clear',

    territories,
    aiNations,
    selectedTerritoryId: homeTerritoryId,
    nextEntityId: 1,

    battlePlans: [],
    wars: [],
    taxRate: 22,
    mobilizationLaw: 'volunteer',
    foreignPolicyPosture: 'realpolitik',
    worldOrg: buildInitialWorldOrg(year, worldMode),
    activeDecision: buildInitialCabinetDecision(nationName, formatYearLabel(year)),

    treasury: startingTreasury,
    monthOpeningBalance: startingTreasury,
    ledger: [],
    monthlySummaries: [],

    resources: {
      energy: { produced: 120, consumed: 85, net: 35, stored: 240 },
      food: { produced: 140, consumed: 100, net: 40, stored: 300 },
      industrialOutput: { produced: 110, consumed: 70, net: 40, stored: 220 },
      logisticsCapacity: { produced: 100, consumed: 75, net: 25, stored: 180 },
      researchPoints: { produced: 20, consumed: 0, net: 20, stored: 45 },
    },

    population: totalPop,
    happiness: 74,
    needs: {
      employment: 78,
      energy: 80,
      food: 84,
      healthcare: 72,
      education: 74,
      security: 76,
      logistics: 80,
    },

    stability: 74,
    livingStandards: 72,
    reputation: 68,
    departments,
    policies: DEFAULT_POLICIES.map((p) => ({ ...p })),
    diplomacy,
    military: {
      defenceBudget: 100,
      armyStrength: totalArmy,
      navyStrength: totalNavy,
      airForceStrength: totalAir,
      readiness: 78,
      nationalSecurity: 76,
      techLevel: startingTechs.length,
    },
    tech: {
      unlockedIds: startingTechs,
      activeTechId: nextAvailableTech,
      activeProgress: 0,
    },
    nuclear: buildInitialNuclearState(nationId, year),

    tier: 'Sovereign Kingdom',
    missions,
    events: baseEvents,
    advisorAlerts: [],
    lastAnnualReportYear: year,
    unlockedAchievements: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return recalculateMetrics(state);
}

function buildInitialNuclearState(nationId: string, year: number): CampaignState['nuclear'] {
  const nuclearPowers = new Set([
    'usa', 'rus', 'gbr', 'fra', 'chn', 'ind', 'pak',
    'hist_cold_war_1962', 'hist_cold_war_ussr_1962', 'hist_india_1956',
  ]);
  if (year >= 1945 && nuclearPowers.has(nationId)) {
    const heavyStockpile = nationId === 'usa' || nationId === 'rus' || nationId.includes('ussr') || nationId === 'hist_cold_war_1962';
    return {
      status: 'armed',
      progress: 100,
      warheads: heavyStockpile ? 12 : 4,
      deterrenceOnly: true,
    };
  }
  return {
    status: 'none',
    progress: 0,
    warheads: 0,
    deterrenceOnly: true,
  };
}

function buildInitialWorldOrg(year: number, worldMode: CampaignState['worldMode']): WorldOrganizationState {
  const orgName =
    worldMode === 'fictional'
      ? 'Aethelgard Sovereign Council'
      : year >= 1945
        ? 'United Nations General Assembly'
        : year >= 1919
          ? 'League of Nations Council'
          : year >= 1815
            ? 'Concert of Great Powers'
            : 'Council of Sovereign Envoys';

  return {
    orgName,
    reputation: 64,
    memberCount: worldMode === 'fictional' ? 5 : 48,
    resolutions: [
      {
        id: 'res_collective_security',
        title: 'Collective Security & Non-Aggression Charter',
        category: 'collective_security',
        summary: 'Establishes mutual diplomatic deterrence against unprovoked territorial annexation.',
        irTheory: 'Liberalism',
        status: 'open',
        votesFor: 0,
        votesAgainst: 0,
        effectSummary: '+8 International Reputation · Deterrence against hostile war declarations',
      },
      {
        id: 'res_free_trade',
        title: 'Open Maritime Corridors & Tariff Reduction Accord',
        category: 'free_trade',
        summary: 'Lowers customs friction across treaty partners and boosts port commerce.',
        irTheory: 'Liberalism',
        status: 'open',
        votesFor: 0,
        votesAgainst: 0,
        effectSummary: '+220 Treasury stimulus · +10 Diplomatic Relations with trading partners',
      },
      {
        id: 'res_arms_limit',
        title: 'Strategic Arms Limitation & Verification Protocol',
        category: 'arms_limitation',
        summary: 'Builds diplomatic trust while reducing military readiness tensions along contested borders.',
        irTheory: 'Constructivism',
        status: 'open',
        votesFor: 0,
        votesAgainst: 0,
        effectSummary: '+6 National Stability · +10 Global Reputation · -10 Threat with neighbors',
      },
      {
        id: 'res_sanctions_regime',
        title: 'Multilateral Sanctions Against Rival Aggressors',
        category: 'sanctions_regime',
        summary: 'Leverages international coalitions to economically isolate hostile powers.',
        irTheory: 'Realism',
        status: 'open',
        votesFor: 0,
        votesAgainst: 0,
        effectSummary: 'Weakens hostile AI treasuries · +15 War deterrence leverage',
      },
    ],
  };
}

function buildInitialCabinetDecision(nationName: string, yearLabel: string): CabinetDecision {
  return {
    id: 'dec_strategic_doctrine',
    title: `Grand Strategy Doctrine (${yearLabel})`,
    prompt: `Your Cabinet awaits executive direction on ${nationName}'s grand strategy posture in the international system.`,
    eraContext: `Executive Directive · ${yearLabel}`,
    options: [
      {
        id: 'opt_realism',
        label: 'Prioritize Military Deterrence & Frontier Security',
        irTheory: 'Realism',
        summary: 'Invest in armed forces readiness and border deterrence in an anarchic international system.',
        effects: { treasury: -160, army: 3, stability: 2, reputation: -2 },
      },
      {
        id: 'opt_liberalism',
        label: 'Champion International Treaties & Trade Institutions',
        irTheory: 'Liberalism',
        summary: 'Expand commercial interdependence and multilateral diplomacy to secure prosperity.',
        effects: { treasury: 180, reputation: 8, relationDelta: 10 },
      },
      {
        id: 'opt_constructivism',
        label: 'Invest in National Identity, Law & Institutions',
        irTheory: 'Constructivism',
        summary: 'Strengthen internal legitimacy, civic academies, and normative soft power.',
        effects: { treasury: -80, stability: 7, reputation: 6 },
      },
    ],
  };
}

function cloneState(state: CampaignState): CampaignState {
  return {
    ...state,
    territories: state.territories.map((t) => ({
      ...t,
      investmentQueue: t.investmentQueue.map((q) => ({ ...q })),
    })),
    aiNations: state.aiNations.map((a) => ({ ...a })),
    battlePlans: (state.battlePlans ?? []).map((b) => ({
      ...b,
      waypoints: b.waypoints.map((w) => [...w] as [number, number]),
    })),
    wars: (state.wars ?? []).map((w) => ({
      ...w,
      alliedEnemyIds: w.alliedEnemyIds ? [...w.alliedEnemyIds] : undefined,
    })),
    nuclear: state.nuclear ? { ...state.nuclear } : undefined,
    worldOrg: {
      ...state.worldOrg,
      resolutions: (state.worldOrg?.resolutions ?? []).map((r) => ({ ...r })),
    },
    ledger: [...state.ledger],
    monthlySummaries: [...state.monthlySummaries],
    resources: {
      energy: { ...state.resources.energy },
      food: { ...state.resources.food },
      industrialOutput: { ...state.resources.industrialOutput },
      logisticsCapacity: { ...state.resources.logisticsCapacity },
      researchPoints: { ...state.resources.researchPoints },
    },
    needs: { ...state.needs },
    departments: state.departments.map((d) => ({ ...d })),
    policies: state.policies.map((p) => ({ ...p })),
    diplomacy: state.diplomacy.map((d) => ({ ...d })),
    military: { ...state.military },
    tech: {
      ...state.tech,
      unlockedIds: [...state.tech.unlockedIds],
    },
    missions: state.missions.map((m) => ({ ...m })),
    events: [...state.events],
    advisorAlerts: (state.advisorAlerts ?? []).map((a) => ({ ...a })),
    lastAnnualReportYear: state.lastAnnualReportYear ?? state.year,
    unlockedAchievements: [...state.unlockedAchievements],
  };
}

function computeSupplyForTerritory(t: TerritoryState, all: TerritoryState[], policyLogisticsBonus: number, techLogisticsBonus: number): number {
  const terrainBase =
    t.terrain === 'plains' || t.terrain === 'river_valley' || t.terrain === 'coastal'
      ? 72
      : t.terrain === 'highland'
        ? 58
        : 50; // mountains / desert / jungle penalize supply

  const friendlyLinks = t.adjacentIds.filter((id) => all.find((x) => x.id === id)?.ownerId === t.ownerId).length;
  const score =
    terrainBase +
    t.infrastructureLevel * 5 +
    t.navalPortLevel * 3 +
    friendlyLinks * 3 +
    policyLogisticsBonus +
    techLogisticsBonus -
    t.unrest * 0.25;

  return Math.max(15, Math.min(100, Math.round(score)));
}

export function recalculateMetrics(state: CampaignState): CampaignState {
  const unlockedDefs = TECH_TREE.filter((t) => state.tech.unlockedIds.includes(t.id));
  const techIndPct = unlockedDefs.reduce((s, t) => s + (t.industryBonusPct ?? 0), 0);
  const techAgriPct = unlockedDefs.reduce((s, t) => s + (t.agricultureBonusPct ?? 0), 0);
  const techLogistics = unlockedDefs.reduce((s, t) => s + (t.logisticsBonus ?? 0), 0);
  const techStability = unlockedDefs.reduce((s, t) => s + (t.stabilityBonus ?? 0), 0);

  const policyLiteracy = state.policies.find((p) => p.id === 'pol_universal_literacy')?.active ?? false;
  const policyReserve = state.policies.find((p) => p.id === 'pol_strategic_stockpile')?.active ?? false;
  const policyIndustry = state.policies.find((p) => p.id === 'pol_industrial_subsidy')?.active ?? false;

  const playerTerritories = state.territories.filter((t) => t.ownerId === 'player');

  for (const t of state.territories) {
    t.supplyScore = computeSupplyForTerritory(
      t,
      state.territories,
      t.ownerId === 'player' && policyReserve ? 10 : 0,
      t.ownerId === 'player' ? Math.round(techLogistics * 0.35) : 0
    );
  }

  const totalPop = playerTerritories.reduce((sum, t) => sum + t.population, 0);
  const sumInd = playerTerritories.reduce((sum, t) => sum + t.industryLevel, 0);
  const sumAgri = playerTerritories.reduce((sum, t) => sum + t.agricultureLevel, 0);
  const sumInfra = playerTerritories.reduce((sum, t) => sum + t.infrastructureLevel, 0);
  const sumEdu = playerTerritories.reduce((sum, t) => sum + t.educationLevel, 0);
  const sumPorts = playerTerritories.reduce((sum, t) => sum + t.navalPortLevel, 0);
  const avgSupply =
    playerTerritories.length > 0
      ? playerTerritories.reduce((sum, t) => sum + t.supplyScore, 0) / playerTerritories.length
      : 60;

  const deptMap = Object.fromEntries(state.departments.map((d) => [d.id, d.budgetLevel])) as Record<DepartmentId, number>;

  const energyProd = Math.round((sumInd * 22 + sumInfra * 18) * ((deptMap.energy ?? 100) / 100));
  const energyCons = Math.round(sumInd * 16 + playerTerritories.length * 14);
  state.resources.energy.produced = energyProd;
  state.resources.energy.consumed = energyCons;
  state.resources.energy.net = energyProd - energyCons;

  const foodProd = Math.round(
    sumAgri * 28 * (1 + techAgriPct / 100) * ((deptMap.agriculture ?? 100) / 100)
  );
  const foodCons = Math.round(playerTerritories.length * 22 + Math.log10(Math.max(10, totalPop)) * 8);
  state.resources.food.produced = foodProd;
  state.resources.food.consumed = foodCons;
  state.resources.food.net = foodProd - foodCons;

  const indProd = Math.round(
    sumInd * 26 * (1 + (techIndPct + (policyIndustry ? 20 : 0)) / 100) * ((deptMap.industry ?? 100) / 100)
  );
  const indCons = Math.round(playerTerritories.length * 15 + (state.military.armyStrength + state.military.navyStrength) * 0.6);
  state.resources.industrialOutput.produced = indProd;
  state.resources.industrialOutput.consumed = indCons;
  state.resources.industrialOutput.net = indProd - indCons;

  state.resources.logisticsCapacity.produced = Math.round(avgSupply + sumPorts * 6 + techLogistics);
  state.resources.logisticsCapacity.consumed = Math.round(playerTerritories.length * 18 + state.military.armyStrength * 0.8);
  state.resources.logisticsCapacity.net =
    state.resources.logisticsCapacity.produced - state.resources.logisticsCapacity.consumed;

  const resOutput = Math.round(
    (sumEdu * 5 + (deptMap.research ?? 100) * 0.12) * (policyLiteracy ? 1.25 : 1.0)
  );
  state.resources.researchPoints.produced = resOutput;
  state.resources.researchPoints.net = resOutput;

  // Military rollup
  const aviationUnlocked = isAviationEraSupported(state.eraId, state.year, state.tech.unlockedIds);
  let army = 0;
  let navy = 0;
  let air = 0;
  for (const t of playerTerritories) {
    army += t.armyDivisions;
    navy += t.navalFleets;
    if (aviationUnlocked) {
      if (t.airSquadrons === null) t.airSquadrons = 2;
      air += t.airSquadrons;
    }
  }
  state.military.armyStrength = army;
  state.military.navyStrength = navy;
  state.military.airForceStrength = aviationUnlocked ? air : null;
  state.military.techLevel = state.tech.unlockedIds.length;
  state.military.readiness = Math.min(100, Math.round(52 + avgSupply * 0.35 + ((deptMap.defence ?? 100) - 80) * 0.25));
  state.military.nationalSecurity = Math.min(100, Math.round(45 + army * 0.9 + navy * 0.7 + (air ?? 0) * 0.8));

  // Needs & Stability
  state.population = totalPop;
  state.needs.employment = Math.min(100, Math.round(52 + sumInd * 5));
  state.needs.energy = state.resources.energy.net >= 0 ? 88 : 48;
  state.needs.food = state.resources.food.net >= 0 ? 90 : 42;
  state.needs.healthcare = Math.min(100, Math.round(48 + ((deptMap.health ?? 100) / 100) * 32));
  state.needs.education = Math.min(100, Math.round(42 + sumEdu * 6 + ((deptMap.education ?? 100) / 100) * 20));
  state.needs.security = state.military.nationalSecurity;
  state.needs.logistics = Math.round(avgSupply);

  const avgNeed =
    (state.needs.employment +
      state.needs.energy +
      state.needs.food +
      state.needs.healthcare +
      state.needs.education +
      state.needs.security +
      state.needs.logistics) /
    7;

  const taxPenalty = Math.max(0, (state.taxRate - 22) * 0.45);
  const warWeariness = (state.wars ?? []).filter((w) => w.active).length * 4;
  state.happiness = Math.max(15, Math.min(99, Math.round(avgNeed - taxPenalty)));
  state.stability = Math.max(
    15,
    Math.min(
      99,
      Math.round(
        avgNeed * 0.78 +
          techStability * 0.6 +
          (policyLiteracy ? 4 : 0) +
          (state.treasury < 0 ? -15 : 6) -
          taxPenalty -
          warWeariness
      )
    )
  );
  state.livingStandards = Math.round((state.happiness + state.needs.healthcare + state.needs.education) / 3);

  const alliesCount = state.diplomacy.filter((d) => d.treaty === 'alliance' || d.treaty === 'trade_pact').length;
  const orgRep = state.worldOrg?.reputation ?? 60;
  state.reputation = Math.min(100, Math.max(5, Math.round(orgRep * 0.5 + alliesCount * 8 + state.stability * 0.25)));

  // Progression tier
  const score =
    playerTerritories.length * 14 +
    sumInd * 6 +
    state.tech.unlockedIds.length * 4 +
    alliesCount * 8;
  let tier: ProgressionTier = 'Regional State';
  if (score >= 210) tier = 'Global Superpower';
  else if (score >= 165) tier = 'Great Power';
  else if (score >= 130) tier = 'Maritime Hegemon';
  else if (score >= 100) tier = 'Industrial Powerhouse';
  else if (score >= 70) tier = 'Continental Power';
  else if (score >= 42) tier = 'Sovereign Kingdom';
  state.tier = tier;

  return state;
}

export function investInTerritory(
  state: CampaignState,
  territoryId: string,
  projectId: TerritoryProjectId
): ActionResult {
  const next = cloneState(state);
  const t = next.territories.find((item) => item.id === territoryId);
  if (!t) return { ok: false, message: 'Territory not found.', state };
  if (t.ownerId !== 'player') {
    return { ok: false, message: `${t.name} is governed by ${t.ownerName}. Use Diplomacy or Military panels.`, state };
  }

  const def = TERRITORY_PROJECT_COSTS[projectId];
  if (t.investmentQueue.length >= 2) {
    return { ok: false, message: `${t.name} already has 2 active projects in progress.`, state };
  }

  const currentLevel =
    projectId === 'infrastructure'
      ? t.infrastructureLevel
      : projectId === 'industry'
        ? t.industryLevel
        : projectId === 'agriculture'
          ? t.agricultureLevel
          : projectId === 'education'
            ? t.educationLevel
            : projectId === 'naval_port'
              ? t.navalPortLevel
              : t.fortificationLevel;

  if (currentLevel >= MAX_SUBSYSTEM_LEVEL) {
    return { ok: false, message: `${def.label} is already at maximum Level ${MAX_SUBSYSTEM_LEVEL} in ${t.name}.`, state };
  }

  const upgradeCost = getTerritoryUpgradeCost(projectId, currentLevel);
  if (next.treasury < upgradeCost) {
    return {
      ok: false,
      message: `Insufficient treasury: need ${upgradeCost} ${next.currencyCode} for L${currentLevel + 1} ${def.label}.`,
      state,
    };
  }

  postTransaction(next, 'construction_expense', `${t.name}: ${def.label} (L${currentLevel + 1})`, -upgradeCost);
  t.investmentQueue.push({
    id: `proj_${next.nextEntityId++}`,
    projectId,
    label: def.label,
    progress: 0,
    ticksRequired: def.ticksRequired,
  });

  // Mark starter infrastructure mission complete
  const infraMission = next.missions.find((m) => m.id === 'm_infra' && !m.completed);
  if (infraMission) {
    infraMission.completed = true;
    postTransaction(next, 'investment_income', `Mission Grant: ${infraMission.title}`, infraMission.rewardTreasury);
  }

  return {
    ok: true,
    message: `Started ${def.label} (L${currentLevel + 1}) in ${t.name} (${upgradeCost} ${next.currencyCode}).`,
    state: recalculateMetrics(next),
  };
}

export function recruitForceInTerritory(
  state: CampaignState,
  territoryId: string,
  branch: 'army' | 'navy' | 'air',
  delta: number
): ActionResult {
  const next = cloneState(state);
  const t = next.territories.find((item) => item.id === territoryId);
  if (!t || t.ownerId !== 'player') {
    return { ok: false, message: 'Select one of your owned territories to recruit or demobilize forces.', state };
  }

  if (branch === 'navy' && t.seaLinks.length === 0 && t.navalPortLevel === 0) {
    return { ok: false, message: `${t.name} is landlocked without a deepwater port.`, state };
  }

  if (branch === 'air' && t.airSquadrons === null) {
    return {
      ok: false,
      message: `Aviation forces require 20th-century era or researching Military Aviation & Radar.`,
      state,
    };
  }

  const unitCost = branch === 'army' ? 90 : branch === 'navy' ? 130 : 165;
  if (delta > 0 && next.treasury < unitCost) {
    return {
      ok: false,
      message: `Need ${unitCost} ${next.currencyCode} to deploy ${branch} forces in ${t.name}.`,
      state,
    };
  }

  if (branch === 'army') {
    if (delta < 0 && t.armyDivisions + delta < 0) return { ok: false, message: 'No divisions left to demobilize.', state };
    t.armyDivisions += delta;
    t.trainedDivisions = Math.min(t.armyDivisions, t.trainedDivisions ?? 0);
  } else if (branch === 'navy') {
    if (delta < 0 && t.navalFleets + delta < 0) return { ok: false, message: 'No naval fleets left to decommission.', state };
    t.navalFleets += delta;
  } else {
    const cur = t.airSquadrons ?? 0;
    if (delta < 0 && cur + delta < 0) return { ok: false, message: 'No air squadrons left to stand down.', state };
    t.airSquadrons = cur + delta;
  }

  if (delta > 0) {
    postTransaction(next, 'military_expense', `Force Deployment (${branch.toUpperCase()}) in ${t.name}`, -unitCost);
  }

  return {
    ok: true,
    message:
      delta > 0
        ? `Deployed +${delta} ${branch} units in ${t.name}.`
        : `Demobilized ${Math.abs(delta)} ${branch} units in ${t.name}.`,
    state: recalculateMetrics(next),
  };
}

export function trainForcesInTerritory(
  state: CampaignState,
  territoryId: string,
  count = 2
): ActionResult {
  const next = cloneState(state);
  const t = next.territories.find((item) => item.id === territoryId);
  if (!t || t.ownerId !== 'player') {
    return { ok: false, message: 'Select an owned province to train Elite Regular divisions.', state };
  }
  const currentTrained = Math.min(t.armyDivisions, t.trainedDivisions ?? 0);
  const untrainedAvailable = t.armyDivisions - currentTrained;
  if (untrainedAvailable <= 0) {
    return { ok: false, message: `All ${t.armyDivisions} divisions in ${t.name} are already Trained Elites.`, state };
  }
  const actualCount = Math.max(1, Math.min(count, untrainedAvailable));
  const cost = actualCount * 75;
  if (next.treasury < cost) {
    return { ok: false, message: `Need ${cost} ${next.currencyCode} to train ${actualCount} Elite Regulars in ${t.name}.`, state };
  }
  postTransaction(next, 'military_expense', `Elite Combat Training (${actualCount} div) in ${t.capital}`, -cost);
  t.trainedDivisions = currentTrained + actualCount;
  return {
    ok: true,
    message: `Trained +${actualCount} Elite Regular divisions in ${t.capital} (2.4x battlefield combat weight).`,
    state: recalculateMetrics(next),
  };
}

export function startNuclearProgram(state: CampaignState): ActionResult {
  const next = cloneState(state);
  const cur = next.nuclear ?? { status: 'none', progress: 0, warheads: 0, deterrenceOnly: true };
  if (cur.status === 'armed') {
    return { ok: false, message: 'Strategic nuclear deterrent is already operational under Restraint Doctrine.', state };
  }
  if (cur.status === 'researching') {
    return { ok: false, message: `Nuclear Research Program already underway (${Math.round(cur.progress)}%).`, state };
  }
  const eraReady = next.year >= 1945 || next.tech.unlockedIds.includes('tech_aviation_radar');
  if (!eraReady) {
    return { ok: false, message: 'Nuclear program requires 1945+ era or researching Military Aviation & Radar.', state };
  }
  const owned = next.territories.filter((t) => t.ownerId === 'player');
  if (owned.length < 2) {
    return { ok: false, message: 'Need control of at least 2 provinces to sustain a strategic nuclear program.', state };
  }
  const hasHub = owned.some((t) => t.industryLevel >= 6 && t.educationLevel >= 6);
  if (!hasHub) {
    return { ok: false, message: 'Requires at least one province with Industry L6+ and Education L6+.', state };
  }
  if (next.treasury < 6000) {
    return { ok: false, message: `Need at least 6,000 ${next.currencyCode} treasury reserves to initiate nuclear research.`, state };
  }

  postTransaction(next, 'research_expense', 'Strategic Nuclear Deterrence Program', -2500);
  next.nuclear = {
    status: 'researching',
    progress: 0,
    warheads: 0,
    deterrenceOnly: true,
  };
  next.events.unshift({
    id: `ev_nuc_${next.nextEntityId++}`,
    day: next.day,
    month: next.month,
    year: next.year,
    yearLabel: next.yearLabel,
    title: 'Strategic Nuclear Deterrence Program Initiated',
    summary: `${next.nationName} authorized a defensive nuclear research program anchored by L6+ industry and academies.`,
    isHistoricalFact: false,
    epistemicTag: 'alternate_history',
  });
  return {
    ok: true,
    message: 'Nuclear Deterrence Program initiated (-2,500 treasury). Progress advances daily.',
    state: recalculateMetrics(next),
  };
}

export function redeployForce(
  state: CampaignState,
  fromTerritoryId: string,
  toTerritoryId: string,
  branch: 'army' | 'navy' | 'air',
  count = 2
): ActionResult {
  const next = cloneState(state);
  const from = next.territories.find((t) => t.id === fromTerritoryId);
  const to = next.territories.find((t) => t.id === toTerritoryId);
  if (!from || !to) return { ok: false, message: 'Invalid origin or destination territory.', state };
  if (from.id === to.id) return { ok: false, message: 'Origin and destination must be different provinces.', state };
  if (from.ownerId !== 'player' || to.ownerId !== 'player') {
    return { ok: false, message: 'Strategic redeployment requires owning both provinces.', state };
  }

  const bothCoastal =
    (from.seaLinks.length > 0 || from.navalPortLevel > 0) &&
    (to.seaLinks.length > 0 || to.navalPortLevel > 0);
  const connected =
    from.adjacentIds.includes(to.id) ||
    from.seaLinks.includes(to.id) ||
    branch === 'air' ||
    (branch === 'navy' && bothCoastal);

  if (!connected) {
    return {
      ok: false,
      message:
        branch === 'navy'
          ? `Both ${from.capital} and ${to.capital} require coastal naval ports to transfer fleets.`
          : `No direct land border or sea lane between ${from.name} and ${to.name}.`,
      state,
    };
  }

  if (branch === 'army') {
    const moved = Math.min(count, from.armyDivisions);
    if (moved <= 0) return { ok: false, message: `No army divisions stationed in ${from.name}.`, state };
    const fromTrained = Math.min(from.armyDivisions, from.trainedDivisions ?? 0);
    const movedTrained = Math.min(fromTrained, Math.round((fromTrained / Math.max(1, from.armyDivisions)) * moved));
    from.armyDivisions -= moved;
    from.trainedDivisions = Math.max(0, fromTrained - movedTrained);
    to.armyDivisions += moved;
    to.trainedDivisions = (to.trainedDivisions ?? 0) + movedTrained;
    return { ok: true, message: `Redeployed ${moved} divisions from ${from.capital} to ${to.capital}.`, state: recalculateMetrics(next) };
  }

  if (branch === 'navy') {
    const moved = Math.min(count, from.navalFleets);
    if (moved <= 0) return { ok: false, message: `No fleets stationed in ${from.name}.`, state };
    from.navalFleets -= moved;
    to.navalFleets += moved;
    return { ok: true, message: `Relocated ${moved} naval squadrons from ${from.capital} Port to ${to.capital} Port.`, state: recalculateMetrics(next) };
  }

  if (from.airSquadrons === null || to.airSquadrons === null) {
    return { ok: false, message: 'Aviation is unavailable in this period.', state };
  }
  const moved = Math.min(count, from.airSquadrons);
  if (moved <= 0) return { ok: false, message: `No air squadrons stationed in ${from.name}.`, state };
  from.airSquadrons -= moved;
  to.airSquadrons += moved;
  return { ok: true, message: `Flew ${moved} air squadrons from ${from.capital} to ${to.capital}.`, state: recalculateMetrics(next) };
}

export function startResearch(state: CampaignState, techId: string): ActionResult {
  const next = cloneState(state);
  if (next.tech.unlockedIds.includes(techId)) {
    return { ok: false, message: 'Technology already researched.', state };
  }
  const def = TECH_TREE.find((t) => t.id === techId);
  if (!def) return { ok: false, message: 'Unknown technology.', state };

  next.tech.activeTechId = techId;
  next.tech.activeProgress = 0;
  return {
    ok: true,
    message: `Research team assigned to ${def.name}.`,
    state: recalculateMetrics(next),
  };
}

export function adjustMilitary(
  state: CampaignState,
  branch: 'army' | 'navy' | 'air',
  delta: number
): ActionResult {
  return recruitForceInTerritory(state, state.selectedTerritoryId || state.homeTerritoryId, branch, delta > 0 ? 2 : -2);
}

export function setDepartmentBudget(state: CampaignState, deptId: DepartmentId, budget: number): CampaignState {
  const next = cloneState(state);
  const dept = next.departments.find((d) => d.id === deptId);
  if (dept) {
    dept.budgetLevel = Math.max(50, Math.min(150, Math.round(budget)));
  }
  return recalculateMetrics(next);
}

export function toggleMinisterAutomation(state: CampaignState, deptId: DepartmentId): CampaignState {
  const next = cloneState(state);
  const dept = next.departments.find((d) => d.id === deptId);
  if (dept) {
    dept.autoManage = !dept.autoManage;
  }
  return recalculateMetrics(next);
}

export function togglePolicy(state: CampaignState, policyId: string): CampaignState {
  const next = cloneState(state);
  const pol = next.policies.find((p) => p.id === policyId);
  if (pol) {
    pol.active = !pol.active;
    postTransaction(
      next,
      'policy_cost',
      `${pol.active ? 'Enacted' : 'Repealed'} Policy: ${pol.name}`,
      pol.active ? -Math.round(pol.monthlyCost * 0.25) : 0
    );
  }
  return recalculateMetrics(next);
}

export function performDiplomaticAction(
  state: CampaignState,
  targetId: string,
  action: 'send_envoy' | 'trade_pact' | 'non_aggression' | 'alliance' | 'foreign_aid'
): ActionResult {
  const next = cloneState(state);
  const rel = next.diplomacy.find((d) => d.id === targetId);
  if (!rel) return { ok: false, message: 'Diplomatic partner not found.', state };

  if (action === 'send_envoy') {
    if (next.treasury < 50) return { ok: false, message: 'Need 50 treasury to dispatch envoy.', state };
    postTransaction(next, 'diplomacy_cost', `Diplomatic Envoy to ${rel.name}`, -50);
    rel.relation = Math.min(100, rel.relation + 12);
    return { ok: true, message: `Envoy improved relations with ${rel.name} (+12).`, state: recalculateMetrics(next) };
  }

  if (action === 'foreign_aid') {
    if (next.treasury < 140) return { ok: false, message: 'Need 140 treasury for economic aid.', state };
    postTransaction(next, 'diplomacy_cost', `Economic Aid Package to ${rel.name}`, -140);
    rel.relation = Math.min(100, rel.relation + 22);
    return { ok: true, message: `Economic aid raised standing with ${rel.name} (+22).`, state: recalculateMetrics(next) };
  }

  if (action === 'non_aggression') {
    if (rel.relation < 0) {
      return { ok: false, message: `Improve relations above 0 with ${rel.name} before signing Non-Aggression.`, state };
    }
    if (rel.treaty === 'none') rel.treaty = 'non_aggression';
    rel.strategicThreat = Math.max(5, rel.strategicThreat - 25);
    return { ok: true, message: `Non-Aggression Pact ratified with ${rel.name}.`, state: recalculateMetrics(next) };
  }

  if (action === 'trade_pact') {
    if (rel.relation < 20) {
      return { ok: false, message: `Need relation >= +20 with ${rel.name} (currently ${rel.relation}).`, state };
    }
    rel.treaty = 'trade_pact';
    rel.tradeValue = Math.max(95, rel.tradeValue);
    const tradeMission = next.missions.find((m) => m.id === 'm_trade' && !m.completed);
    if (tradeMission) {
      tradeMission.completed = true;
      postTransaction(next, 'investment_income', `Mission Grant: ${tradeMission.title}`, tradeMission.rewardTreasury);
    }
    return { ok: true, message: `Trade Pact ratified with ${rel.name}!`, state: recalculateMetrics(next) };
  }

  if (action === 'alliance') {
    if (rel.relation < 55) {
      return { ok: false, message: `Need relation >= +55 with ${rel.name} to form a Formal Alliance.`, state };
    }
    rel.treaty = 'alliance';
    rel.tradeValue = Math.max(150, rel.tradeValue);
    rel.strategicThreat = 0;
    return { ok: true, message: `Strategic Alliance signed with ${rel.name}!`, state: recalculateMetrics(next) };
  }

  return { ok: false, message: 'Unknown diplomatic action.', state };
}

export function createBattlePlan(
  state: CampaignState,
  input: {
    type: BattlePlanType;
    fromTerritoryId: string;
    toTerritoryId: string;
    waypoints: Array<[number, number]>;
    posture?: BattlePlanPosture;
    assignedDivisions?: number;
    assignedFleets?: number;
    assignedAir?: number;
  }
): ActionResult {
  const next = cloneState(state);
  const from = next.territories.find((t) => t.id === input.fromTerritoryId);
  const to = next.territories.find((t) => t.id === input.toTerritoryId);

  if (!from || from.ownerId !== 'player') {
    return { ok: false, message: 'Origin territory must be under your control.', state };
  }

  if (input.type === 'defensive_frontline') {
    from.frontlineEntrenchment = Math.min(3, (from.frontlineEntrenchment ?? 0) + 1);
    const plan: BattlePlanOrder = {
      id: `bp_${next.nextEntityId++}`,
      ownerId: 'player',
      type: 'defensive_frontline',
      label: `Defensive Frontline: ${from.name}`,
      fromTerritoryId: from.id,
      toTerritoryId: to?.id ?? from.id,
      waypoints: input.waypoints,
      assignedDivisions: Math.max(2, Math.min(from.armyDivisions, input.assignedDivisions ?? from.armyDivisions)),
      assignedFleets: 0,
      assignedAir: 0,
      posture: input.posture ?? 'cautious',
      active: true,
      progress: 100,
    };
    next.battlePlans.push(plan);
    return {
      ok: true,
      message: `Fortified defensive frontline around ${from.name} (+1 Entrenchment Shield).`,
      state: recalculateMetrics(next),
    };
  }

  if (!to || to.ownerId === 'player') {
    return { ok: false, message: 'Offensive battle arrow must target a foreign territory.', state };
  }

  const hasSeaRoute = from.seaLinks.includes(to.id) || (from.navalPortLevel > 0 && to.seaLinks.length > 0);
  const connected = from.adjacentIds.includes(to.id) || hasSeaRoute || input.type === 'amphibious_assault';
  if (!connected) {
    return { ok: false, message: `No direct frontier or naval route between ${from.name} and ${to.name}.`, state };
  }

  if (from.armyDivisions < 2) {
    return { ok: false, message: `Deploy at least 2 army divisions in ${from.name} before planning an offensive.`, state };
  }

  const assignedDivisions = Math.max(
    1,
    Math.min(from.armyDivisions, input.assignedDivisions ?? Math.max(2, Math.floor(from.armyDivisions * 0.75)))
  );
  const assignedFleets = hasSeaRoute
    ? Math.max(0, Math.min(from.navalFleets, input.assignedFleets ?? Math.min(from.navalFleets, 2)))
    : 0;
  const maxAir = from.airSquadrons ?? 0;
  const assignedAir = maxAir > 0
    ? Math.max(0, Math.min(maxAir, input.assignedAir ?? Math.min(maxAir, 2)))
    : 0;

  const plan: BattlePlanOrder = {
    id: `bp_${next.nextEntityId++}`,
    ownerId: 'player',
    type: from.adjacentIds.includes(to.id) ? 'offensive_arrow' : 'amphibious_assault',
    label: `Operation ${to.capital}`,
    fromTerritoryId: from.id,
    toTerritoryId: to.id,
    waypoints: input.waypoints,
    assignedDivisions,
    assignedFleets,
    assignedAir,
    posture: input.posture ?? 'balanced',
    active: true,
    progress: 0,
  };
  next.battlePlans.push(plan);

  const alreadyAtWar = next.wars.some((w) => w.active && w.enemyId === to.ownerId);
  return {
    ok: true,
    message: alreadyAtWar
      ? `Spearhead "${plan.label}" launched (${assignedDivisions} Army, ${assignedFleets} Navy, ${assignedAir} Air).`
      : `Battle plan "${plan.label}" ready (${assignedDivisions}A · ${assignedFleets}N · ${assignedAir}Air). Declare war on ${to.ownerName} to launch.`,
    state: recalculateMetrics(next),
  };
}

export function toggleBattlePlanActive(state: CampaignState, planId: string): CampaignState {
  const next = cloneState(state);
  const plan = next.battlePlans.find((b) => b.id === planId);
  if (plan) plan.active = !plan.active;
  return next;
}

export function removeBattlePlan(state: CampaignState, planId: string): CampaignState {
  const next = cloneState(state);
  next.battlePlans = next.battlePlans.filter((b) => b.id !== planId);
  return next;
}

export function clearBattlePlans(state: CampaignState): CampaignState {
  const next = cloneState(state);
  next.battlePlans = next.battlePlans.filter((b) => b.ownerId !== 'player');
  return next;
}

export function declareWar(
  state: CampaignState,
  targetId: string,
  casusBelli = 'Territorial Sovereignty Claim'
): ActionResult {
  const next = cloneState(state);
  const ai = next.aiNations.find((a) => a.id === targetId);
  const rel = next.diplomacy.find((d) => d.id === targetId || (ai && d.name === ai.name));
  const enemyName = ai?.name ?? rel?.name;

  if (!enemyName) {
    return { ok: false, message: 'Target nation not found.', state };
  }
  if (next.wars.some((w) => w.active && (w.enemyId === targetId || w.enemyName === enemyName || w.alliedEnemyIds?.includes(targetId)))) {
    return { ok: false, message: `Already at war with ${enemyName}.`, state };
  }

  if (rel) {
    rel.atWar = true;
    rel.treaty = 'none';
    rel.tradeValue = 0;
    rel.relation = -100;
    rel.strategicThreat = 100;
    rel.warScore = 0;
  }
  if (ai) {
    ai.relationToPlayer = -100;
    ai.treaty = 'none';
  }

  // Pull coalition partners or formal AI allies into the war
  const alliedEnemyIds: string[] = [];
  const alliedNames: string[] = [];
  if (ai?.coalitionId) {
    for (const otherAi of next.aiNations) {
      if (otherAi.id !== ai.id && otherAi.coalitionId === ai.coalitionId) {
        const hasTerr = next.territories.some((t) => t.ownerId === otherAi.id);
        if (!hasTerr) continue;
        alliedEnemyIds.push(otherAi.id);
        alliedNames.push(otherAi.name);
        otherAi.relationToPlayer = -100;
        otherAi.treaty = 'none';
        const otherRel = next.diplomacy.find((d) => d.id === otherAi.id || d.name === otherAi.name);
        if (otherRel) {
          otherRel.atWar = true;
          otherRel.treaty = 'none';
          otherRel.tradeValue = 0;
          otherRel.relation = -100;
          otherRel.strategicThreat = 100;
        }
      }
    }
  }

  next.wars.push({
    id: `war_${next.nextEntityId++}`,
    enemyId: ai?.id ?? targetId,
    enemyName,
    casusBelli,
    startedYearLabel: next.yearLabel,
    aggressor: 'player',
    playerWarScore: 0,
    active: true,
    playerCasualties: 0,
    enemyCasualties: 0,
    alliedEnemyIds: alliedEnemyIds.length > 0 ? alliedEnemyIds : undefined,
  });

  next.worldOrg.reputation = Math.max(10, next.worldOrg.reputation - 8);
  const coalitionNote =
    alliedNames.length > 0
      ? ` Coalition pact triggered: ${alliedNames.slice(0, 4).join(', ')}${alliedNames.length > 4 ? ` (+${alliedNames.length - 4} more)` : ''} entered the war alongside ${enemyName}!`
      : '';
  next.events.unshift({
    id: `ev_war_${next.nextEntityId++}`,
    day: next.day,
    month: next.month,
    year: next.year,
    yearLabel: next.yearLabel,
    title: `War Declared on ${enemyName}`,
    summary: `${next.nationName} formally declared war on ${enemyName} citing: ${casusBelli}.${coalitionNote}`,
    isHistoricalFact: false,
    epistemicTag: 'alternate_history',
  });

  if (alliedNames.length > 0) {
    pushAdvisorAlert(next, {
      severity: 'urgent',
      title: `Coalition Escalation: ${alliedNames.length} Allies Joined ${enemyName}`,
      message: `${alliedNames.slice(0, 3).join(', ')} honored their ${ai?.coalitionId?.toUpperCase()} defense pact against us. Prepare multi-front defenses.`,
      suggestedDrawer: 'military',
    });
  }

  return {
    ok: true,
    message: `War declared on ${enemyName}!${coalitionNote}`,
    state: recalculateMetrics(next),
  };
}

export function negotiatePeace(
  state: CampaignState,
  enemyId: string,
  terms: 'white_peace' | 'annex_occupied' | 'reparations'
): ActionResult {
  const next = cloneState(state);
  const war = next.wars.find((w) => w.active && w.enemyId === enemyId);
  if (!war) return { ok: false, message: 'No active war found with this power.', state };

  if (terms === 'reparations' && war.playerWarScore < 10) {
    return { ok: false, message: `Need at least +10 War Score to demand reparations (currently ${war.playerWarScore}).`, state };
  }
  if (terms === 'annex_occupied' && war.playerWarScore < 15) {
    return { ok: false, message: `Need at least +15 War Score to force territorial concessions.`, state };
  }
  if (terms === 'white_peace' && war.playerWarScore < -25) {
    return { ok: false, message: `Enemy refuses White Peace while holding a decisive battlefield advantage (${war.playerWarScore}).`, state };
  }

  war.active = false;
  const peaceIds = [enemyId, ...(war.alliedEnemyIds ?? [])];
  for (const pid of peaceIds) {
    const stillAtWarElsewhere = next.wars.some(
      (w) => w.active && (w.enemyId === pid || w.alliedEnemyIds?.includes(pid))
    );
    if (stillAtWarElsewhere) continue;
    const rel = next.diplomacy.find((d) => d.id === pid || (pid === enemyId && d.name === war.enemyName));
    if (rel) {
      rel.atWar = false;
      rel.treaty = 'non_aggression';
      rel.relation = -20;
      rel.warScore = 0;
    }
  }

  if (terms === 'reparations') {
    postTransaction(next, 'investment_income', `War Reparations from ${war.enemyName}`, 550);
  } else if (terms === 'annex_occupied') {
    for (const t of next.territories) {
      if (t.ownerId === 'player' && t.occupiedBy === 'player') {
        t.deJureOwnerId = 'player';
        t.occupiedBy = null;
        t.contestedBy = 'Recently Ceded by Treaty';
      }
    }
    postTransaction(next, 'investment_income', `Peace Treaty Settlement with ${war.enemyName}`, 240);
  }

  // Clear war arrows against this enemy or its coalition partners
  next.battlePlans = next.battlePlans.filter((bp) => {
    if (peaceIds.includes(bp.ownerId)) return false;
    const targetTerr = next.territories.find((t) => t.id === bp.toTerritoryId);
    if (bp.type !== 'defensive_frontline' && targetTerr && peaceIds.includes(targetTerr.ownerId)) return false;
    return true;
  });

  next.events.unshift({
    id: `ev_peace_${next.nextEntityId++}`,
    day: next.day,
    month: next.month,
    year: next.year,
    yearLabel: next.yearLabel,
    title: `Peace Treaty Signed with ${war.enemyName}`,
    summary: `Hostilities ended via ${terms.replace('_', ' ')} at War Score ${war.playerWarScore}.`,
    isHistoricalFact: false,
    epistemicTag: 'alternate_history',
  });

  return {
    ok: true,
    message: `Peace treaty concluded with ${war.enemyName} (${terms.replace('_', ' ')}).`,
    state: recalculateMetrics(next),
  };
}

export function imposeSanctions(state: CampaignState, targetId: string): ActionResult {
  const next = cloneState(state);
  const rel = next.diplomacy.find((d) => d.id === targetId);
  if (!rel) return { ok: false, message: 'Target nation not found.', state };

  rel.sanctioned = !rel.sanctioned;
  if (rel.sanctioned) {
    rel.tradeValue = 0;
    rel.relation = Math.max(-100, rel.relation - 18);
    if (rel.treaty === 'trade_pact') rel.treaty = 'none';
  }
  const ai = next.aiNations.find((a) => a.id === targetId);
  if (ai && rel.sanctioned) {
    ai.treasury = Math.max(0, ai.treasury - 180);
  }

  return {
    ok: true,
    message: rel.sanctioned
      ? `Economic & trade sanctions imposed on ${rel.name}.`
      : `Sanctions lifted on ${rel.name}.`,
    state: recalculateMetrics(next),
  };
}

export function proposeSummitResolution(state: CampaignState, resolutionId: string): ActionResult {
  const next = cloneState(state);
  const res = next.worldOrg.resolutions.find((r) => r.id === resolutionId);
  if (!res) return { ok: false, message: 'Resolution not found.', state };
  if (res.status !== 'open') return { ok: false, message: `${res.title} has already been voted upon.`, state };

  const postureBonus =
    next.foreignPolicyPosture === 'liberal_institutionalism' || next.foreignPolicyPosture === 'collective_security'
      ? 10
      : 0;
  const supportBase = Math.round(next.worldOrg.memberCount * ((next.reputation + postureBonus) / 145));
  const votesFor = Math.min(next.worldOrg.memberCount - 4, Math.max(12, supportBase));
  const votesAgainst = next.worldOrg.memberCount - votesFor;
  const passed = votesFor > votesAgainst;

  res.votesFor = votesFor;
  res.votesAgainst = votesAgainst;
  res.status = passed ? 'passed' : 'rejected';

  if (passed) {
    next.worldOrg.reputation = Math.min(100, next.worldOrg.reputation + 8);
    if (res.category === 'free_trade') {
      postTransaction(next, 'trade_income', `${next.worldOrg.orgName}: Free Trade Accord Dividend`, 220);
      next.diplomacy.forEach((d) => {
        if (!d.atWar) d.relation = Math.min(100, d.relation + 8);
      });
    } else if (res.category === 'arms_limitation') {
      next.diplomacy.forEach((d) => {
        d.strategicThreat = Math.max(5, d.strategicThreat - 10);
      });
    } else if (res.category === 'sanctions_regime') {
      next.aiNations.forEach((ai) => {
        if (ai.relationToPlayer < 0) ai.treasury = Math.max(0, ai.treasury - 150);
      });
    }
  } else {
    next.worldOrg.reputation = Math.max(10, next.worldOrg.reputation - 3);
  }

  next.events.unshift({
    id: `ev_org_${next.nextEntityId++}`,
    day: next.day,
    month: next.month,
    year: next.year,
    yearLabel: next.yearLabel,
    title: `${next.worldOrg.orgName}: ${res.title} ${passed ? 'Passed' : 'Rejected'}`,
    summary: `Assembly vote concluded ${votesFor}–${votesAgainst} (${res.irTheory} framework).`,
    isHistoricalFact: false,
    epistemicTag: 'alternate_history',
  });

  return {
    ok: true,
    message: `${res.title} ${passed ? 'PASSED' : 'REJECTED'} (${votesFor}–${votesAgainst}).`,
    state: recalculateMetrics(next),
  };
}

export function resolveCabinetDecision(state: CampaignState, optionId: string): ActionResult {
  const next = cloneState(state);
  const dec = next.activeDecision;
  if (!dec) return { ok: false, message: 'No pending Cabinet decision.', state };
  const opt = dec.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, message: 'Invalid decision option.', state };

  if (opt.effects.treasury) {
    postTransaction(next, 'policy_cost', `Cabinet Decision: ${opt.label}`, opt.effects.treasury);
  }
  if (opt.effects.army) {
    const home = next.territories.find((t) => t.id === next.homeTerritoryId);
    if (home) home.armyDivisions += opt.effects.army;
  }
  if (opt.effects.reputation) {
    next.worldOrg.reputation = Math.max(5, Math.min(100, next.worldOrg.reputation + opt.effects.reputation));
  }
  if (opt.effects.relationDelta) {
    next.diplomacy.forEach((d) => {
      if (!d.atWar) d.relation = Math.max(-100, Math.min(100, d.relation + opt.effects.relationDelta!));
    });
  }

  next.events.unshift({
    id: `ev_cab_${next.nextEntityId++}`,
    day: next.day,
    month: next.month,
    year: next.year,
    yearLabel: next.yearLabel,
    title: `${dec.title} [${opt.irTheory}]`,
    summary: `${opt.label} — ${opt.summary}`,
    isHistoricalFact: false,
    epistemicTag: 'alternate_history',
  });

  next.activeDecision = null;
  return {
    ok: true,
    message: `Executive directive issued (${opt.irTheory}): ${opt.label}.`,
    state: recalculateMetrics(next),
  };
}

export function setTaxRate(state: CampaignState, taxRate: number): CampaignState {
  const next = cloneState(state);
  next.taxRate = Math.max(10, Math.min(45, Math.round(taxRate)));
  return recalculateMetrics(next);
}

export function setMobilizationLaw(state: CampaignState, law: MobilizationLaw): CampaignState {
  const next = cloneState(state);
  next.mobilizationLaw = law;
  return recalculateMetrics(next);
}

export function setForeignPolicyPosture(state: CampaignState, posture: ForeignPolicyPosture): CampaignState {
  const next = cloneState(state);
  next.foreignPolicyPosture = posture;
  return recalculateMetrics(next);
}

function stepAiNations(state: CampaignState): void {
  // Deterministic AI nations operating under the SAME economic & terrain constraints (zero hidden cheats!)
  for (const ai of state.aiNations) {
    const owned = state.territories.filter((t) => t.ownerId === ai.id);
    if (owned.length === 0) continue;

    const rel = state.diplomacy.find((d) => d.id === ai.id || d.name === ai.name);
    const sanctionPenalty = rel?.sanctioned ? 0.72 : 1.0;

    const income = Math.round(
      owned.reduce((sum, t) => sum + t.industryLevel * 22 + t.agricultureLevel * 12 + t.navalPortLevel * 10, 0) *
        sanctionPenalty
    );
    const upkeep = owned.reduce((sum, t) => sum + t.armyDivisions * 4 + t.navalFleets * 5, 0);
    ai.treasury = Math.round(ai.treasury + income - upkeep);
    ai.gdpScore = owned.reduce((sum, t) => sum + t.industryLevel * 24 + t.infrastructureLevel * 14, 0);

    // AI builds territory upgrades (up to L10) or recruits/trains troops only if its real treasury can afford it
    if (ai.treasury >= 260) {
      const target = owned[0];
      if (rel?.atWar && target.armyDivisions < 26) {
        ai.treasury -= 140;
        target.armyDivisions += 2;
        if ((target.trainedDivisions ?? 0) < target.armyDivisions && ai.treasury >= 120) {
          ai.treasury -= 75;
          target.trainedDivisions = Math.min(target.armyDivisions, (target.trainedDivisions ?? 0) + 1);
        }
      } else if (ai.strategyFocus === 'economic' && target.industryLevel < MAX_SUBSYSTEM_LEVEL) {
        const c = getTerritoryUpgradeCost('industry', target.industryLevel);
        if (ai.treasury >= c) {
          ai.treasury -= c;
          target.industryLevel += 1;
        }
      } else if (ai.strategyFocus === 'defensive' && target.fortificationLevel < 8) {
        const c = getTerritoryUpgradeCost('fortification', target.fortificationLevel);
        if (ai.treasury >= c) {
          ai.treasury -= c;
          target.fortificationLevel += 1;
          target.armyDivisions += 1;
        }
      } else if (target.infrastructureLevel < MAX_SUBSYSTEM_LEVEL) {
        const c = getTerritoryUpgradeCost('infrastructure', target.infrastructureLevel);
        if (ai.treasury >= c) {
          ai.treasury -= c;
          target.infrastructureLevel += 1;
        }
      }
    }

    // AI Warfare Initiative: hostile border nations can declare war & launch offensive arrows!
    const borderPlayerTerrs = owned.flatMap((ot) =>
      ot.adjacentIds
        .map((adjId) => state.territories.find((pt) => pt.id === adjId && pt.ownerId === 'player'))
        .filter((x): x is TerritoryState => Boolean(x))
        .map((playerTerr) => ({ from: ot, to: playerTerr }))
    );

    const activeWar = state.wars.find(
      (w) => w.active && (w.enemyId === ai.id || w.alliedEnemyIds?.includes(ai.id))
    );
    if (
      !activeWar &&
      borderPlayerTerrs.length > 0 &&
      rel &&
      !rel.atWar &&
      rel.treaty === 'none' &&
      (rel.relation <= -40 || ai.relationToPlayer <= -40) &&
      state.tick >= 12
    ) {
      const roll = nextRng(state);
      if (roll < 0.16) {
        rel.atWar = true;
        rel.relation = -100;
        const alliedIds: string[] = [];
        if (ai.coalitionId) {
          for (const ally of state.aiNations) {
            if (ally.id !== ai.id && ally.coalitionId === ai.coalitionId && state.territories.some((t) => t.ownerId === ally.id)) {
              alliedIds.push(ally.id);
              ally.relationToPlayer = -100;
              const allyRel = state.diplomacy.find((d) => d.id === ally.id);
              if (allyRel) {
                allyRel.atWar = true;
                allyRel.relation = -100;
              }
            }
          }
        }
        state.wars.push({
          id: `war_${state.nextEntityId++}`,
          enemyId: ai.id,
          enemyName: ai.name,
          casusBelli: 'Border Hegemony & Strategic Expansion',
          startedYearLabel: state.yearLabel,
          aggressor: 'ai',
          playerWarScore: 0,
          active: true,
          playerCasualties: 0,
          enemyCasualties: 0,
          alliedEnemyIds: alliedIds.length > 0 ? alliedIds : undefined,
        });
        state.events.unshift({
          id: `ev_ai_war_${state.nextEntityId++}`,
          day: state.day,
          month: state.month,
          year: state.year,
          yearLabel: state.yearLabel,
          title: `ALERT: ${ai.name} Declared War!`,
          summary: `${ai.name}${alliedIds.length > 0 ? ` and ${alliedIds.length} coalition allies` : ''} launched military mobilization along the ${borderPlayerTerrs[0].to.name} frontier.`,
          isHistoricalFact: false,
          epistemicTag: 'alternate_history',
        });
      }
    }

    // If at war with player (primary or coalition ally), launch counter-attack arrow on border province
    if (activeWar && borderPlayerTerrs.length > 0) {
      const hasActiveAiArrow = state.battlePlans.some((bp) => bp.ownerId === ai.id && bp.active);
      if (!hasActiveAiArrow && borderPlayerTerrs[0].from.armyDivisions >= 4) {
        const pair = borderPlayerTerrs[0];
        state.battlePlans.push({
          id: `bp_ai_${state.nextEntityId++}`,
          ownerId: ai.id,
          type: 'offensive_arrow',
          label: `${ai.name} Offensive → ${pair.to.capital}`,
          fromTerritoryId: pair.from.id,
          toTerritoryId: pair.to.id,
          waypoints: [
            [pair.from.lng, pair.from.lat],
            [(pair.from.lng + pair.to.lng) / 2, (pair.from.lat + pair.to.lat) / 2 + 2.2],
            [pair.to.lng, pair.to.lat],
          ],
          assignedDivisions: Math.max(3, Math.floor(pair.from.armyDivisions * 0.65)),
          assignedFleets: pair.from.navalFleets,
          assignedAir: pair.from.airSquadrons ?? 0,
          posture: 'balanced',
          active: true,
          progress: 0,
        });
      }
    }
  }
}

export function getAdvisorPersona(state: CampaignState): string {
  const id = state.nationId;
  if (id === 'hist_ottoman_1455' || id === 'hist_ottoman_empire') return `Grand Vizier to Sultan ${state.leader.name}`;
  if (id === 'hist_new_kingdom_egypt') return `Royal Vizier to Pharaoh ${state.leader.name}`;
  if (id === 'hist_achaemenid_persia') return `Imperial Chancellor to ${state.leader.name}`;
  if (id === 'hist_classical_athens') return `Strategos Aide to ${state.leader.name}`;
  if (id === 'hist_roman_empire') return `Praetorian Prefect to Emperor ${state.leader.name}`;
  if (id === 'hist_abbasid_caliphate') return `Chief Vizier to Caliph ${state.leader.name}`;
  if (id === 'hist_mughal_empire') return `Diwan-i-Ala to Padshah ${state.leader.name}`;
  return `Chief Advisor to ${state.leader.title} ${state.leader.name}`;
}

export function dismissAdvisorAlert(state: CampaignState, alertId: string): CampaignState {
  const next = cloneState(state);
  next.advisorAlerts = (next.advisorAlerts ?? []).filter((a) => a.id !== alertId);
  return next;
}

function pushAdvisorAlert(
  state: CampaignState,
  alert: Omit<AdvisorAlert, 'id' | 'yearLabel' | 'advisorPersona' | 'createdTick'>
): void {
  if (!Array.isArray(state.advisorAlerts)) state.advisorAlerts = [];
  // Avoid flooding duplicates with the same title within 15 days (60 ticks)
  if (state.advisorAlerts.some((a) => a.title === alert.title && state.tick - a.createdTick < 60)) {
    return;
  }
  state.advisorAlerts.unshift({
    id: `adv_${state.nextEntityId++}`,
    ...alert,
    yearLabel: state.yearLabel,
    advisorPersona: getAdvisorPersona(state),
    createdTick: state.tick,
  });
  if (state.advisorAlerts.length > 10) {
    state.advisorAlerts = state.advisorAlerts.slice(0, 10);
  }
}

function evaluateProactiveAdvisor(state: CampaignState): void {
  if (state.treasury < 0) {
    pushAdvisorAlert(state, {
      severity: 'urgent',
      title: 'Treasury Debt Crisis',
      message: `Treasury has fallen into debt (${state.treasury.toLocaleString()} ${state.currencyCode}). Raise the tax rate cautiously in Government, sign Trade Pacts, or pause costly decrees to restore solvency.`,
      suggestedDrawer: 'economy',
    });
  } else if (state.treasury < 180) {
    pushAdvisorAlert(state, {
      severity: 'warning',
      title: 'Low Treasury Reserves',
      message: `Reserves dropped to ${state.treasury.toLocaleString()} ${state.currencyCode}. Avoid new military outlays until monthly trade & industrial surplus rebuilds the treasury.`,
      suggestedDrawer: 'economy',
    });
  }

  if (state.resources.food.net < 0 || state.resources.energy.net < 0) {
    const deficit = state.resources.food.net < 0 ? 'Food & Grain' : 'Energy Grid';
    pushAdvisorAlert(state, {
      severity: 'warning',
      title: `${deficit} Supply Deficit`,
      message: `${deficit} demand exceeds domestic output. Upgrade ${state.resources.food.net < 0 ? 'Agriculture' : 'Rail & Grid'} inside your provinces to prevent unrest.`,
      suggestedDrawer: 'economy',
    });
  }

  if (state.happiness < 52 || state.stability < 52) {
    pushAdvisorAlert(state, {
      severity: 'urgent',
      title: 'Citizen Happiness & Stability Warning',
      message: `Public approval has fallen (Happiness ${Math.round(state.happiness)}%, Stability ${Math.round(state.stability)}%). Lower taxes or invest in Education and Public Health.`,
      suggestedDrawer: 'government',
    });
  }

  const incomingEnemyArrow = state.battlePlans.find((bp) => bp.ownerId !== 'player' && bp.active);
  if (incomingEnemyArrow) {
    const target = state.territories.find((t) => t.id === incomingEnemyArrow.toTerritoryId);
    pushAdvisorAlert(state, {
      severity: 'urgent',
      title: `Enemy Offensive on ${target?.capital ?? 'Border'}`,
      message: `${incomingEnemyArrow.label} is advancing! Deploy reserve divisions or draw a Defensive Frontline shield to repel the assault.`,
      suggestedDrawer: 'military',
    });
  }
}

function stepTheaterCombat(state: CampaignState): void {
  const completedIds = new Set<string>();

  for (const plan of state.battlePlans) {
    if (!plan.active || plan.type === 'defensive_frontline') continue;
    const from = state.territories.find((t) => t.id === plan.fromTerritoryId);
    const to = state.territories.find((t) => t.id === plan.toTerritoryId);
    if (!from || !to) {
      completedIds.add(plan.id);
      continue;
    }

    const isPlayerOp = plan.ownerId === 'player';
    if (isPlayerOp && to.ownerId === 'player') {
      completedIds.add(plan.id);
      continue;
    }
    if (!isPlayerOp && to.ownerId !== 'player') {
      completedIds.add(plan.id);
      continue;
    }

    const enemyId = isPlayerOp ? to.ownerId : plan.ownerId;
    const war = state.wars.find(
      (w) => w.active && (w.enemyId === enemyId || w.alliedEnemyIds?.includes(enemyId))
    );
    if (!war) continue; // Battle plans wait ready until war is active!

    const terrainMod = to.terrain === 'mountains' ? 1.35 : to.terrain === 'desert' || to.terrain === 'jungle' ? 1.2 : 1.0;
    const entrenchMod = 1 + (to.frontlineEntrenchment ?? 0) * 0.16;
    const postureMult = plan.posture === 'blitz' ? 1.28 : plan.posture === 'cautious' ? 0.85 : 1.0;

    // Chess-like combat power: Trained Elite Regulars carry 2.4x combat weight vs 1.0x untrained levies!
    const activeDivs = Math.min(plan.assignedDivisions, from.armyDivisions);
    const atkTrained = Math.min(activeDivs, from.trainedDivisions ?? 0);
    const atkLevies = Math.max(0, activeDivs - atkTrained);
    const effectiveAtkLand = atkTrained * 2.4 + atkLevies * 1.0;

    const defTrained = Math.min(to.armyDivisions, to.trainedDivisions ?? 0);
    const defLevies = Math.max(0, to.armyDivisions - defTrained);
    const effectiveDefLand = defTrained * 2.4 + defLevies * 1.0;

    const attackPower =
      (effectiveAtkLand + plan.assignedFleets * 0.6 + plan.assignedAir * 0.95) *
      postureMult *
      (Math.max(50, from.supplyScore) / 100);
    const defensePower =
      (effectiveDefLand + to.fortificationLevel * 2.2) * terrainMod * entrenchMod;

    // Real battlefield risk: outmatched offensives stall, suffer division attrition, and can FAIL!
    if (attackPower < defensePower * 0.78 || activeDivs <= 0) {
      plan.progress = Math.max(0, plan.progress - 9);
      plan.assignedDivisions = Math.max(0, plan.assignedDivisions - 1);
      from.armyDivisions = Math.max(0, from.armyDivisions - 1);
      from.trainedDivisions = Math.min(from.armyDivisions, from.trainedDivisions ?? 0);

      if (isPlayerOp) {
        war.playerCasualties += 260;
        war.enemyCasualties += 90;
      } else {
        war.enemyCasualties += 260;
        war.playerCasualties += 95;
      }

      if (plan.assignedDivisions <= 0 || from.armyDivisions <= 0 || plan.progress <= 0) {
        completedIds.add(plan.id);
        if (isPlayerOp) {
          war.playerWarScore = Math.max(-100, war.playerWarScore - 8);
          const rel = state.diplomacy.find((d) => d.id === enemyId);
          if (rel) rel.warScore = war.playerWarScore;
          state.events.unshift({
            id: `ev_fail_${state.nextEntityId++}`,
            day: state.day,
            month: state.month,
            year: state.year,
            yearLabel: state.yearLabel,
            title: `Offensive Repulsed at ${to.capital}`,
            summary: `${plan.label} was defeated by stronger fortified defenders (${Math.round(defensePower)} def vs ${Math.round(attackPower)} atk). Train Elite Regulars or reinforce divisions before attacking again.`,
            isHistoricalFact: false,
            epistemicTag: 'alternate_history',
          });
          pushAdvisorAlert(state, {
            severity: 'urgent',
            title: `Assault Failed at ${to.capital}`,
            message: `Our offensive was repelled due to insufficient combat strength. Train Elite Regulars (2.4x combat power) or deploy reserves in ${from.capital}.`,
            suggestedDrawer: 'military',
          });
        } else {
          war.playerWarScore = Math.min(100, war.playerWarScore + 8);
          state.events.unshift({
            id: `ev_hold_${state.nextEntityId++}`,
            day: state.day,
            month: state.month,
            year: state.year,
            yearLabel: state.yearLabel,
            title: `Defense Held at ${to.capital}!`,
            summary: `Friendly forces broke ${plan.label} and inflicted heavy casualties on the invader (+8 War Score).`,
            isHistoricalFact: false,
            epistemicTag: 'alternate_history',
          });
        }
      }
      continue;
    }

    const advantage = Math.max(3, Math.min(26, 10 + (attackPower - defensePower) * 1.45));
    plan.progress = Math.min(100, plan.progress + advantage);

    const attackerLoss = plan.posture === 'blitz' ? 1 : 0;
    const defenderLoss = attackPower > defensePower ? 1 : 0;
    if (attackerLoss > 0 && from.armyDivisions > 1) {
      from.armyDivisions = Math.max(1, from.armyDivisions - 1);
      from.trainedDivisions = Math.min(from.armyDivisions, from.trainedDivisions ?? 0);
    }
    if (defenderLoss > 0 && to.armyDivisions > 0) {
      to.armyDivisions = Math.max(0, to.armyDivisions - 1);
      to.trainedDivisions = Math.min(to.armyDivisions, to.trainedDivisions ?? 0);
    }

    if (isPlayerOp) {
      war.playerCasualties += attackerLoss * 120 + 80;
      war.enemyCasualties += defenderLoss * 160 + 110;
    } else {
      war.enemyCasualties += attackerLoss * 120 + 80;
      war.playerCasualties += defenderLoss * 140 + 95;
    }

    if (plan.progress >= 100) {
      completedIds.add(plan.id);
      const prevOwner = to.ownerName;

      if (isPlayerOp) {
        const moved = Math.max(2, Math.min(from.armyDivisions - 1, Math.ceil(plan.assignedDivisions * 0.6)));
        const fromTrained = Math.min(from.armyDivisions, from.trainedDivisions ?? 0);
        const movedTrained = Math.min(fromTrained, Math.round((fromTrained / Math.max(1, from.armyDivisions)) * moved));
        from.armyDivisions = Math.max(1, from.armyDivisions - moved);
        from.trainedDivisions = Math.min(from.armyDivisions, Math.max(0, fromTrained - movedTrained));
        to.ownerId = 'player';
        to.ownerName = state.nationName;
        to.ownerColor = '#f59e0b';
        to.occupiedBy = 'player';
        to.capturedByPlayer = true;
        to.contestedBy = `Occupied from ${prevOwner}`;
        to.armyDivisions = moved;
        to.trainedDivisions = movedTrained;
        to.frontlineEntrenchment = 0;
        war.playerWarScore = Math.min(100, war.playerWarScore + 28);
        const rel = state.diplomacy.find((d) => d.id === enemyId);
        if (rel) rel.warScore = war.playerWarScore;

        state.events.unshift({
          id: `ev_cap_${state.nextEntityId++}`,
          day: state.day,
          month: state.month,
          year: state.year,
          yearLabel: state.yearLabel,
          title: `Victory: Captured ${to.name} (${to.capital})`,
          summary: `${plan.label} broke enemy lines and secured ${to.name} (+28 War Score). Reorganize industries and garrisons in the captured province.`,
          isHistoricalFact: false,
          epistemicTag: 'alternate_history',
        });
      } else {
        const ai = state.aiNations.find((a) => a.id === plan.ownerId);
        const moved = Math.max(2, Math.min(from.armyDivisions - 1, Math.ceil(plan.assignedDivisions * 0.55)));
        const fromTrained = Math.min(from.armyDivisions, from.trainedDivisions ?? 0);
        const movedTrained = Math.min(fromTrained, Math.round((fromTrained / Math.max(1, from.armyDivisions)) * moved));
        from.armyDivisions = Math.max(1, from.armyDivisions - moved);
        from.trainedDivisions = Math.min(from.armyDivisions, Math.max(0, fromTrained - movedTrained));
        to.ownerId = plan.ownerId;
        to.ownerName = ai?.name ?? prevOwner;
        to.ownerColor = ai?.color ?? '#ef4444';
        to.occupiedBy = plan.ownerId;
        to.capturedByPlayer = false;
        to.contestedBy = `Occupied by ${to.ownerName}`;
        to.armyDivisions = moved;
        to.trainedDivisions = movedTrained;
        war.playerWarScore = Math.max(-100, war.playerWarScore - 26);
        const rel = state.diplomacy.find((d) => d.id === plan.ownerId);
        if (rel) rel.warScore = war.playerWarScore;

        state.events.unshift({
          id: `ev_lost_${state.nextEntityId++}`,
          day: state.day,
          month: state.month,
          year: state.year,
          yearLabel: state.yearLabel,
          title: `PROVINCE LOST: ${to.name} Occupied by ${to.ownerName}!`,
          summary: `Enemy forces overwhelmed defenses in ${to.capital}. Organize a counter-offensive arrow to liberate the province.`,
          isHistoricalFact: false,
          epistemicTag: 'alternate_history',
        });
      }
    }
  }

  if (completedIds.size > 0) {
    state.battlePlans = state.battlePlans.filter((bp) => !completedIds.has(bp.id));
  }
}

export function stepSimulation(state: CampaignState, steps = 1): CampaignState {
  let current = cloneState(state);

  for (let s = 0; s < steps; s++) {
    current.tick += 1;
    const rawHour = current.hourOfDay + 6;
    current.hourOfDay = rawHour % 24;

    if (rawHour >= 24) {
      const closingDay = current.day;
      const closingMonth = current.month;
      const closingYear = current.year;

      // Advance regional construction projects
      for (const t of current.territories) {
        if (t.investmentQueue.length > 0) {
          const active = t.investmentQueue[0];
          const stepPct = 100 / Math.max(1, active.ticksRequired);
          active.progress = Math.min(100, active.progress + stepPct);
          if (active.progress >= 100) {
            if (active.projectId === 'infrastructure') t.infrastructureLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.infrastructureLevel + 1);
            if (active.projectId === 'industry') t.industryLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.industryLevel + 1);
            if (active.projectId === 'agriculture') t.agricultureLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.agricultureLevel + 1);
            if (active.projectId === 'education') t.educationLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.educationLevel + 1);
            if (active.projectId === 'naval_port') t.navalPortLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.navalPortLevel + 1);
            if (active.projectId === 'fortification') t.fortificationLevel = Math.min(MAX_SUBSYSTEM_LEVEL, t.fortificationLevel + 1);

            t.investmentQueue.shift();
            if (t.ownerId === 'player') {
              current.events.unshift({
                id: `ev_proj_${current.nextEntityId++}`,
                day: current.day,
                month: current.month,
                year: current.year,
                yearLabel: current.yearLabel,
                title: `${active.label} Completed in ${t.name}`,
                summary: `Regional capacity in ${t.name} has expanded. Supply efficiency and provincial output updated.`,
                isHistoricalFact: false,
                epistemicTag: 'alternate_history',
              });
            }
          }
        }
      }

      // Advance Nuclear Deterrence Program if researching
      if (current.nuclear?.status === 'researching') {
        current.nuclear.progress = Math.min(100, current.nuclear.progress + 5);
        if (current.nuclear.progress >= 100) {
          current.nuclear.status = 'armed';
          current.nuclear.warheads = 2;
          current.nuclear.deterrenceOnly = true;
          current.events.unshift({
            id: `ev_nuc_done_${current.nextEntityId++}`,
            day: current.day,
            month: current.month,
            year: current.year,
            yearLabel: current.yearLabel,
            title: 'Strategic Nuclear Deterrence Achieved',
            summary: `${current.nationName} completed its defensive nuclear deterrent (2 warheads, strict No-First-Use Deterrence Doctrine).`,
            isHistoricalFact: false,
            epistemicTag: 'alternate_history',
          });
          pushAdvisorAlert(current, {
            severity: 'report',
            title: 'Nuclear Deterrent Operational',
            message: `${current.nationName} now maintains a Strategic Deterrence umbrella (restraint posture; deters rival invasions).`,
            suggestedDrawer: 'military',
          });
        }
      }

      // Advance active technology research
      if (current.tech.activeTechId) {
        const def = TECH_TREE.find((t) => t.id === current.tech.activeTechId);
        if (def) {
          const rpPerDay = Math.max(8, current.resources.researchPoints.produced);
          current.tech.activeProgress += (rpPerDay / def.researchCost) * 40;
          current.resources.researchPoints.stored += rpPerDay;

          if (current.tech.activeProgress >= 100) {
            current.tech.unlockedIds.push(def.id);
            current.tech.activeProgress = 0;
            const nextTech = TECH_TREE.find((t) => !current.tech.unlockedIds.includes(t.id))?.id ?? null;
            current.tech.activeTechId = nextTech;

            current.events.unshift({
              id: `ev_tech_${current.nextEntityId++}`,
              day: current.day,
              month: current.month,
              year: current.year,
              yearLabel: current.yearLabel,
              title: `Technology Breakthrough: ${def.name}`,
              summary: def.bonusSummary,
              isHistoricalFact: false,
              epistemicTag: 'alternate_history',
            });

            const resMission = current.missions.find((m) => m.id === 'm_research' && !m.completed);
            if (resMission && current.tech.unlockedIds.length >= Number(resMission.targetValue)) {
              resMission.completed = true;
              postTransaction(
                current,
                'investment_income',
                `Mission Grant: ${resMission.title}`,
                resMission.rewardTreasury
              );
            }
          }
        }
      }

      // Step active military frontline & offensive battle plans
      stepTheaterCombat(current);

      // Minister automation gently tunes budgets
      for (const d of current.departments) {
        if (d.autoManage) {
          if (current.treasury < 500 && d.budgetLevel > 85) d.budgetLevel -= 5;
          else if (current.treasury > 2600 && d.budgetLevel < 115) d.budgetLevel += 5;
        }
      }

      // Daily fiscal cycle every 5 in-game days
      if (closingDay % 5 === 0) {
        const playerTerrs = current.territories.filter((t) => t.ownerId === 'player');
        const taxMult = (current.taxRate ?? 22) / 22;
        const taxIncome = Math.round(
          playerTerrs.reduce((sum, t) => sum + t.infrastructureLevel * 18 + 25, 0) * taxMult
        );
        const mobIndBonus = current.mobilizationLaw === 'war_economy' ? 1.18 : 1.0;
        const indIncome = Math.round(playerTerrs.reduce((sum, t) => sum + t.industryLevel * 28, 0) * mobIndBonus);
        const tradeMultiplier = current.policies.find((p) => p.id === 'pol_trade_charter')?.active ? 1.2 : 1.0;
        const tradeIncome = Math.round(
          (current.diplomacy.reduce((sum, d) => sum + (d.sanctioned || d.atWar ? 0 : d.tradeValue), 0) +
            playerTerrs.reduce((sum, t) => sum + t.navalPortLevel * 16, 0)) *
            tradeMultiplier
        );

        postTransaction(current, 'tax_income', `Provincial Taxation Revenue (${current.taxRate ?? 22}%)`, taxIncome);
        postTransaction(current, 'industrial_income', 'Industrial & Resource Output', indIncome);
        if (tradeIncome > 0) {
          postTransaction(current, 'trade_income', 'Maritime Ports & Trade Pacts', tradeIncome);
        }

        const avgDept =
          current.departments.reduce((sum, d) => sum + d.budgetLevel, 0) / Math.max(1, current.departments.length);
        const govExpense = Math.round(playerTerrs.length * 18 * (avgDept / 100));
        const facilityUpkeep = Math.round(
          playerTerrs.reduce(
            (sum, t) => sum + (t.infrastructureLevel + t.industryLevel + t.educationLevel + t.fortificationLevel) * 2.5,
            0
          )
        );
        const mobMilCost = current.mobilizationLaw === 'war_economy' ? 1.25 : current.mobilizationLaw === 'partial_conscription' ? 1.12 : 1.0;
        const milExpense = Math.round(
          (current.military.armyStrength * 2.2 +
            current.military.navyStrength * 3.0 +
            (current.military.airForceStrength ?? 0) * 3.6) *
            mobMilCost
        );
        const policyExpense = Math.round(
          current.policies.filter((p) => p.active).reduce((sum, p) => sum + p.monthlyCost * 0.16, 0)
        );

        postTransaction(current, 'government_salaries', 'Ministries & Civil Administration', -govExpense);
        postTransaction(current, 'maintenance', 'Provincial Facility & Grid Upkeep', -facilityUpkeep);
        postTransaction(current, 'military_expense', 'Armed Forces Logistics & Upkeep', -milExpense);
        if (policyExpense > 0) {
          postTransaction(current, 'policy_cost', 'Active National Edicts', -policyExpense);
        }

        // Step AI nations fairly on the exact same 5-day fiscal cadence
        stepAiNations(current);
      }

      // Weather variation
      const r = nextRng(current);
      if (r < 0.12) current.weather = 'rain';
      else if (r < 0.3) current.weather = 'overcast';
      else current.weather = 'clear';

      current.day += 1;
      if (current.day > 30) {
        current.day = 1;
        settleMonth(current, closingMonth, closingYear);

        current.month += 1;
        if (current.month > 12) {
          current.month = 1;
          current.year += 1;
          if (current.year === 0) current.year = 1;
          current.yearLabel = formatYearLabel(current.year);

          // Automatic Annual State-of-the-Realm Report
          if (current.lastAnnualReportYear !== current.year) {
            current.lastAnnualReportYear = current.year;
            const ownedCount = current.territories.filter((t) => t.ownerId === 'player').length;
            pushAdvisorAlert(current, {
              severity: 'report',
              title: `${current.yearLabel} Annual State Report`,
              message: `Treasury: ${current.treasury.toLocaleString()} ${current.currencyCode} · Happiness: ${Math.round(current.happiness)}% · Stability: ${Math.round(current.stability)}% · Controlled Provinces: ${ownedCount} · Rank: ${current.tier}.`,
              suggestedDrawer: 'economy',
            });
          }
        }

        // Periodic Presidential / Cabinet Briefing Decision if none pending
        if (!current.activeDecision) {
          current.activeDecision = {
            id: `dec_${current.nextEntityId++}`,
            title: `Executive Cabinet Briefing (${current.yearLabel})`,
            prompt: `Ministers request presidential guidance on balancing national sovereignty, international summits, and economic stability.`,
            eraContext: `${current.nationName} · M${current.month} ${current.yearLabel}`,
            options: [
              {
                id: 'opt_realism',
                label: 'Reinforce Border Security & Defense Readiness',
                irTheory: 'Realism',
                summary: 'Mobilizes defensive divisions in the capital to deter foreign aggression.',
                effects: { treasury: -140, army: 2, stability: 2 },
              },
              {
                id: 'opt_liberalism',
                label: 'Host International Trade & Diplomatic Summit',
                irTheory: 'Liberalism',
                summary: 'Boosts bilateral trust and assembly standing through institutional engagement.',
                effects: { treasury: 140, reputation: 6, relationDelta: 8 },
              },
              {
                id: 'opt_constructivism',
                label: 'Fund Cultural & Constitutional Civic Accord',
                irTheory: 'Constructivism',
                summary: 'Raises domestic stability and international soft-power legitimacy.',
                effects: { treasury: -70, stability: 6, reputation: 5 },
              },
            ],
          };
        }
      }

      // Stability mission check
      const stabMission = current.missions.find((m) => m.id === 'm_stability' && !m.completed);
      if (stabMission && current.stability >= Number(stabMission.targetValue) && current.treasury > current.monthOpeningBalance) {
        stabMission.completed = true;
        postTransaction(current, 'investment_income', `Mission Grant: ${stabMission.title}`, stabMission.rewardTreasury);
      }

      if (current.events.length > 60) {
        current.events = current.events.slice(0, 60);
      }
      evaluateProactiveAdvisor(current);
    }

    current = recalculateMetrics(current);
  }

  return current;
}
