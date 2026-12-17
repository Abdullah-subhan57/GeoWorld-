export type WorldMode = 'modern' | 'historical' | 'fictional';

export type EraId =
  | 'ancient'
  | 'classical'
  | 'medieval'
  | 'early_modern'
  | 'industrial'
  | 'ww1'
  | 'interwar'
  | 'ww2'
  | 'cold_war'
  | 'decolonization'
  | 'modern';

export type HistoryModePreference = 'historical_accuracy' | 'alternate_history';

export type EpistemicTag =
  | 'documented_fact'
  | 'estimated_stat'
  | 'contested_interpretation'
  | 'disputed_claim'
  | 'alternate_history';

export type Difficulty = 'beginner' | 'normal' | 'expert';

export type BiomeType = 'mediterranean' | 'river_desert' | 'temperate_valley' | 'coastal_harbor' | 'highland';

export type GeoTerrain =
  | 'plains'
  | 'mountains'
  | 'desert'
  | 'coastal'
  | 'river_valley'
  | 'highland'
  | 'jungle';

export type ArchitecturalStyle =
  | 'ancient_egyptian'
  | 'ancient_persian'
  | 'classical_greco_roman'
  | 'islamic_golden_age'
  | 'early_modern_imperial'
  | 'victorian_industrial'
  | 'modern_metropolitan'
  | 'fictional_archipelago';

export interface SourceProvenance {
  sourceName: string;
  sourceUrl: string;
  relevantPeriod: string;
  lastVerified: string;
  confidence: 'high' | 'moderate' | 'disputed';
  epistemicTag?: EpistemicTag;
  notes?: string;
}

export interface FlagPattern {
  type:
    | 'horizontal_tri'
    | 'vertical_tri'
    | 'horizontal_bi'
    | 'disc'
    | 'cross'
    | 'canton_stripes'
    | 'crescent_star'
    | 'imperial_emblem'
    | 'diamond_globe'
    | 'bicolor_emblem'
    | 'taegeuk';
  colors: string[];
  emblem?: 'eagle' | 'sun' | 'crescent' | 'lotus' | 'owl' | 'crown' | 'wheel' | 'star' | 'anchor' | 'compass';
  emblemColor?: string;
}

export interface LeaderProfile {
  name: string;
  title: string;
  reignOrTerm: string;
  portraitUrl?: string;
  portraitAttribution?: string;
  portraitLicense?: string;
  biography: string;
  achievements: string[];
  isVerified: boolean;
  uncertaintyNote?: string;
}

export interface HistoricalEventFact {
  id: string;
  yearLabel: string;
  title: string;
  summary: string;
  isHistoricalFact: boolean;
  epistemicTag?: EpistemicTag;
  provenance: SourceProvenance;
}

export interface ModernCountry {
  id: string;
  iso2: string;
  iso3: string;
  name: string;
  capital: string;
  coordinates: { lat: number; lng: number };
  region: string;
  population: number;
  populationReferenceDate: string;
  currency: string;
  currencyCode: string;
  governmentType: string;
  leader: LeaderProfile;
  majorEconomy: string[];
  geographySummary: string;
  overview: string;
  scenarioTitle: string;
  scenarioObjective: string;
  biome: BiomeType;
  flag: FlagPattern;
  neighbors: Array<{ id: string; name: string; relation: number; government: string }>;
  provenance: SourceProvenance;
}

export interface HistoricalScenario {
  id: string;
  eraId: EraId;
  eraLabel: string;
  year: number;
  yearLabel: string;
  empireName: string;
  capital: string;
  coordinates: { lat: number; lng: number };
  territoryDescription: string;
  governmentStructure: string;
  currencyName: string;
  architecturalStyle: ArchitecturalStyle;
  biome: BiomeType;
  banner: FlagPattern;
  bannerHistoricalNote: string;
  leader: LeaderProfile;
  overview: string;
  campaignObjectives: string[];
  historicalEvents: HistoricalEventFact[];
  neighbors: Array<{ id: string; name: string; relation: number; government: string }>;
  dataCompletenessPct: number;
  contestedClaims?: string[];
  provenance: SourceProvenance;
  isCustomClone?: boolean;
  baseScenarioId?: string;
}

export interface FictionalNation {
  id: string;
  name: string;
  capital: string;
  culture: string;
  governmentSystem: string;
  currency: string;
  leader: LeaderProfile;
  biome: BiomeType;
  architecturalStyle: ArchitecturalStyle;
  flag: FlagPattern;
  primaryResources: string[];
  alliances: string[];
  background: string;
  neighbors: Array<{ id: string; name: string; relation: number; government: string }>;
}
