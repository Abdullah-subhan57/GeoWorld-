import countriesAtlas from 'world-atlas/countries-110m.json';
import { feature, mesh } from 'topojson-client';
import type { CampaignState, TerritoryState } from '../sim/types';

export interface AtlasCountryFeature {
  isoNumeric: string;
  name: string;
  rings: Array<Array<[number, number]>>;
  centroid: [number, number];
  territoryId: string;
}

export interface AtlasBorderSegment {
  coords: Array<[number, number]>;
}

const ISO_TO_TERRITORY: Record<string, string> = {
  // British Isles
  '826': 'terr_britain', '372': 'terr_britain', '352': 'terr_britain',
  // Western Europe
  '250': 'terr_france', '056': 'terr_france', '528': 'terr_france', '442': 'terr_france',
  // Iberia
  '724': 'terr_iberia', '620': 'terr_iberia',
  // Central Europe
  '276': 'terr_germany', '040': 'terr_germany', '756': 'terr_germany', '203': 'terr_germany',
  // Italy
  '380': 'terr_italy', '705': 'terr_italy',
  // Nordics & Baltics
  '752': 'terr_nordics', '578': 'terr_nordics', '246': 'terr_nordics', '208': 'terr_nordics',
  '233': 'terr_nordics', '428': 'terr_nordics', '440': 'terr_nordics', '304': 'terr_nordics',
  // Eastern Europe & Danube
  '616': 'terr_eastern_europe', '112': 'terr_eastern_europe',
  '642': 'terr_eastern_europe', '348': 'terr_eastern_europe', '703': 'terr_eastern_europe', '498': 'terr_eastern_europe',
  // Ukraine
  '804': 'terr_ukraine',
  // Russia & Eurasia
  '643': 'terr_russia', '398': 'terr_russia',
  // Balkans & Greece
  '300': 'terr_balkans', '100': 'terr_balkans', '688': 'terr_balkans', '191': 'terr_balkans',
  '070': 'terr_balkans', '008': 'terr_balkans', '807': 'terr_balkans', '499': 'terr_balkans',
  // Anatolia
  '792': 'terr_anatolia', '196': 'terr_anatolia',
  // Maghreb
  '504': 'terr_maghreb', '012': 'terr_maghreb', '788': 'terr_maghreb', '434': 'terr_maghreb', '732': 'terr_maghreb',
  // Egypt & Sudan
  '818': 'terr_egypt', '729': 'terr_egypt',
  // Levant & Mesopotamia
  '760': 'terr_levant', '368': 'terr_levant', '400': 'terr_levant', '422': 'terr_levant',
  '376': 'terr_levant', '275': 'terr_levant',
  // Arabian Peninsula & Gulf
  '682': 'terr_arabia', '887': 'terr_arabia', '512': 'terr_arabia', '784': 'terr_arabia',
  '634': 'terr_arabia', '414': 'terr_arabia',
  // Persia & Central Asia
  '364': 'terr_persia', '004': 'terr_persia', '860': 'terr_persia', '795': 'terr_persia',
  '762': 'terr_persia', '417': 'terr_persia', '031': 'terr_persia', '051': 'terr_persia', '268': 'terr_persia',
  // Indus Basin (Pakistan)
  '586': 'terr_pakistan',
  // Indian Subcontinent
  '356': 'terr_india', '050': 'terr_india', '144': 'terr_india', '524': 'terr_india', '064': 'terr_india',
  // East Asia
  '156': 'terr_east_asia', '496': 'terr_east_asia', '158': 'terr_east_asia',
  // Korea
  '410': 'terr_korea', '408': 'terr_korea',
  // Japan
  '392': 'terr_japan',
  // Southeast Asia (Mainland)
  '764': 'terr_se_asia', '704': 'terr_se_asia', '104': 'terr_se_asia', '458': 'terr_se_asia',
  '608': 'terr_se_asia', '116': 'terr_se_asia', '418': 'terr_se_asia',
  // Maritime Archipelago (Indonesia)
  '360': 'terr_indonesia', '096': 'terr_indonesia', '626': 'terr_indonesia',
  // Oceania
  '036': 'terr_australia', '554': 'terr_australia', '598': 'terr_australia', '242': 'terr_australia',
  '090': 'terr_australia', '548': 'terr_australia', '540': 'terr_australia',
  // West & Central Africa
  '566': 'terr_west_africa', '288': 'terr_west_africa', '384': 'terr_west_africa', '686': 'terr_west_africa',
  '466': 'terr_west_africa', '562': 'terr_west_africa', '148': 'terr_west_africa', '120': 'terr_west_africa',
  '180': 'terr_west_africa', '178': 'terr_west_africa', '266': 'terr_west_africa', '024': 'terr_west_africa',
  '478': 'terr_west_africa', '324': 'terr_west_africa', '624': 'terr_west_africa', '694': 'terr_west_africa',
  '430': 'terr_west_africa', '854': 'terr_west_africa', '768': 'terr_west_africa', '204': 'terr_west_africa',
  '140': 'terr_west_africa', '226': 'terr_west_africa', '270': 'terr_west_africa',
  // East Africa
  '404': 'terr_east_africa', '231': 'terr_east_africa', '834': 'terr_east_africa', '800': 'terr_east_africa',
  '646': 'terr_east_africa', '108': 'terr_east_africa', '706': 'terr_east_africa', '232': 'terr_east_africa',
  '262': 'terr_east_africa', '728': 'terr_east_africa', '450': 'terr_east_africa', '894': 'terr_east_africa', '454': 'terr_east_africa',
  // Southern Africa
  '710': 'terr_south_africa', '516': 'terr_south_africa', '072': 'terr_south_africa', '748': 'terr_south_africa',
  '426': 'terr_south_africa', '716': 'terr_south_africa', '508': 'terr_south_africa',
  // North & Central America
  '124': 'terr_canada',
  '840': 'terr_usa_east', '192': 'terr_usa_east',
  '332': 'terr_usa_east', '214': 'terr_usa_east', '388': 'terr_usa_east', '044': 'terr_usa_east', '630': 'terr_usa_east',
  '484': 'terr_mexico', '320': 'terr_mexico', '084': 'terr_mexico', '340': 'terr_mexico',
  '222': 'terr_mexico', '558': 'terr_mexico', '188': 'terr_mexico', '591': 'terr_mexico',
  // South America
  '076': 'terr_brazil', '170': 'terr_brazil', '604': 'terr_brazil',
  '862': 'terr_brazil', '218': 'terr_brazil', '068': 'terr_brazil',
  '328': 'terr_brazil', '740': 'terr_brazil', '780': 'terr_brazil',
  '032': 'terr_argentina', '152': 'terr_argentina', '600': 'terr_argentina', '858': 'terr_argentina', '238': 'terr_argentina',
};

function sanitizeRing(rawRing: number[][]): Array<Array<[number, number]>> {
  if (!Array.isArray(rawRing) || rawRing.length < 3) return [];
  const chunks: Array<Array<[number, number]>> = [[]];
  for (let i = 0; i < rawRing.length; i++) {
    const rawLng = Number(rawRing[i]?.[0]);
    const rawLat = Number(rawRing[i]?.[1]);
    if (!Number.isFinite(rawLng) || !Number.isFinite(rawLat)) continue;
    const lng = Math.max(-180, Math.min(180, rawLng));
    const lat = Math.max(-89.9, Math.min(89.9, rawLat));
    if (i > 0 && chunks[chunks.length - 1].length > 0) {
      const prevLng = chunks[chunks.length - 1][chunks[chunks.length - 1].length - 1][0];
      if (Math.abs(lng - prevLng) > 170) {
        chunks.push([]);
      }
    }
    chunks[chunks.length - 1].push([lng, lat]);
  }
  return chunks
    .map((ring) => {
      if (ring.length < 3) return [];
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        return [...ring, [first[0], first[1]] as [number, number]];
      }
      return ring;
    })
    .filter((c) => c.length >= 4);
}

function splitAntimeridianLine(rawLine: number[][]): Array<Array<[number, number]>> {
  const segments: Array<Array<[number, number]>> = [[]];
  for (let i = 0; i < rawLine.length; i++) {
    const [lng, lat] = rawLine[i];
    if (i > 0 && Math.abs(lng - rawLine[i - 1][0]) > 170) {
      segments.push([]);
    }
    segments[segments.length - 1].push([lng, lat]);
  }
  return segments.filter((s) => s.length >= 2);
}

function computeCentroid(rings: Array<Array<[number, number]>>): [number, number] {
  let bestRing = rings[0] ?? [];
  for (const r of rings) {
    if (r.length > bestRing.length) bestRing = r;
  }
  if (bestRing.length === 0) return [0, 0];
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of bestRing) {
    sumX += x;
    sumY += y;
  }
  return [sumX / bestRing.length, sumY / bestRing.length];
}

function resolveTerritoryIdByCentroid(isoNumeric: string, name: string, centroid: [number, number]): string {
  if (ISO_TO_TERRITORY[isoNumeric]) return ISO_TO_TERRITORY[isoNumeric];
  if (name === 'N. Cyprus') return 'terr_anatolia';
  if (name === 'Kosovo') return 'terr_balkans';
  if (name === 'Somaliland') return 'terr_east_africa';
  const [lng, lat] = centroid;
  if (lng < -30) return lat > 12 ? (lng < -102 ? 'terr_usa_west' : 'terr_usa_east') : 'terr_brazil';
  if (lng >= -20 && lng <= 40 && lat >= 36) return lng < 18 ? 'terr_france' : 'terr_eastern_europe';
  if (lng > 40 && lng <= 100 && lat >= 25) return 'terr_persia';
  if (lng > 100) return lat < -10 ? 'terr_australia' : 'terr_east_asia';
  return 'terr_east_africa';
}

// Build static parsed Natural Earth vector data once at module load
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const topology = countriesAtlas as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const countryCollection = feature(topology, topology.objects.countries) as any;

export const REAL_WORLD_COUNTRIES: AtlasCountryFeature[] = (countryCollection.features as any[])
  .filter((f) => String(f.id ?? '') !== '010') // Skip Antarctica for cleaner strategic viewport
  .map((f, idx) => {
    const isoNumeric = String(f.id ?? `un_${idx}`);
    const name = String(f.properties?.name ?? `Region ${idx}`);
    const rings: Array<Array<[number, number]>> = [];
    const geom = f.geometry;
    if (geom?.type === 'Polygon') {
      for (const r of geom.coordinates as number[][][]) {
        rings.push(...sanitizeRing(r));
      }
    } else if (geom?.type === 'MultiPolygon') {
      for (const poly of geom.coordinates as number[][][][]) {
        for (const r of poly) {
          rings.push(...sanitizeRing(r));
        }
      }
    }
    const centroid = computeCentroid(rings);
    return {
      isoNumeric,
      name,
      rings,
      centroid,
      territoryId: resolveTerritoryIdByCentroid(isoNumeric, name, centroid),
    };
  })
  .filter((c) => c.rings.length > 0);

// Internal and coastal boundaries via TopoJSON mesh
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const borderMultiLine = mesh(topology, topology.objects.countries, (a: any, b: any) => a !== b) as any;
export const COUNTRY_BORDER_SEGMENTS: AtlasBorderSegment[] = ((borderMultiLine?.coordinates ?? []) as number[][][])
  .flatMap((line) => splitAntimeridianLine(line))
  .map((coords) => ({ coords }));

const MODERN_PALETTE = [
  '#38bdf8', '#34d399', '#818cf8', '#2dd4bf', '#a78bfa', '#60a5fa',
  '#4ade80', '#f472b6', '#22d3ee', '#fb923c', '#a3e635', '#94a3b8',
];

export interface CountryVisualOwnership {
  sovereignName: string;
  fillColor: string;
  strokeColor: string;
  isPlayer: boolean;
  isDisputed: boolean;
  note?: string;
}

/**
 * Resolves exact historically authentic sovereign borders for any Natural Earth country
 * across every campaign timeline, PLUS live dynamic war conquests from TerritoryState.
 */
export function resolveCountryOwnership(
  country: AtlasCountryFeature,
  campaign: CampaignState,
  territoryById: Map<string, TerritoryState>
): CountryVisualOwnership {
  const terr = territoryById.get(country.territoryId);
  const iso = country.isoNumeric;

  // Any player-captured or treaty-annexed territory MUST permanently render in unified player amber!
  if (terr && (terr.occupiedBy === 'player' || (terr.ownerId === 'player' && terr.capturedByPlayer))) {
    const isOccupied = terr.occupiedBy === 'player';
    return {
      sovereignName: isOccupied
        ? `${campaign.nationName} (Captured · ${country.name})`
        : `${campaign.nationName} (Annexed · ${country.name})`,
      fillColor: '#f59e0b',
      strokeColor: '#fde047',
      isPlayer: true,
      isDisputed: isOccupied,
      note: isOccupied ? 'Captured during active war campaign' : 'Annexed into sovereign territory by treaty',
    };
  }

  // Dynamic wartime occupation/conquest by AI powers overrides de jure borders immediately
  if (terr && (terr.occupiedBy || terr.ownerId !== terr.deJureOwnerId)) {
    const isPlayer = terr.ownerId === 'player';
    return {
      sovereignName: `${terr.ownerName} (Captured)`,
      fillColor: isPlayer ? '#f59e0b' : terr.ownerColor,
      strokeColor: isPlayer ? '#fde047' : '#fda4af',
      isPlayer,
      isDisputed: true,
      note: 'Captured during active war campaign',
    };
  }

  // Allied enemy coalition co-belligerent highlighting during active wars
  const activeCoalitionWar =
    terr &&
    (campaign.wars ?? []).find(
      (w) => w.active && (w.enemyId === terr.ownerId || w.alliedEnemyIds?.includes(terr.ownerId))
    );
  if (terr && activeCoalitionWar && terr.ownerId !== 'player') {
    return {
      sovereignName: `${terr.ownerName} (Coalition Hostile)`,
      fillColor: '#dc2626',
      strokeColor: '#fca5a5',
      isPlayer: false,
      isDisputed: true,
      note: `Allied belligerent in war (${activeCoalitionWar.casusBelli})`,
    };
  }

  // MODERN WORLD (2026 CE)
  if (campaign.worldMode === 'modern') {
    const modernIsoMap: Record<string, string> = {
      tur: '792', pak: '586', ind: '356', usa: '840', gbr: '826', fra: '250', deu: '276',
      jpn: '392', kor: '410', egy: '818', bra: '076', ken: '404', chn: '156', rus: '643',
      can: '124', ita: '380', esp: '724', pol: '616', ukr: '804', irn: '364', sau: '682',
      idn: '360', aus: '036', nga: '566', zaf: '710', arg: '032', mex: '484', vnm: '704',
    };
    const playerNationIso = modernIsoMap[campaign.nationId] ?? '';

    const isExactHome = iso === playerNationIso;
    const hash = iso.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const baseColor = isExactHome
      ? '#f59e0b'
      : MODERN_PALETTE[hash % MODERN_PALETTE.length];

    return {
      sovereignName: isExactHome ? campaign.nationName : country.name,
      fillColor: baseColor,
      strokeColor: isExactHome ? '#fde047' : '#cbd5e1',
      isPlayer: isExactHome,
      isDisputed: false,
    };
  }

  // HISTORICAL SCENARIOS (100% Historically Authentic Era Partitions)
  const scen = campaign.nationId;
  const yr = campaign.year;

  // 1453–1455 CE — OTTOMAN EMPIRE (MEHMED II): Anatolia + Rumelia core ONLY; NO Cyprus (until 1571), NO Mamluk Syria/Egypt!
  if (scen === 'hist_ottoman_1455' || (yr >= 1450 && yr <= 1515)) {
    const ottoman1455Core = new Set(['792', '300', '100', '807']);
    const cyprus1455 = new Set(['196']);
    const serbianDespotate1455 = new Set(['688']);
    const albaniaLezhe1455 = new Set(['008']);
    const mamluk1455 = new Set(['818', '760', '422', '376', '275', '400']);
    const aqqoyunluPersia = new Set(['368', '364', '031', '051', '795', '860']);
    const hungary = new Set(['348', '703', '191']);
    const polandLithuania = new Set(['616', '440', '112', '804']);
    const muscovy = new Set(['643']);
    const veniceItaly = new Set(['380', '070', '499']);
    const france = new Set(['250']);
    const england = new Set(['826']);
    const iberia = new Set(['724', '620']);
    const hre = new Set(['276', '040', '203', '756', '528', '056', '442']);
    const ming = new Set(['156']);
    const delhiSouthAsia = new Set(['356', '586', '050']);

    if (ottoman1455Core.has(iso) || country.name === 'Kosovo') {
      const isPlayer = scen === 'hist_ottoman_1455';
      return {
        sovereignName: 'Ottoman Empire (1453–1455 CE)',
        fillColor: isPlayer ? '#f59e0b' : '#dc2626',
        strokeColor: isPlayer ? '#fde047' : '#fca5a5',
        isPlayer,
        isDisputed: false,
        note: '1453–1455 CE extent: Anatolia & Rumelia under Sultan Mehmed II',
      };
    }
    if (cyprus1455.has(iso) || country.name === 'N. Cyprus') {
      return {
        sovereignName: 'Kingdom of Cyprus (Lusignan / Venetian Sphere)',
        fillColor: '#0ea5e9',
        strokeColor: '#7dd3fc',
        isPlayer: false,
        isDisputed: false,
        note: 'Independent Crusader Kingdom of Cyprus until Venetian rule (1489) & Ottoman conquest (1571 CE)',
      };
    }
    if (serbianDespotate1455.has(iso)) {
      return {
        sovereignName: 'Serbian Despotate (Frontier Tributary)',
        fillColor: '#fb923c',
        strokeColor: '#fed7aa',
        isPlayer: false,
        isDisputed: true,
        note: 'Autonomous Serbian Despotate under Đurađ Branković until 1459 CE',
      };
    }
    if (albaniaLezhe1455.has(iso)) {
      return {
        sovereignName: 'League of Lezhë (Skanderbeg)',
        fillColor: '#f43f5e',
        strokeColor: '#fda4af',
        isPlayer: false,
        isDisputed: true,
        note: 'Albanian resistance confederation led by Gjergj Kastrioti Skanderbeg',
      };
    }
    if (mamluk1455.has(iso)) {
      return {
        sovereignName: 'Mamluk Sultanate (Cairo & Damascus)',
        fillColor: '#10b981',
        strokeColor: '#6ee7b7',
        isPlayer: false,
        isDisputed: false,
        note: 'Independent Mamluk Sultanate until 1517 CE',
      };
    }
    if (aqqoyunluPersia.has(iso)) return { sovereignName: 'Aq Qoyunlu & Timurids', fillColor: '#c084fc', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
    if (hungary.has(iso)) return { sovereignName: 'Kingdom of Hungary', fillColor: '#fb7185', strokeColor: '#fecdd3', isPlayer: false, isDisputed: false };
    if (polandLithuania.has(iso)) return { sovereignName: 'Polish–Lithuanian Union', fillColor: '#a78bfa', strokeColor: '#ddd6fe', isPlayer: false, isDisputed: false };
    if (muscovy.has(iso)) return { sovereignName: 'Grand Duchy of Moscow', fillColor: '#e11d48', strokeColor: '#fda4af', isPlayer: false, isDisputed: false };
    if (veniceItaly.has(iso)) return { sovereignName: 'Venetian & Italian States', fillColor: '#34d399', strokeColor: '#a7f3d0', isPlayer: false, isDisputed: false };
    if (france.has(iso)) return { sovereignName: 'Kingdom of France', fillColor: '#3b82f6', strokeColor: '#93c5fd', isPlayer: false, isDisputed: false };
    if (england.has(iso)) return { sovereignName: 'Kingdom of England', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
    if (iberia.has(iso)) return { sovereignName: 'Castile, Aragon & Portugal', fillColor: '#f97316', strokeColor: '#fed7aa', isPlayer: false, isDisputed: false };
    if (hre.has(iso)) return { sovereignName: 'Holy Roman Empire', fillColor: '#94a3b8', strokeColor: '#cbd5e1', isPlayer: false, isDisputed: false };
    if (ming.has(iso)) return { sovereignName: 'Ming Dynasty', fillColor: '#ef4444', strokeColor: '#fecaca', isPlayer: false, isDisputed: false };
    if (delhiSouthAsia.has(iso)) return { sovereignName: 'Delhi Sultanate & Indian Kingdoms', fillColor: '#fb923c', strokeColor: '#fed7aa', isPlayer: false, isDisputed: false };
    return { sovereignName: `${country.name} (1455 Historical Realm)`, fillColor: '#334155', strokeColor: '#64748b', isPlayer: false, isDisputed: false };
  }

  // 1520 CE — OTTOMAN EMPIRE (SULEIMAN I): Anatolia + Balkans + Levant + Egypt (post-1517)
  if (scen === 'hist_ottoman_empire' || (yr >= 1517 && yr <= 1555)) {
    const ottoman1520 = new Set(['792', '300', '100', '807', '008', '688', '070', '499', '760', '422', '376', '275', '400', '818', '196']);
    const safavid = new Set(['364', '368', '031', '051']);
    const mughalEarly = new Set(['004', '586']);
    if (ottoman1520.has(iso) || country.name === 'N. Cyprus' || country.name === 'Kosovo') {
      const isPlayer = scen === 'hist_ottoman_empire';
      return {
        sovereignName: 'Ottoman Empire (1520 CE)',
        fillColor: isPlayer ? '#f59e0b' : '#dc2626',
        strokeColor: isPlayer ? '#fde047' : '#fca5a5',
        isPlayer,
        isDisputed: false,
      };
    }
    if (safavid.has(iso)) return { sovereignName: 'Safavid Persia', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
    if (mughalEarly.has(iso)) return { sovereignName: 'Babur / Early Mughal', fillColor: '#22c55e', strokeColor: '#bbf7d0', isPlayer: false, isDisputed: false };
  }

  // 1556 CE — MUGHAL EMPIRE (AKBAR)
  if (scen === 'hist_mughal_empire') {
    const mughal = new Set(['356', '586', '050', '004']);
    const ottoman = new Set(['792', '300', '100', '807', '008', '688', '760', '422', '376', '400', '818', '368', '434']);
    const safavid = new Set(['364', '031', '051']);
    if (mughal.has(iso)) return { sovereignName: 'Mughal Empire (1556 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (ottoman.has(iso)) return { sovereignName: 'Ottoman Empire', fillColor: '#ef4444', strokeColor: '#fecaca', isPlayer: false, isDisputed: false };
    if (safavid.has(iso)) return { sovereignName: 'Safavid Persia', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
  }

  // 1858 CE — BRITISH EMPIRE (VICTORIAN): UK, Ireland, India, Canada, Australia, Cape — NO Egypt in 1858!
  if (scen === 'hist_british_empire') {
    const british1858 = new Set(['826', '372', '124', '356', '586', '050', '144', '104', '036', '554', '710', '458']);
    const ottoman1858 = new Set(['792', '818', '760', '422', '376', '400', '368', '434', '788', '100', '807', '008']);
    const france1858 = new Set(['250', '012', '686']);
    const russia1858 = new Set(['643', '804', '112', '398', '246', '616', '440', '428', '233', '268', '051', '031']);
    if (british1858.has(iso)) return { sovereignName: 'British Empire (1858 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (ottoman1858.has(iso)) return { sovereignName: 'Ottoman Empire & Egypt Khedivate', fillColor: '#e11d48', strokeColor: '#fda4af', isPlayer: false, isDisputed: false };
    if (france1858.has(iso)) return { sovereignName: 'Second French Empire', fillColor: '#3b82f6', strokeColor: '#93c5fd', isPlayer: false, isDisputed: false };
    if (russia1858.has(iso)) return { sovereignName: 'Russian Empire', fillColor: '#10b981', strokeColor: '#6ee7b7', isPlayer: false, isDisputed: false };
  }

  // 1914 CE — WWI FRANCE (TRIPLE ENTENTE)
  if (scen === 'hist_ww1_france') {
    const franceEntente = new Set(['250', '012', '504', '788', '686', '466', '562', '148', '704', '116', '418', '450']);
    const british1914 = new Set(['826', '372', '124', '036', '554', '356', '586', '050', '818', '729', '710', '404', '566', '104']);
    const centralPowers = new Set(['276', '040', '348', '203', '703', '191', '070', '792', '760', '368', '400', '422']);
    const russia1914 = new Set(['643', '804', '112', '616', '246', '398', '860']);
    if (franceEntente.has(iso)) return { sovereignName: 'French Third Republic & Colonies', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (british1914.has(iso)) return { sovereignName: 'British Empire (Entente)', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
    if (centralPowers.has(iso)) return { sovereignName: 'Central Powers (1914)', fillColor: '#ef4444', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
    if (russia1914.has(iso)) return { sovereignName: 'Russian Empire (Entente)', fillColor: '#22c55e', strokeColor: '#bbf7d0', isPlayer: false, isDisputed: false };
  }

  // 1940–1941 CE — WWII BRITAIN / USA
  if (scen === 'hist_ww2_britain' || scen === 'hist_ww2_usa') {
    const britain1940 = new Set(['826', '124', '036', '554', '356', '586', '050', '818', '729', '710', '404', '566', '104', '458']);
    const usa1941 = new Set(['840', '630', '608']);
    const axisEurope = new Set(['276', '380', '250', '616', '040', '203', '703', '528', '056', '208', '578', '642', '348', '100', '434']);
    const ussr = new Set(['643', '804', '112', '398', '860', '795', '762', '417', '268', '051', '031', '233', '428', '440']);
    const japanAxis = new Set(['392', '408', '410', '158']);

    if (scen === 'hist_ww2_britain' && britain1940.has(iso)) {
      return { sovereignName: 'United Kingdom & Commonwealth', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    }
    if (scen === 'hist_ww2_usa' && usa1941.has(iso)) {
      return { sovereignName: 'United States of America', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    }
    if (britain1940.has(iso)) return { sovereignName: 'British Commonwealth (Allies)', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
    if (usa1941.has(iso)) return { sovereignName: 'United States', fillColor: '#6366f1', strokeColor: '#c7d2fe', isPlayer: false, isDisputed: false };
    if (axisEurope.has(iso)) return { sovereignName: 'Axis / Occupied Europe', fillColor: '#dc2626', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
    if (japanAxis.has(iso)) return { sovereignName: 'Empire of Japan', fillColor: '#f43f5e', strokeColor: '#fda4af', isPlayer: false, isDisputed: false };
    if (ussr.has(iso)) return { sovereignName: 'Soviet Union (USSR)', fillColor: '#b91c1c', strokeColor: '#fecaca', isPlayer: false, isDisputed: false };
  }

  // 1947 CE — DOMINION OF PAKISTAN
  if (scen === 'hist_decolonization_pakistan') {
    if (iso === '586' || iso === '050') {
      return {
        sovereignName: 'Dominion of Pakistan (West & East Bengal, 1947)',
        fillColor: '#f59e0b',
        strokeColor: '#fde047',
        isPlayer: true,
        isDisputed: true,
        note: '1947 Partition borders; Jammu & Kashmir frontier disputed',
      };
    }
    if (iso === '356') {
      return { sovereignName: 'Dominion of India (1947)', fillColor: '#fb923c', strokeColor: '#fed7aa', isPlayer: false, isDisputed: true };
    }
  }

  // 1914 CE — RUSSIAN EMPIRE (TRIPLE ENTENTE)
  if (scen === 'hist_russian_empire_1914') {
    const russia1914 = new Set(['643', '804', '112', '616', '246', '398', '860', '233', '428', '440', '268', '051', '031']);
    const centralPowers = new Set(['276', '040', '348', '203', '703', '191', '070', '792', '760', '368', '400', '422']);
    const franceEntente = new Set(['250', '012', '504', '788', '704']);
    const british1914 = new Set(['826', '372', '124', '036', '554', '356', '586', '050', '818', '710']);
    if (russia1914.has(iso)) return { sovereignName: 'Russian Empire (1914)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (centralPowers.has(iso)) return { sovereignName: 'Central Powers (1914)', fillColor: '#ef4444', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
    if (franceEntente.has(iso)) return { sovereignName: 'French Third Republic (Entente)', fillColor: '#3b82f6', strokeColor: '#93c5fd', isPlayer: false, isDisputed: false };
    if (british1914.has(iso)) return { sovereignName: 'British Empire (Entente)', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
  }

  // 1956 CE — REPUBLIC OF INDIA (NON-ALIGNED)
  if (scen === 'hist_india_1956') {
    if (iso === '356') return { sovereignName: 'Republic of India (1956)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '586' || iso === '050') return { sovereignName: 'Islamic Republic of Pakistan (1956)', fillColor: '#22c55e', strokeColor: '#86efac', isPlayer: false, isDisputed: true };
    if (iso === '156') return { sovereignName: 'People’s Republic of China', fillColor: '#ef4444', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
  }

  // 1962 CE — COLD WAR (USA OR USSR)
  if (scen === 'hist_cold_war_1962' || scen === 'hist_cold_war_ussr_1962') {
    const usa = new Set(['840', '630']);
    const nato = new Set(['124', '826', '250', '276', '380', '792', '300', '578', '528', '056', '620', '208', '352']);
    const warsaw = new Set(['643', '804', '112', '616', '203', '703', '348', '642', '100', '398', '860', '795', '233', '428', '440', '268', '031', '051']);
    const isUssrPlayer = scen === 'hist_cold_war_ussr_1962';
    if (usa.has(iso)) return { sovereignName: 'United States (1962)', fillColor: isUssrPlayer ? '#38bdf8' : '#f59e0b', strokeColor: isUssrPlayer ? '#bae6fd' : '#fde047', isPlayer: !isUssrPlayer, isDisputed: false };
    if (nato.has(iso)) return { sovereignName: 'NATO Allies', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
    if (warsaw.has(iso)) return { sovereignName: 'Soviet Union & Warsaw Pact', fillColor: isUssrPlayer ? '#f59e0b' : '#e11d48', strokeColor: isUssrPlayer ? '#fde047' : '#fda4af', isPlayer: isUssrPlayer, isDisputed: false };
  }

  // ANCIENT / CLASSICAL / MEDIEVAL SPECIFIC OVERRIDES
  if (scen === 'hist_new_kingdom_egypt') {
    if (iso === '818' || iso === '729') return { sovereignName: 'New Kingdom Egypt (1279 BCE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '792' || iso === '760') return { sovereignName: 'Hittite Empire (Hatti)', fillColor: '#e11d48', strokeColor: '#fda4af', isPlayer: false, isDisputed: false };
    if (iso === '368') return { sovereignName: 'Middle Assyrian Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_achaemenid_persia') {
    const persia = new Set(['364', '368', '760', '422', '376', '275', '400', '792', '818', '586', '004', '031', '051', '795']);
    if (persia.has(iso)) return { sovereignName: 'Achaemenid Empire (522 BCE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '300') return { sovereignName: 'Greek City-States', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_classical_athens') {
    if (iso === '300') return { sovereignName: 'Classical Athens / Aegean Poleis (450 BCE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    const achaemenid450 = new Set(['792', '364', '368', '760', '818', '422', '376', '400']);
    if (achaemenid450.has(iso)) return { sovereignName: 'Achaemenid Persian Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_maurya_empire') {
    const maurya = new Set(['356', '586', '050', '524', '004']);
    if (maurya.has(iso)) return { sovereignName: 'Maurya Empire (268 BCE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    const seleucid = new Set(['364', '368', '760', '792', '795']);
    if (seleucid.has(iso)) return { sovereignName: 'Seleucid Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_han_dynasty') {
    if (iso === '156') return { sovereignName: 'Western Han Dynasty (140 BCE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '496') return { sovereignName: 'Xiongnu Confederacy', fillColor: '#ef4444', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
    if (iso === '364' || iso === '368') return { sovereignName: 'Parthian Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_roman_empire') {
    const rome117 = new Set(['380', '250', '724', '620', '826', '056', '756', '040', '191', '070', '688', '807', '008', '300', '100', '642', '792', '760', '422', '376', '275', '400', '818', '434', '788', '012', '504', '196']);
    if (rome117.has(iso)) return { sovereignName: 'Roman Empire (117 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '364' || iso === '368') return { sovereignName: 'Parthian Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
    if (iso === '156') return { sovereignName: 'Eastern Han Dynasty', fillColor: '#ef4444', strokeColor: '#fecaca', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_abbasid_caliphate') {
    const abbasid786 = new Set(['368', '760', '422', '376', '275', '400', '682', '818', '434', '788', '012', '364', '004', '795', '860']);
    if (abbasid786.has(iso)) return { sovereignName: 'Abbasid Caliphate (786 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '792' || iso === '300') return { sovereignName: 'Byzantine Empire', fillColor: '#a855f7', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
    if (iso === '250' || iso === '276' || iso === '380') return { sovereignName: 'Carolingian Empire', fillColor: '#3b82f6', strokeColor: '#93c5fd', isPlayer: false, isDisputed: false };
    if (iso === '724' || iso === '620') return { sovereignName: 'Emirate of Córdoba', fillColor: '#10b981', strokeColor: '#6ee7b7', isPlayer: false, isDisputed: false };
    if (iso === '156') return { sovereignName: 'Tang Dynasty', fillColor: '#ef4444', strokeColor: '#fecaca', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_mongol_empire') {
    const mongol = new Set(['156', '496', '408', '410', '398', '643']);
    if (mongol.has(iso)) return { sovereignName: 'Great Khanate / Mongol Empire (1260 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '364' || iso === '368') return { sovereignName: 'Ilkhanate', fillColor: '#c084fc', strokeColor: '#e9d5ff', isPlayer: false, isDisputed: false };
    if (iso === '818' || iso === '760') return { sovereignName: 'Mamluk Sultanate', fillColor: '#10b981', strokeColor: '#6ee7b7', isPlayer: false, isDisputed: false };
  }
  if (scen === 'hist_tokugawa_japan') {
    if (iso === '392') return { sovereignName: 'Tokugawa Shogunate (1603 CE)', fillColor: '#f59e0b', strokeColor: '#fde047', isPlayer: true, isDisputed: false };
    if (iso === '156') return { sovereignName: 'Ming Dynasty', fillColor: '#ef4444', strokeColor: '#fca5a5', isPlayer: false, isDisputed: false };
    if (iso === '410' || iso === '408') return { sovereignName: 'Joseon Korea', fillColor: '#38bdf8', strokeColor: '#bae6fd', isPlayer: false, isDisputed: false };
  }

  // Fallback to mapped territory state if any
  if (terr) {
    return {
      sovereignName: terr.ownerName,
      fillColor: terr.ownerId === 'player' ? '#f59e0b' : terr.ownerColor,
      strokeColor: terr.ownerId === 'player' ? '#fde047' : '#94a3b8',
      isPlayer: terr.ownerId === 'player',
      isDisputed: Boolean(terr.contestedBy),
    };
  }

  return {
    sovereignName: country.name,
    fillColor: '#475569',
    strokeColor: '#94a3b8',
    isPlayer: false,
    isDisputed: false,
  };
}
