import type { EraId } from '../data/types';

export type TechCategory =
  | 'Mathematics'
  | 'Medicine'
  | 'Astronomy'
  | 'Agriculture'
  | 'Engineering'
  | 'Architecture'
  | 'Transportation'
  | 'Communications'
  | 'Manufacturing'
  | 'Computing'
  | 'Energy';

export interface TechDefinition {
  id: string;
  name: string;
  category: TechCategory;
  minYear: number;
  researchCost: number;
  bonusSummary: string;
  unlocksAviation?: boolean;
  industryBonusPct?: number;
  agricultureBonusPct?: number;
  logisticsBonus?: number;
  stabilityBonus?: number;
}

export const TECH_TREE: TechDefinition[] = [
  {
    id: 'tech_irrigation_surveying',
    name: 'Geodetic Surveying & Canal Hydraulics',
    category: 'Mathematics',
    minYear: -3000,
    researchCost: 30,
    bonusSummary: '+15% agricultural output and improved river valley supply lines.',
    agricultureBonusPct: 15,
    logisticsBonus: 6,
  },
  {
    id: 'tech_astronomy_navigation',
    name: 'Celestial Navigation & Astrolabe',
    category: 'Astronomy',
    minYear: -1500,
    researchCost: 35,
    bonusSummary: '+12% maritime trade income and naval projection range.',
    logisticsBonus: 8,
  },
  {
    id: 'tech_public_medicine',
    name: 'Sanitation & Institutional Hospitals',
    category: 'Medicine',
    minYear: -500,
    researchCost: 40,
    bonusSummary: '+8 national stability and stronger population resilience.',
    stabilityBonus: 8,
  },
  {
    id: 'tech_masonry_roads',
    name: 'Paved Imperial Highways & Masonry',
    category: 'Architecture',
    minYear: -400,
    researchCost: 45,
    bonusSummary: '+10 regional supply efficiency across mountain & highland terrain.',
    logisticsBonus: 10,
  },
  {
    id: 'tech_crop_rotation',
    name: 'Heavy Plough & Crop Rotation',
    category: 'Agriculture',
    minYear: 500,
    researchCost: 50,
    bonusSummary: '+18% food output across plains and river territories.',
    agricultureBonusPct: 18,
  },
  {
    id: 'tech_metallurgy_guilds',
    name: 'Blast Furnaces & Precision Metallurgy',
    category: 'Engineering',
    minYear: 1400,
    researchCost: 60,
    bonusSummary: '+18% industrial output and fortified defense works.',
    industryBonusPct: 18,
  },
  {
    id: 'tech_steam_railways',
    name: 'Steam Locomotives & Trunk Railways',
    category: 'Transportation',
    minYear: 1815,
    researchCost: 75,
    bonusSummary: '+16 overland supply capacity and faster division redeployment.',
    logisticsBonus: 16,
    industryBonusPct: 10,
  },
  {
    id: 'tech_telegraph_radio',
    name: 'Telegraph, Radio & Signal Intelligence',
    category: 'Communications',
    minYear: 1850,
    researchCost: 85,
    bonusSummary: '+10 diplomatic coordination and force readiness.',
    stabilityBonus: 6,
    logisticsBonus: 8,
  },
  {
    id: 'tech_assembly_line',
    name: 'Standardized Mass Manufacturing',
    category: 'Manufacturing',
    minYear: 1900,
    researchCost: 95,
    bonusSummary: '+25% industrial output for modern economies and fleets.',
    industryBonusPct: 25,
  },
  {
    id: 'tech_aviation_radar',
    name: 'Military Aviation & Coastal Radar',
    category: 'Engineering',
    minYear: 1910,
    researchCost: 110,
    bonusSummary: 'Enables modern Air Defence squadrons and airspace security.',
    unlocksAviation: true,
    logisticsBonus: 8,
  },
  {
    id: 'tech_semiconductors',
    name: 'Microprocessors & Global Computing',
    category: 'Computing',
    minYear: 1965,
    researchCost: 130,
    bonusSummary: '+20% industrial & research productivity across all provinces.',
    industryBonusPct: 20,
    stabilityBonus: 5,
  },
  {
    id: 'tech_clean_grid',
    name: 'High-Voltage Clean Energy Grid',
    category: 'Energy',
    minYear: 1980,
    researchCost: 140,
    bonusSummary: '+15% trade competitiveness and sustained public satisfaction.',
    industryBonusPct: 15,
    stabilityBonus: 8,
  },
];

export function getStartingTechsForEra(eraId: EraId, year: number): string[] {
  return TECH_TREE.filter((t) => {
    if (eraId === 'modern') return t.minYear <= 1980;
    return t.minYear < year;
  }).map((t) => t.id);
}

export function isAviationEraSupported(eraId: EraId, year: number, unlockedTechs: string[]): boolean {
  if (eraId === 'modern' || year >= 1910) return true;
  return unlockedTechs.includes('tech_aviation_radar');
}
