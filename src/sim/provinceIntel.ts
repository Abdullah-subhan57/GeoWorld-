import { STRATEGIC_CHOKEPOINTS } from '../data/worldGeo';
import type { CampaignState, TerritoryState } from './types';

export interface EducationBreakdown {
  schools: number;
  colleges: number;
  universities: number;
  researchCenters: number;
  literacyPct: number;
  researchPerCycle: number;
}

export interface AgricultureProfile {
  bestCrops: string[];
  regionalYield: number;
  regionalDemand: number;
  netBalance: number;
  importNeeds: string[];
  soilClimateNote: string;
}

export interface IndustryProfile {
  activeSectors: Array<{ name: string; tierLabel: string; outputScore: number }>;
  specialization: string;
  capacityPct: number;
  capturedAssetsNote: string | null;
}

export interface RailAndGridProfile {
  connectedCities: Array<{ territoryId: string; capital: string; territoryName: string; isFriendly: boolean; railLevel: number }>;
  nearbyChokepoints: string[];
  gridCoveragePct: number;
  throughputLabel: string;
}

export function getEducationBreakdown(t: TerritoryState, year: number): EducationBreakdown {
  const lvl = Math.max(1, t.educationLevel);
  const popScale = Math.max(1, Math.round(Math.sqrt(Math.max(1, t.population / 1_000_000))));
  const eraMod = year < 1800 ? 0.5 : year < 1950 ? 0.85 : 1.15;

  const schools = Math.max(4, Math.round((lvl * 18 + popScale * 14) * eraMod));
  const colleges = Math.max(1, Math.round((lvl * 4 + popScale * 2) * eraMod));
  const universities = Math.max(lvl >= 2 ? 1 : 0, Math.floor((lvl * 1.4 + popScale * 0.4) * (year < 1000 ? 0.6 : 1)));
  const researchCenters = Math.max(0, lvl >= 3 ? lvl - 1 + Math.floor(popScale / 4) : lvl >= 2 ? 1 : 0);

  const literacyPct = Math.min(99, Math.round((year < 1800 ? 22 : year < 1950 ? 48 : 66) + lvl * 3.4));
  const researchPerCycle = Math.round(lvl * 5 + researchCenters * 1.5);

  return {
    schools,
    colleges,
    universities,
    researchCenters,
    literacyPct,
    researchPerCycle,
  };
}

export function getAgricultureProfile(t: TerritoryState): AgricultureProfile {
  const cropMap: Record<string, { crops: string[]; note: string; importPool: string[] }> = {
    river_valley: {
      crops: ['Irrigated Wheat', 'Long-Staple Cotton', 'Rice & Barley', 'Date Palms'],
      note: 'Alluvial floodplain ideal for high-density grain irrigation and multi-harvest staples.',
      importPool: ['Cold-Climate Timber', 'Alpine Dairy'],
    },
    plains: {
      crops: ['Winter Wheat', 'Corn & Maize', 'Soybeans', 'Pasture Livestock'],
      note: 'Fertile loam plains suited for mechanized grain farming and dairy.',
      importPool: ['Tropical Spices', 'Citrus & Tea'],
    },
    coastal: {
      crops: ['Maritime Fisheries', 'Olives & Vineyards', 'Citrus Groves', 'Orchard Fruit'],
      note: 'Temperate coastal rainfall supports horticulture and commercial fisheries.',
      importPool: ['Bulk Cereal Grain', 'Sugar Cane'],
    },
    highland: {
      crops: ['Hard Wheat', 'Saffron & Pistachios', 'Orchard Apricots', 'Highland Sheep'],
      note: 'Semi-arid highland terraces favor drought-hardy orchards and pastoral flocks.',
      importPool: ['Wetland Rice', 'Tropical Sugar'],
    },
    mountains: {
      crops: ['Terrace Barley', 'Mountain Olives', 'Goats & Wool', 'Timber Orchards'],
      note: 'Steep alpine valleys limit bulk grain acreage; terraced farming is vital.',
      importPool: ['Bulk Wheat & Rice', 'Vegetable Oils'],
    },
    desert: {
      crops: ['Oasis Dates', 'Sorghum & Millet', 'Camel & Goat Herds', 'Drip-Irrigated Veg'],
      note: 'Arid basin relies on river oases and modern desalination/irrigation.',
      importPool: ['Bulk Wheat', 'Rice', 'Timber & Dairy'],
    },
    jungle: {
      crops: ['Paddy Rice', 'Coffee & Cocoa', 'Natural Rubber', 'Tropical Fruits'],
      note: 'Humid equatorial climate yields high-value cash crops and double-cropped rice.',
      importPool: ['Temperate Wheat', 'Cool-Climate Beef & Dairy'],
    },
  };

  const info = cropMap[t.terrain] ?? cropMap.plains;
  const regionalYield = Math.round(t.agricultureLevel * 28);
  const regionalDemand = Math.round(22 + Math.log10(Math.max(10, t.population)) * 7.5);
  const netBalance = regionalYield - regionalDemand;

  return {
    bestCrops: info.crops,
    regionalYield,
    regionalDemand,
    netBalance,
    importNeeds: netBalance < 0 ? info.importPool : [info.importPool[0]],
    soilClimateNote: info.note,
  };
}

export function getIndustryProfile(t: TerritoryState): IndustryProfile {
  const sectors = t.resources.map((res, idx) => ({
    name: res,
    tierLabel: idx === 0 && t.industryLevel >= 3 ? 'Primary Hub' : t.industryLevel >= 4 ? 'Advanced' : 'Active',
    outputScore: Math.round(t.industryLevel * 14 + (t.resources.length - idx) * 6),
  }));

  const specialization =
    t.strategicRole === 'industrial_heartland'
      ? 'Heavy Manufacturing & Precision Works'
      : t.strategicRole === 'naval_chokepoint'
        ? 'Maritime Shipyards & Customs Logistics'
        : t.strategicRole === 'breadbasket'
          ? 'Agri-Processing & Grain Logistics'
          : t.strategicRole === 'resource_basin'
            ? 'Resource Extraction & Refining'
            : 'Civic Commerce & Craft Guilds';

  const capturedAssetsNote =
    t.capturedByPlayer || t.occupiedBy === 'player'
      ? `Captured industrial plant inherited at L${t.industryLevel} (${t.resources.join(', ')}). Reorganize or upgrade output up to L10.`
      : null;

  return {
    activeSectors: sectors,
    specialization,
    capacityPct: Math.min(100, t.industryLevel * 10),
    capturedAssetsNote,
  };
}

export function getRailAndGridProfile(t: TerritoryState, campaign: CampaignState): RailAndGridProfile {
  const byId = new Map(campaign.territories.map((x) => [x.id, x]));
  const connectedCities = t.adjacentIds
    .map((id) => byId.get(id))
    .filter((x): x is TerritoryState => Boolean(x))
    .map((adj) => ({
      territoryId: adj.id,
      capital: adj.capital,
      territoryName: adj.name,
      isFriendly: adj.ownerId === t.ownerId,
      railLevel: Math.min(t.infrastructureLevel, adj.infrastructureLevel),
    }));

  const nearbyChokepoints = STRATEGIC_CHOKEPOINTS.filter(
    (cp) => Math.hypot(cp.lat - t.lat, cp.lng - t.lng) <= 14
  ).map((cp) => cp.name);

  return {
    connectedCities,
    nearbyChokepoints,
    gridCoveragePct: Math.min(100, Math.round(16 + t.infrastructureLevel * 8.4)),
    throughputLabel:
      t.infrastructureLevel >= 7
        ? 'Maglev & Super-Trunk Grid'
        : t.infrastructureLevel >= 4
          ? 'High-Speed Trunk Network'
          : t.infrastructureLevel >= 3
            ? 'Regional Trunk Corridor'
            : 'Frontier Wagon & Post Roads',
  };
}
