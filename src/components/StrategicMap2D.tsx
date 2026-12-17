/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Map as MapIcon,
  MousePointerClick,
  Mountain,
  Plane,
  Satellite,
  Shield,
  Ship,
  SlidersHorizontal,
  Swords,
  Trash2,
} from 'lucide-react';
import {
  COUNTRY_BORDER_SEGMENTS,
  REAL_WORLD_COUNTRIES,
  resolveCountryOwnership,
  type AtlasCountryFeature,
} from '../data/realWorldAtlas';
import {
  GEO_FEATURE_LINES,
  STRATEGIC_CHOKEPOINTS,
  type LngLat,
} from '../data/worldGeo';
import type {
  BattlePlanOrder,
  BattlePlanPosture,
  CampaignState,
  MapLayerId,
  TerritoryState,
} from '../sim/types';
import { useGameStore } from '../store/gameStore';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

export const MAP_LAYER_META: Array<{ id: MapLayerId; label: string; description: string }> = [
  { id: 'political', label: 'Political', description: 'Sovereign territory control & era borders' },
  { id: 'physical', label: 'Physical', description: 'Mountains, rivers, deserts & coastlines' },
  { id: 'population', label: 'Population', description: 'Demographic density heat shading' },
  { id: 'economic', label: 'Economic', description: 'Industrial hubs & strategic resources' },
  { id: 'military', label: 'Military', description: 'Army divisions, naval fleets, air wings & arrows' },
  { id: 'diplomatic', label: 'Diplomatic', description: 'Alliances, trade pacts & hostile fronts' },
  { id: 'infrastructure', label: 'Infrastructure', description: 'Rail corridors, ports & power grid' },
  { id: 'trade', label: 'Trade', description: 'Maritime trade lanes & chokepoints' },
  { id: 'administrative', label: 'Administrative', description: 'Supply scores & regional unrest' },
  { id: 'historical', label: 'Historical', description: 'De jure vs contested / disputed borders' },
];

type BaseMapEngine = 'atlas' | 'gmaps_hybrid' | 'gmaps_terrain' | 'gmaps_roadmap';
type CommandToolMode = 'select' | 'draw_arrow' | 'draw_defense';

interface StrategicMap2DProps {
  campaign: CampaignState;
}

const SVG_W = 1200;
const SVG_H = 600;

function projectLngLat(lng: number, lat: number): [number, number] {
  return [((lng + 180) / 360) * SVG_W, ((90 - lat) / 180) * SVG_H];
}

function unprojectSvgToLngLat(x: number, y: number): [number, number] {
  const lng = Math.max(-180, Math.min(180, (x / SVG_W) * 360 - 180));
  const lat = Math.max(-85, Math.min(85, 90 - (y / SVG_H) * 180));
  return [Number(lng.toFixed(2)), Number(lat.toFixed(2))];
}

function coordsToPath(coords: LngLat[], fictional = false): string {
  return (
    coords
      .map(([a, b], idx) => {
        const [x, y] = fictional ? [a * 1.2, b * 1.2] : projectLngLat(a, b);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

function countryRingsToPath(rings: Array<Array<[number, number]>>): string {
  return rings
    .map(
      (ring) =>
        ring
          .map(([lng, lat], idx) => {
            const [x, y] = projectLngLat(lng, lat);
            return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ') + ' Z'
    )
    .join(' ');
}

function lineCoordsToPath(coords: LngLat[], fictional = false): string {
  return coords
    .map(([a, b], idx) => {
      const [x, y] = fictional ? [a * 1.2, b * 1.2] : projectLngLat(a, b);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function smoothArrowPath(points: Array<[number, number]>, fictional = false): string {
  if (points.length === 0) return '';
  const projected = points.map(([a, b]) => (fictional ? ([a * 1.2, b * 1.2] as [number, number]) : projectLngLat(a, b)));
  if (projected.length === 1) return `M${projected[0][0].toFixed(1)},${projected[0][1].toFixed(1)}`;
  if (projected.length === 2) {
    const [x1, y1] = projected[0];
    const [x2, y2] = projected[1];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - Math.min(28, Math.hypot(x2 - x1, y2 - y1) * 0.22);
    return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  let d = `M${projected[0][0].toFixed(1)},${projected[0][1].toFixed(1)}`;
  for (let i = 1; i < projected.length - 1; i++) {
    const xc = (projected[i][0] + projected[i + 1][0]) / 2;
    const yc = (projected[i][1] + projected[i + 1][1]) / 2;
    d += ` Q${projected[i][0].toFixed(1)},${projected[i][1].toFixed(1)} ${xc.toFixed(1)},${yc.toFixed(1)}`;
  }
  const last = projected[projected.length - 1];
  d += ` L${last[0].toFixed(1)},${last[1].toFixed(1)}`;
  return d;
}

function getTerritoryCenter(t: TerritoryState, fictional: boolean): [number, number] {
  if (fictional && t.fictionalXY) return [t.fictionalXY[0] * 1.2, t.fictionalXY[1] * 1.2];
  return projectLngLat(t.lng, t.lat);
}

function getTerritoryOverlayTint(
  t: TerritoryState,
  activeLayers: MapLayerId[],
  campaign: CampaignState
): string | null {
  if (activeLayers.includes('population')) {
    const ratio = Math.min(1, Math.log10(Math.max(1_000_000, t.population) / 1_000_000) / 3.2);
    return `rgba(56, 189, 248, ${(0.22 + ratio * 0.5).toFixed(2)})`;
  }
  if (activeLayers.includes('economic')) {
    return `rgba(16, 185, 129, ${(0.18 + (t.industryLevel / 10) * 0.52).toFixed(2)})`;
  }
  if (activeLayers.includes('administrative')) {
    return t.supplyScore >= 70 ? 'rgba(34, 197, 94, 0.28)' : 'rgba(244, 63, 94, 0.36)';
  }
  if (activeLayers.includes('diplomatic')) {
    if (t.ownerId === 'player') return 'rgba(245, 158, 11, 0.35)';
    const rel = campaign.diplomacy.find((d) => d.id === t.ownerId || d.name === t.ownerName);
    const inActiveWar = campaign.wars.some(
      (w) => w.active && (w.enemyId === t.ownerId || (w.alliedEnemyIds ?? []).includes(t.ownerId))
    );
    if (rel?.atWar || inActiveWar) return 'rgba(239, 68, 68, 0.58)';
    if (rel?.treaty === 'alliance') return 'rgba(16, 185, 129, 0.38)';
    if (rel?.treaty === 'trade_pact') return 'rgba(56, 189, 248, 0.35)';
    if (rel && rel.relation < 0) return 'rgba(244, 63, 94, 0.32)';
  }
  return null;
}

function buildCurveGeoPoints(waypoints: Array<[number, number]>): Array<{ lat: number; lng: number }> {
  if (waypoints.length === 0) return [];
  if (waypoints.length === 2) {
    const [lng1, lat1] = waypoints[0];
    const [lng2, lat2] = waypoints[1];
    const midLng = (lng1 + lng2) / 2;
    const midLat = (lat1 + lat2) / 2 + Math.min(8, Math.hypot(lng2 - lng1, lat2 - lat1) * 0.16);
    const out: Array<{ lat: number; lng: number }> = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const omt = 1 - t;
      out.push({
        lat: omt * omt * lat1 + 2 * omt * t * midLat + t * t * lat2,
        lng: omt * omt * lng1 + 2 * omt * t * midLng + t * t * lng2,
      });
    }
    return out;
  }
  return waypoints.map(([lng, lat]) => ({ lat, lng }));
}

function findNearestTerritoryByLngLat(
  lng: number,
  lat: number,
  territories: TerritoryState[],
  fictional: boolean
): TerritoryState | null {
  let best: TerritoryState | null = null;
  let bestDist = Infinity;
  for (const t of territories) {
    const [tx, ty] = fictional && t.fictionalXY ? t.fictionalXY : [t.lng, t.lat];
    const d = Math.hypot(tx - lng, ty - lat);
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

/**
 * Native Google Maps Tactical Overlay: renders all 177 Natural Earth GeoJSON borders,
 * sovereign era shading, and 100%-aligned Web Mercator WWII battle plan arrows & defense lines.
 */
const GoogleMapsTacticalOverlay: React.FC<{
  campaign: CampaignState;
  toolMode: CommandToolMode;
  onSelectOrPlanTerritory: (t: TerritoryState, countryMeta?: { name: string; iso: string } | null) => void;
}> = ({ campaign, toolMode, onSelectOrPlanTerritory }) => {
  const map = useMap();
  const dataLayerRef = useRef<google.maps.Data | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const territoryById = useMemo(
    () => new Map(campaign.territories.map((t) => [t.id, t])),
    [campaign.territories]
  );

  // Sync Natural Earth Country Borders GeoJSON Layer
  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Data) return;

    if (!dataLayerRef.current) {
      dataLayerRef.current = new google.maps.Data({ map });
    } else {
      dataLayerRef.current.setMap(map);
      dataLayerRef.current.forEach((feat) => dataLayerRef.current?.remove(feat));
    }

    const layer = dataLayerRef.current;

    const features = REAL_WORLD_COUNTRIES.map((c) => {
      const own = resolveCountryOwnership(c, campaign, territoryById);
      const validRings = c.rings
        .map((ring) => {
          if (ring.length < 3) return null;
          const first = ring[0];
          const last = ring[ring.length - 1];
          const closed =
            first[0] === last[0] && first[1] === last[1]
              ? ring
              : [...ring, [first[0], first[1]] as [number, number]];
          return closed.length >= 4 ? closed : null;
        })
        .filter((r): r is Array<[number, number]> => Boolean(r));

      if (validRings.length === 0) return null;

      return {
        type: 'Feature',
        id: c.isoNumeric,
        properties: {
          countryName: c.name,
          isoNumeric: c.isoNumeric,
          territoryId: c.territoryId,
          sovereignName: own.sovereignName,
          fillColor: own.fillColor,
          strokeColor: own.strokeColor,
          isPlayer: own.isPlayer,
          isSelected: c.territoryId === campaign.selectedTerritoryId,
        },
        geometry: {
          type: 'MultiPolygon',
          coordinates: validRings.map((ring) => [ring.map(([lng, lat]) => [lng, lat])]),
        },
      };
    }).filter((f): f is NonNullable<typeof f> => Boolean(f));

    try {
      layer.addGeoJson({
        type: 'FeatureCollection',
        features,
      });
    } catch {
      for (const feat of features) {
        try {
          layer.addGeoJson(feat);
        } catch {
          // Skip any malformed polygon rather than crashing map render
        }
      }
    }
    layer.setStyle((feature) => {
      const fill = String(feature.getProperty('fillColor') || '#475569');
      const stroke = String(feature.getProperty('strokeColor') || '#94a3b8');
      const isPlayer = Boolean(feature.getProperty('isPlayer'));
      const isSelected = Boolean(feature.getProperty('isSelected'));
      return {
        fillColor: fill,
        fillOpacity: isSelected ? 0.34 : isPlayer ? 0.28 : 0.16,
        strokeColor: isSelected ? '#fde047' : stroke,
        strokeWeight: isSelected ? 2.4 : isPlayer ? 1.8 : 1.0,
        strokeOpacity: 0.85,
        clickable: true,
      };
    });

    const listener = layer.addListener('click', (ev: google.maps.Data.MouseEvent) => {
      const tid = String(ev.feature.getProperty('territoryId') || '');
      const cname = String(ev.feature.getProperty('countryName') || '');
      const ciso = String(ev.feature.getProperty('isoNumeric') || '');
      const terr = territoryById.get(tid);
      if (terr) {
        onSelectOrPlanTerritory(terr, cname ? { name: cname, iso: ciso } : null);
      }
    });

    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [map, campaign, territoryById, onSelectOrPlanTerritory]);

  // Sync Battle Plan Arrows & Defensive Frontlines as native Web Mercator Polylines
  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return;

    for (const plan of campaign.battlePlans) {
      const isPlayer = plan.ownerId === 'player';
      const isDefense = plan.type === 'defensive_frontline';
      const path =
        plan.waypoints.length >= 2
          ? buildCurveGeoPoints(plan.waypoints)
          : (() => {
              const from = territoryById.get(plan.fromTerritoryId);
              const to = territoryById.get(plan.toTerritoryId);
              if (!from || !to) return [];
              return buildCurveGeoPoints([
                [from.lng, from.lat],
                [to.lng, to.lat],
              ]);
            })();

      if (path.length < 2) continue;

      if (isDefense) {
        const line = new google.maps.Polyline({
          map,
          path,
          strokeColor: '#38bdf8',
          strokeOpacity: 0,
          strokeWeight: 3,
          icons: [
            {
              icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.95, scale: 3, strokeColor: '#38bdf8' },
              offset: '0',
              repeat: '12px',
            },
          ],
        });
        polylinesRef.current.push(line);
      } else {
        const color = isPlayer ? '#fb923c' : '#ef4444';
        const line = new google.maps.Polyline({
          map,
          path,
          strokeColor: color,
          strokeOpacity: plan.active ? 0.95 : 0.45,
          strokeWeight: isPlayer ? 4 : 3.5,
          icons: [
            {
              icon: {
                path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 4.5,
                fillColor: color,
                fillOpacity: 1,
                strokeColor: '#020617',
                strokeWeight: 1,
              },
              offset: '100%',
            },
          ],
        });
        polylinesRef.current.push(line);
      }
    }

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, campaign.battlePlans, territoryById]);

  useEffect(() => {
    return () => {
      if (dataLayerRef.current) {
        dataLayerRef.current.setMap(null);
      }
    };
  }, []);

  return (
    <>
      {campaign.territories.map((t) => {
        const isSelected = t.id === campaign.selectedTerritoryId;
        const isPlayer = t.ownerId === 'player';
        return (
          <AdvancedMarker
            key={t.id}
            position={{ lat: t.lat, lng: t.lng }}
            onClick={() => onSelectOrPlanTerritory(t)}
            title={`${t.capital} — ${t.name} (${t.ownerName}) · ${t.armyDivisions}A${toolMode !== 'select' ? ' [Click to Plan]' : ''}`}
          >
            <Pin
              background={isSelected ? '#fde047' : isPlayer ? '#f59e0b' : '#dc2626'}
              borderColor="#020617"
              glyphColor="#020617"
              scale={isSelected ? 1.2 : isPlayer ? 1.0 : 0.8}
            />
          </AdvancedMarker>
        );
      })}
    </>
  );
};

export const StrategicMap2D: React.FC<StrategicMap2DProps> = ({ campaign }) => {
  const selectTerritory = useGameStore((s) => s.selectTerritory);
  const selectedCountryName = useGameStore((s) => s.selectedCountryName);
  const activeMapLayers = useGameStore((s) => s.activeMapLayers);
  const toggleMapLayer = useGameStore((s) => s.toggleMapLayer);
  const dispatchCreateBattlePlan = useGameStore((s) => s.dispatchCreateBattlePlan);
  const dispatchToggleBattlePlan = useGameStore((s) => s.dispatchToggleBattlePlan);
  const dispatchRemoveBattlePlan = useGameStore((s) => s.dispatchRemoveBattlePlan);
  const dispatchClearBattlePlans = useGameStore((s) => s.dispatchClearBattlePlans);
  const dispatchDeclareWar = useGameStore((s) => s.dispatchDeclareWar);

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const isFictional = campaign.worldMode === 'fictional';

  const [mapsLoadFailed, setMapsLoadFailed] = useState(false);
  const [baseMapEngine, setBaseMapEngine] = useState<BaseMapEngine>(() =>
    mapsApiKey && !isFictional ? 'gmaps_hybrid' : 'atlas'
  );
  const handleMapsLoadError = useCallback(() => {
    setMapsLoadFailed(true);
    setBaseMapEngine('atlas');
  }, []);
  const [toolMode, setToolMode] = useState<CommandToolMode>('select');
  const [posture, setPosture] = useState<BattlePlanPosture>('balanced');
  const [attackDivisions, setAttackDivisions] = useState(4);
  const [attackFleets, setAttackFleets] = useState(1);
  const [attackAir, setAttackAir] = useState(0);
  const [pendingOriginId, setPendingOriginId] = useState<string | null>(null);
  const [opsDockOpen, setOpsDockOpen] = useState(false);
  const [hoveredCountry, setHoveredCountry] = useState<{
    country: AtlasCountryFeature;
    sovereignName: string;
    isCaptured?: boolean;
    note?: string;
    x: number;
    y: number;
  } | null>(null);

  // Live freehand vector drawing state on SVG canvas
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draftArrow, setDraftArrow] = useState<{
    fromTerritoryId: string;
    points: Array<[number, number]>;
  } | null>(null);

  const [zoom, setZoom] = useState(1.18);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);

  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const territoryById = useMemo(
    () => new Map(campaign.territories.map((t) => [t.id, t])),
    [campaign.territories]
  );

  const playerHome = territoryById.get(campaign.homeTerritoryId);

  const unstartedWarPlans = useMemo(() => {
    const out: Array<{ plan: BattlePlanOrder; target: TerritoryState }> = [];
    for (const bp of campaign.battlePlans) {
      if (bp.ownerId !== 'player' || bp.type === 'defensive_frontline') continue;
      const target = territoryById.get(bp.toTerritoryId);
      if (target && target.ownerId !== 'player') {
        const atWar = campaign.wars.some((w) => w.active && w.enemyId === target.ownerId);
        if (!atWar) out.push({ plan: bp, target });
      }
    }
    return out;
  }, [campaign.battlePlans, campaign.wars, territoryById]);

  const toSvgCoord = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const sx = ((clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((clientY - rect.top) / rect.height) * SVG_H;
    return [sx, sy];
  };

  const handleTerritoryActionClick = (
    t: TerritoryState,
    countryMeta?: { name: string; iso: string } | null
  ) => {
    if (toolMode === 'select') {
      selectTerritory(t.id, countryMeta);
      return;
    }

    if (toolMode === 'draw_defense') {
      if (t.ownerId === 'player') {
        const center: [number, number] = isFictional && t.fictionalXY ? t.fictionalXY : [t.lng, t.lat];
        dispatchCreateBattlePlan({
          type: 'defensive_frontline',
          fromTerritoryId: t.id,
          toTerritoryId: t.id,
          waypoints: [
            [center[0] - 3.5, center[1] - 2.2],
            [center[0], center[1] - 3.0],
            [center[0] + 3.5, center[1] - 2.2],
          ],
          posture: 'cautious',
        });
      } else {
        selectTerritory(t.id, countryMeta);
      }
      return;
    }

    if (toolMode === 'draw_arrow') {
      if (!pendingOriginId) {
        if (t.ownerId === 'player') {
          setPendingOriginId(t.id);
          selectTerritory(t.id, countryMeta);
        } else {
          selectTerritory(t.id, countryMeta);
        }
      } else {
        const from = territoryById.get(pendingOriginId);
        if (!from) {
          setPendingOriginId(null);
          return;
        }
        if (t.id === from.id) {
          setPendingOriginId(null);
          return;
        }
        if (t.ownerId === 'player') {
          setPendingOriginId(t.id);
          selectTerritory(t.id, countryMeta);
          return;
        }
        const startPt: [number, number] = isFictional && from.fictionalXY ? from.fictionalXY : [from.lng, from.lat];
        const endPt: [number, number] = isFictional && t.fictionalXY ? t.fictionalXY : [t.lng, t.lat];
        const isSeaAttack = !from.adjacentIds.includes(t.id);
        const clampedDivs = Math.max(1, Math.min(from.armyDivisions, attackDivisions));
        const clampedFleets = isSeaAttack
          ? Math.max(0, Math.min(from.navalFleets, attackFleets))
          : 0;
        const clampedAir =
          from.airSquadrons !== null
            ? Math.max(0, Math.min(from.airSquadrons, attackAir))
            : 0;
        dispatchCreateBattlePlan({
          type: isSeaAttack ? 'amphibious_assault' : 'offensive_arrow',
          fromTerritoryId: from.id,
          toTerritoryId: t.id,
          waypoints: [
            startPt,
            [(startPt[0] + endPt[0]) / 2, (startPt[1] + endPt[1]) / 2 + 2.2],
            endPt,
          ],
          posture,
          assignedDivisions: clampedDivs,
          assignedFleets: clampedFleets,
          assignedAir: clampedAir,
        });
        setPendingOriginId(null);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (baseMapEngine !== 'atlas') return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom((z) => Math.max(0.75, Math.min(6.0, Number((z * factor).toFixed(2)))));
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (toolMode === 'select') return;
    const coord = toSvgCoord(e.clientX, e.clientY);
    if (!coord) return;
    const geoPt = isFictional
      ? ([coord[0] / 1.2, coord[1] / 1.2] as [number, number])
      : unprojectSvgToLngLat(coord[0], coord[1]);
    const nearest = findNearestTerritoryByLngLat(geoPt[0], geoPt[1], campaign.territories, isFictional);
    if (!nearest || nearest.ownerId !== 'player') return;

    e.stopPropagation();
    setDraftArrow({
      fromTerritoryId: nearest.id,
      points: [geoPt],
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draftArrow) return;
    const coord = toSvgCoord(e.clientX, e.clientY);
    if (!coord) return;
    const geoPt = isFictional
      ? ([coord[0] / 1.2, coord[1] / 1.2] as [number, number])
      : unprojectSvgToLngLat(coord[0], coord[1]);
    const last = draftArrow.points[draftArrow.points.length - 1];
    if (!last || Math.hypot(last[0] - geoPt[0], last[1] - geoPt[1]) >= 1.5) {
      setDraftArrow((prev) => (prev ? { ...prev, points: [...prev.points, geoPt] } : null));
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draftArrow) return;
    const current = draftArrow;
    setDraftArrow(null);

    // If user just clicked (very short drag), fall back to 2-click origin selection handled onClick
    if (current.points.length < 3) return;

    e.stopPropagation();
    const endPt = current.points[current.points.length - 1];

    if (toolMode === 'draw_defense') {
      dispatchCreateBattlePlan({
        type: 'defensive_frontline',
        fromTerritoryId: current.fromTerritoryId,
        toTerritoryId: current.fromTerritoryId,
        waypoints: current.points,
        posture: 'cautious',
      });
      return;
    }

    if (toolMode === 'draw_arrow') {
      const target = findNearestTerritoryByLngLat(endPt[0], endPt[1], campaign.territories, isFictional);
      const from = territoryById.get(current.fromTerritoryId);
      if (target && from && target.id !== from.id && target.ownerId !== 'player') {
        const isSeaAttack = !from.adjacentIds.includes(target.id);
        dispatchCreateBattlePlan({
          type: isSeaAttack ? 'amphibious_assault' : 'offensive_arrow',
          fromTerritoryId: from.id,
          toTerritoryId: target.id,
          waypoints: current.points,
          posture,
          assignedDivisions: Math.max(1, Math.min(from.armyDivisions, attackDivisions)),
          assignedFleets: isSeaAttack ? Math.max(0, Math.min(from.navalFleets, attackFleets)) : 0,
          assignedAir: from.airSquadrons !== null ? Math.max(0, Math.min(from.airSquadrons, attackAir)) : 0,
        });
        setPendingOriginId(null);
      }
    }
  };

  const activePlayerPlans = campaign.battlePlans.filter((b) => b.ownerId === 'player');
  const activeCenterLat = playerHome?.lat ?? campaign.coordinates.lat;
  const activeCenterLng = playerHome?.lng ?? campaign.coordinates.lng;

  return (
    <div
      className="relative w-full h-full bg-[#061221] overflow-hidden select-none"
      onWheel={handleWheel}
      onPointerDown={(e) => {
        if (baseMapEngine !== 'atlas' || toolMode !== 'select') return;
        if ((e.target as HTMLElement).closest('button, select, [data-territory-node]')) return;
        draggingRef.current = {
          active: true,
          startX: e.clientX,
          startY: e.clientY,
          origX: pan.x,
          origY: pan.y,
        };
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current.active) return;
        setPan({
          x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
          y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
        });
      }}
      onPointerUp={() => {
        draggingRef.current.active = false;
      }}
    >
      {/* ================= GOOGLE MAPS BASE ENGINE (REAL WORLD HYBRID / TERRAIN / ROAD) ================= */}
      {baseMapEngine !== 'atlas' && !isFictional && mapsApiKey && !mapsLoadFailed ? (
        <div className="w-full h-full">
          <APIProvider
            apiKey={mapsApiKey}
            version="weekly"
            language="en"
            region="US"
            onError={handleMapsLoadError}
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              mapTypeId={
                baseMapEngine === 'gmaps_hybrid'
                  ? 'hybrid'
                  : baseMapEngine === 'gmaps_terrain'
                    ? 'terrain'
                    : 'roadmap'
              }
              internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
              defaultCenter={{ lat: activeCenterLat, lng: activeCenterLng }}
              defaultZoom={4}
              gestureHandling="greedy"
              style={{ width: '100%', height: '100%' }}
            >
              <GoogleMapsTacticalOverlay
                campaign={campaign}
                toolMode={toolMode}
                onSelectOrPlanTerritory={handleTerritoryActionClick}
              />
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        /* ================= NATURAL EARTH 177-COUNTRY INTERACTIVE VECTOR ATLAS ================= */
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className={`w-full h-full max-w-[1540px] max-h-[860px] ${
              toolMode === 'draw_arrow'
                ? 'cursor-crosshair'
                : toolMode === 'draw_defense'
                  ? 'cursor-cell'
                  : 'cursor-grab active:cursor-grabbing'
            }`}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
          >
            <defs>
              <radialGradient id="mapOcean2" cx="50%" cy="45%" r="72%">
                <stop offset="0%" stopColor="#123456" />
                <stop offset="55%" stopColor="#0a2038" />
                <stop offset="100%" stopColor="#040d1a" />
              </radialGradient>
              <filter id="landReliefShadow" x="-2%" y="-2%" width="104%" height="104%">
                <feDropShadow dx="0" dy="0.8" stdDeviation="1.1" floodColor="#020617" floodOpacity="0.6" />
              </filter>
              <pattern id="contestedStripe2" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="6" stroke="#f43f5e" strokeWidth="2.2" opacity="0.65" />
              </pattern>
              <marker id="arrowPlayer" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb923c" stroke="#020617" strokeWidth="0.8" />
              </marker>
              <marker id="arrowEnemy" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" stroke="#020617" strokeWidth="0.8" />
              </marker>
            </defs>

            <rect width={SVG_W} height={SVG_H} fill="url(#mapOcean2)" />

            {/* Lat/Lng Cartographic Graticule */}
            {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lng) => {
              const [x] = projectLngLat(lng, 0);
              return <line key={lng} x1={x} y1={0} x2={x} y2={SVG_H} stroke="#163554" strokeWidth="0.45" strokeDasharray="3 3" />;
            })}
            {[-60, -30, 0, 30, 60].map((lat) => {
              const [, y] = projectLngLat(0, lat);
              return <line key={lat} x1={0} y1={y} x2={SVG_W} y2={y} stroke="#163554" strokeWidth="0.45" strokeDasharray="3 3" />;
            })}

            {/* Real-World 177 Natural Earth Sovereign Countries */}
            {!isFictional &&
              REAL_WORLD_COUNTRIES.map((country) => {
                const own = resolveCountryOwnership(country, campaign, territoryById);
                const terr = territoryById.get(country.territoryId);
                const isSelected = country.territoryId === campaign.selectedTerritoryId;
                const overlayTint = terr ? getTerritoryOverlayTint(terr, activeMapLayers, campaign) : null;
                const d = countryRingsToPath(country.rings);

                return (
                  <g
                    key={country.isoNumeric + country.name}
                    data-territory-node="true"
                    className="cursor-pointer"
                    onMouseEnter={(e) =>
                      setHoveredCountry({
                        country,
                        sovereignName: own.sovereignName,
                        isCaptured: Boolean(terr?.capturedByPlayer || terr?.occupiedBy === 'player'),
                        note: own.note,
                        x: e.clientX,
                        y: e.clientY,
                      })
                    }
                    onMouseMove={(e) =>
                      setHoveredCountry((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null))
                    }
                    onMouseLeave={() => setHoveredCountry(null)}
                    onClick={() => {
                      if (terr) {
                        handleTerritoryActionClick(terr, {
                          name: country.name,
                          iso: country.isoNumeric,
                        });
                      }
                    }}
                  >
                    <path
                      d={d}
                      fill={overlayTint ?? own.fillColor}
                      fillOpacity={overlayTint ? 0.8 : own.isPlayer ? 0.56 : 0.38}
                      stroke={isSelected ? '#fde047' : own.strokeColor}
                      strokeWidth={isSelected ? 1.4 : own.isPlayer ? 0.9 : 0.55}
                      strokeOpacity={isSelected ? 1 : 0.85}
                    />
                    {activeMapLayers.includes('historical') && own.isDisputed && (
                      <path d={d} fill="url(#contestedStripe2)" opacity="0.5" />
                    )}
                  </g>
                );
              })}

            {/* Crisp International Border Mesh */}
            {!isFictional &&
              COUNTRY_BORDER_SEGMENTS.map((seg, idx) => (
                <path
                  key={`b_${idx}`}
                  d={lineCoordsToPath(seg.coords)}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="0.45"
                  strokeOpacity="0.48"
                  pointerEvents="none"
                />
              ))}

            {/* Fictional Mode Territory Polygons */}
            {isFictional &&
              campaign.territories.map((t) => {
                const selected = t.id === campaign.selectedTerritoryId;
                const overlayTint = getTerritoryOverlayTint(t, activeMapLayers, campaign);
                return (
                  <path
                    key={t.id}
                    data-territory-node="true"
                    d={coordsToPath(t.polygon, true)}
                    fill={overlayTint ?? (t.ownerId === 'player' ? '#f59e0b' : t.ownerColor)}
                    fillOpacity={0.48}
                    stroke={selected ? '#fde047' : '#cbd5e1'}
                    strokeWidth={selected ? 2.2 : 1.1}
                    className="cursor-pointer"
                    onClick={() => handleTerritoryActionClick(t)}
                  />
                );
              })}

            {/* Physical Geography Layer: Rivers, Mountains, Deserts */}
            {!isFictional &&
              activeMapLayers.includes('physical') &&
              GEO_FEATURE_LINES.filter((f) => f.kind !== 'sea_lane').map((feat) => (
                <path
                  key={feat.id}
                  d={lineCoordsToPath(feat.coords)}
                  fill="none"
                  stroke={
                    feat.kind === 'river'
                      ? '#38bdf8'
                      : feat.kind === 'mountain'
                        ? '#a8a29e'
                        : '#d97706'
                  }
                  strokeWidth={feat.kind === 'desert' ? 14 : feat.kind === 'mountain' ? 4 : 1.8}
                  strokeOpacity={feat.kind === 'desert' ? 0.25 : 0.72}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              ))}

            {/* Maritime Trade Lanes */}
            {!isFictional &&
              activeMapLayers.includes('trade') &&
              GEO_FEATURE_LINES.filter((f) => f.kind === 'sea_lane').map((lane) => (
                <path
                  key={lane.id}
                  d={lineCoordsToPath(lane.coords)}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                  strokeOpacity="0.6"
                  pointerEvents="none"
                />
              ))}

            {/* Infrastructure Layer: Rail/Link Connectors */}
            {activeMapLayers.includes('infrastructure') &&
              campaign.territories.map((t) => {
                const [x1, y1] = getTerritoryCenter(t, isFictional);
                return t.adjacentIds.map((adjId) => {
                  if (t.id > adjId) return null;
                  const adj = territoryById.get(adjId);
                  if (!adj) return null;
                  const [x2, y2] = getTerritoryCenter(adj, isFictional);
                  return (
                    <line
                      key={`${t.id}_${adjId}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#f59e0b"
                      strokeWidth={0.8 + Math.min(t.infrastructureLevel, adj.infrastructureLevel) * 0.25}
                      strokeOpacity="0.48"
                      strokeDasharray="2 2"
                      pointerEvents="none"
                    />
                  );
                });
              })}

            {/* Strategic Chokepoints */}
            {!isFictional &&
              (activeMapLayers.includes('trade') || activeMapLayers.includes('military')) &&
              STRATEGIC_CHOKEPOINTS.map((cp) => {
                const [cx, cy] = projectLngLat(cp.lng, cp.lat);
                return (
                  <polygon
                    key={cp.id}
                    points={`${cx},${cy - 4.5} ${cx + 4.5},${cy} ${cx},${cy + 4.5} ${cx - 4.5},${cy}`}
                    fill="#38bdf8"
                    stroke="#020617"
                    strokeWidth="0.8"
                    pointerEvents="none"
                  />
                );
              })}

            {/* WWII-STYLE MILITARY FRONTLINES & BATTLE PLAN ARROWS */}
            {campaign.battlePlans.map((plan) => {
              const from = territoryById.get(plan.fromTerritoryId);
              const to = territoryById.get(plan.toTerritoryId);
              const pts: Array<[number, number]> =
                plan.waypoints.length >= 2
                  ? plan.waypoints
                  : from && to
                    ? [
                        isFictional && from.fictionalXY ? from.fictionalXY : [from.lng, from.lat],
                        isFictional && to.fictionalXY ? to.fictionalXY : [to.lng, to.lat],
                      ]
                    : [];

              if (pts.length < 2) return null;
              const d = smoothArrowPath(pts, isFictional);
              const isPlayer = plan.ownerId === 'player';

              if (plan.type === 'defensive_frontline') {
                return (
                  <g key={plan.id} pointerEvents="none">
                    <path
                      d={d}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="4.2"
                      strokeDasharray="6 3"
                      strokeLinecap="round"
                      strokeOpacity="0.92"
                    />
                  </g>
                );
              }

              const midPt = pts[Math.floor(pts.length / 2)];
              const [mx, my] = isFictional ? [midPt[0] * 1.2, midPt[1] * 1.2] : projectLngLat(midPt[0], midPt[1]);

              return (
                <g key={plan.id} pointerEvents="none">
                  {/* Outer glow stroke */}
                  <path
                    d={d}
                    fill="none"
                    stroke={isPlayer ? '#7c2d12' : '#7f1d1d'}
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeOpacity="0.55"
                  />
                  {/* Main WWII Spearhead Arrow */}
                  <path
                    d={d}
                    fill="none"
                    stroke={isPlayer ? '#fb923c' : '#ef4444'}
                    strokeWidth="3.4"
                    strokeDasharray={plan.active ? undefined : '5 4'}
                    strokeLinecap="round"
                    markerEnd={isPlayer ? 'url(#arrowPlayer)' : 'url(#arrowEnemy)'}
                  />
                  {/* Live Progress Pill */}
                  <g transform={`translate(${mx - 15}, ${my - 8})`}>
                    <rect
                      width="30"
                      height="12"
                      rx="3"
                      fill="#020617"
                      stroke={isPlayer ? '#fb923c' : '#ef4444'}
                      strokeWidth="0.9"
                    />
                    <text x="15" y="8.5" textAnchor="middle" fill="#f8fafc" fontSize="6.8" fontWeight="700">
                      {Math.round(plan.progress)}%
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Live Freehand Drawing Preview */}
            {draftArrow && draftArrow.points.length >= 2 && (
              <path
                d={smoothArrowPath(draftArrow.points, isFictional)}
                fill="none"
                stroke={toolMode === 'draw_defense' ? '#38bdf8' : '#fde047'}
                strokeWidth="3.5"
                strokeDasharray="4 3"
                strokeLinecap="round"
                markerEnd={toolMode === 'draw_arrow' ? 'url(#arrowPlayer)' : undefined}
                pointerEvents="none"
              />
            )}

            {/* Territory Capital Markers + NATO Military Counters */}
            {campaign.territories.map((t) => {
              const [cx, cy] = getTerritoryCenter(t, isFictional);
              const selected = t.id === campaign.selectedTerritoryId;
              const isOrigin = t.id === pendingOriginId;
              const isPlayer = t.ownerId === 'player';

              return (
                <g
                  key={`marker_${t.id}`}
                  data-territory-node="true"
                  onClick={() => handleTerritoryActionClick(t)}
                  className="cursor-pointer"
                >
                  {(selected || isOrigin) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={10}
                      fill="none"
                      stroke={isOrigin ? '#fb923c' : '#fde047'}
                      strokeWidth="1.4"
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={selected ? 5.2 : isPlayer ? 4.1 : 3.0}
                    fill={isOrigin ? '#fb923c' : selected ? '#fde047' : isPlayer ? '#f59e0b' : t.ownerColor}
                    stroke="#020617"
                    strokeWidth="1.2"
                  />
                  {/* Hide country/capital names by default — show label ONLY for the selected territory */}
                  {selected && (
                    <text
                      x={cx}
                      y={cy - 8}
                      textAnchor="middle"
                      fill="#fef08a"
                      fontSize="8.2"
                      fontWeight="700"
                      style={{ textShadow: '0 1px 3px #020617' }}
                    >
                      {selectedCountryName || t.capital}
                    </text>
                  )}

                  {activeMapLayers.includes('military') && (
                    <g transform={`translate(${cx - 16}, ${cy + 5})`}>
                      <rect
                        width="32"
                        height="11"
                        rx="2.5"
                        fill="#020617"
                        fillOpacity="0.92"
                        stroke={isPlayer ? '#f59e0b' : t.ownerColor}
                        strokeWidth="0.8"
                      />
                      <text x="16" y="8" textAnchor="middle" fill="#f8fafc" fontSize="6.5" fontWeight="700">
                        {t.armyDivisions}A{t.navalFleets > 0 ? `·${t.navalFleets}N` : ''}
                        {(t.frontlineEntrenchment ?? 0) > 0 ? '🛡' : ''}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Hover Country Historical / Sovereign Tooltip */}
      {hoveredCountry && baseMapEngine === 'atlas' && (
        <div
          className="pointer-events-none fixed z-40 px-3 py-2 rounded-xl bg-slate-950/95 border border-slate-700 shadow-2xl text-xs max-w-xs"
          style={{
            left: Math.min(window.innerWidth - 260, hoveredCountry.x + 14),
            top: Math.min(window.innerHeight - 130, hoveredCountry.y + 14),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-white">{hoveredCountry.country.name}</span>
            <span className="text-[10px] font-semibold text-slate-400 tabular-nums">{campaign.yearLabel}</span>
          </div>
          <div className="text-amber-300 font-medium text-[11px]">
            {hoveredCountry.sovereignName}
            {hoveredCountry.isCaptured ? ' · Captured Territory' : ''}
          </div>
          {hoveredCountry.note && <div className="text-[10px] text-slate-300 mt-0.5">{hoveredCountry.note}</div>}
        </div>
      )}

      {/* BOTTOM-LEFT OPERATIONS & BATTLE PLAN TOOLS (Separated cleanly from top speed bar) */}
      <div className="pointer-events-auto absolute bottom-16 left-3 sm:left-4 z-20 flex flex-col-reverse gap-2 max-w-[92vw] sm:max-w-md">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setOpsDockOpen((v) => !v)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950/95 border border-slate-700 text-xs font-semibold text-white flex items-center gap-2 shadow-xl cursor-pointer hover:border-amber-400/60"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span>Operations &amp; Map</span>
            {activePlayerPlans.length > 0 && (
              <span className="text-[11px] font-bold text-orange-300 tabular-nums">({activePlayerPlans.length})</span>
            )}
            {opsDockOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
          </button>

          {toolMode !== 'select' && (
            <button
              onClick={() => {
                setToolMode('select');
                setPendingOriginId(null);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold shadow-xl cursor-pointer"
            >
              {toolMode === 'draw_arrow'
                ? pendingOriginId
                  ? `Target from ${territoryById.get(pendingOriginId)?.capital} · Done`
                  : 'Drawing Arrow · Done'
                : 'Defense Tool · Done'}
            </button>
          )}
        </div>

        {opsDockOpen && (
          <div className="space-y-2 max-h-[62vh] overflow-y-auto wc-scroll pr-1">
            {/* Base Layer Switcher: Vector Atlas vs Real Google Maps Hybrid/Terrain */}
            {!isFictional && (
              <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl p-1.5 shadow-xl flex flex-wrap items-center gap-1 text-[11px]">
                <button
                  onClick={() => setBaseMapEngine('atlas')}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                    baseMapEngine === 'atlas' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Atlas Borders (177 States)</span>
                </button>
                {mapsApiKey && !mapsLoadFailed && (
                  <>
                    <button
                      onClick={() => setBaseMapEngine('gmaps_hybrid')}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                        baseMapEngine === 'gmaps_hybrid' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Satellite className="w-3.5 h-3.5" />
                      <span>Google Satellite</span>
                    </button>
                    <button
                      onClick={() => setBaseMapEngine('gmaps_terrain')}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                        baseMapEngine === 'gmaps_terrain' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Mountain className="w-3.5 h-3.5" />
                      <span>Google Terrain</span>
                    </button>
                    <button
                      onClick={() => setBaseMapEngine('gmaps_roadmap')}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                        baseMapEngine === 'gmaps_roadmap' ? 'bg-indigo-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span>Google Road</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* WWII Theater Command & Frontline Drawing Toolbar */}
            <div className="bg-slate-950/95 border border-slate-700/80 rounded-xl p-2.5 shadow-xl space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    setToolMode('select');
                    setPendingOriginId(null);
                  }}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                    toolMode === 'select' ? 'bg-slate-200 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>Select</span>
                </button>
                <button
                  onClick={() => {
                    setToolMode('draw_arrow');
                    setPendingOriginId(null);
                  }}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                    toolMode === 'draw_arrow'
                      ? 'bg-orange-500 text-slate-950'
                      : 'bg-slate-900 text-orange-300 hover:bg-slate-800'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Draw Attack Arrow</span>
                </button>
                <button
                  onClick={() => {
                    setToolMode('draw_defense');
                    setPendingOriginId(null);
                  }}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-semibold cursor-pointer ${
                    toolMode === 'draw_defense'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-900 text-sky-300 hover:bg-slate-800'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Defense Line</span>
                </button>

                {toolMode === 'draw_arrow' && (
                  <select
                    value={posture}
                    onChange={(e) => setPosture(e.target.value as BattlePlanPosture)}
                    className="min-h-[40px] px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-200 font-semibold"
                    title="Offensive Battle Plan Posture"
                  >
                    <option value="blitz">Blitz</option>
                    <option value="balanced">Balanced</option>
                    <option value="cautious">Cautious</option>
                  </select>
                )}

                {activePlayerPlans.length > 0 && (
                  <button
                    onClick={dispatchClearBattlePlans}
                    className="ml-auto min-h-[40px] px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 flex items-center gap-1 cursor-pointer"
                    title="Clear your drawn battle plans"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear ({activePlayerPlans.length})</span>
                  </button>
                )}
              </div>

              {/* Multi-Branch Force Allocation for Attack Arrows */}
              {toolMode === 'draw_arrow' && (
                <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                    Joint Force Allocation (Keep Homeland Defense Reserves)
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <label className="space-y-1">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Shield className="w-3 h-3 text-amber-400" /> Army Divs
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={40}
                        value={attackDivisions}
                        onChange={(e) => setAttackDivisions(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Ship className="w-3 h-3 text-sky-400" /> Navy Fleets
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={attackFleets}
                        onChange={(e) => setAttackFleets(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                      />
                    </label>
                    {campaign.military.airForceStrength !== null ? (
                      <label className="space-y-1">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Plane className="w-3 h-3 text-emerald-400" /> Air Wings
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={attackAir}
                          onChange={(e) => setAttackAir(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                        />
                      </label>
                    ) : (
                      <div className="flex items-end pb-1 text-[10px] text-slate-500">Air Era-Locked</div>
                    )}
                  </div>
                  <div className="text-[10px] text-amber-200/90">
                    {pendingOriginId
                      ? `Origin: ${territoryById.get(pendingOriginId)?.capital} (${territoryById.get(pendingOriginId)?.armyDivisions}A · ${territoryById.get(pendingOriginId)?.navalFleets}N). Click enemy target!`
                      : baseMapEngine === 'atlas'
                        ? 'Drag from your province to enemy province, or click origin then target.'
                        : 'Click your province on Google Maps, then click a neighboring enemy target.'}
                  </div>
                </div>
              )}

              {toolMode === 'draw_defense' && (
                <div className="text-[10px] text-sky-200/90 px-1">
                  Drag or click inside any controlled territory to fortify a defensive frontline shield (+16% defense).
                </div>
              )}

              {/* Quick Execute / Declare War Banner for Planned Arrows */}
              {unstartedWarPlans.length > 0 && (
                <div className="p-2 rounded-lg bg-rose-950/70 border border-rose-500/50 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-rose-100">
                    Arrow ready vs <strong>{unstartedWarPlans[0].target.ownerName}</strong>
                  </span>
                  <button
                    onClick={() =>
                      dispatchDeclareWar(
                        unstartedWarPlans[0].target.ownerId,
                        `Operation ${unstartedWarPlans[0].target.capital}`
                      )
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-[10px] cursor-pointer shrink-0"
                  >
                    Declare War &amp; Launch
                  </button>
                </div>
              )}

              {/* Active Battle Plans Mini Stack */}
              {campaign.battlePlans.length > 0 && (
                <div className="space-y-1 max-h-24 overflow-y-auto wc-scroll">
                  {campaign.battlePlans.map((bp) => (
                    <div
                      key={bp.id}
                      className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 text-[10px]"
                    >
                      <span className={bp.ownerId === 'player' ? 'text-orange-300 font-semibold truncate' : 'text-rose-300 font-semibold truncate'}>
                        {bp.ownerId === 'player' ? '⚔' : '⚠'} {bp.label} · {bp.assignedDivisions}A
                        {(bp.assignedFleets ?? 0) > 0 ? `/${bp.assignedFleets}N` : ''}
                        {(bp.assignedAir ?? 0) > 0 ? `/${bp.assignedAir}Air` : ''} ({Math.round(bp.progress)}%)
                      </span>
                      {bp.ownerId === 'player' && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => dispatchToggleBattlePlan(bp.id)}
                            className="px-2 py-1 rounded bg-slate-800 text-slate-200 cursor-pointer"
                          >
                            {bp.active ? 'Pause' : 'Resume'}
                          </button>
                          <button
                            onClick={() => dispatchRemoveBattlePlan(bp.id)}
                            className="px-2 py-1 rounded bg-slate-800 text-rose-300 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right-Side 10-Layer Selector Dock (Below Top Speed Bar with clearance) */}
      <div className="pointer-events-auto absolute top-24 right-3 sm:right-4 z-20 flex flex-col items-end gap-2">
        <button
          onClick={() => setLayerPanelOpen((v) => !v)}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950/95 border border-slate-700 text-xs font-semibold text-amber-300 flex items-center gap-1.5 shadow-xl cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Map Layers ({activeMapLayers.length}/10)</span>
        </button>

        {layerPanelOpen && (
          <div className="w-56 max-h-[58vh] overflow-y-auto wc-scroll bg-slate-950/95 border border-slate-700/80 rounded-xl p-2.5 shadow-2xl space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold px-1 pb-1">
              Strategic Map Overlays
            </div>
            {MAP_LAYER_META.map((layer) => {
              const active = activeMapLayers.includes(layer.id);
              return (
                <button
                  key={layer.id}
                  onClick={() => toggleMapLayer(layer.id)}
                  title={layer.description}
                  className={`w-full min-h-[40px] text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200 font-semibold'
                      : 'bg-slate-900/70 border border-transparent text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span>{layer.label}</span>
                  <span className={`w-2 h-2 rounded-full ${active ? 'bg-amber-400' : 'bg-slate-700'}`} />
                </button>
              );
            })}
            <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between px-1 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <Shield className="w-3 h-3 text-amber-400" /> Army
              </span>
              <span className="flex items-center gap-1">
                <Ship className="w-3 h-3 text-sky-400" /> Navy
              </span>
              <span className="flex items-center gap-1">
                <Plane className="w-3 h-3 text-emerald-400" /> Air
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Atlas Zoom Controls */}
      {baseMapEngine === 'atlas' && (
        <div className="pointer-events-auto absolute bottom-4 left-3 sm:left-4 z-20 flex items-center gap-1 bg-slate-950/95 border border-slate-700 rounded-xl p-1 text-xs">
          <button
            onClick={() => setZoom((z) => Math.min(6.0, Number((z + 0.4).toFixed(2))))}
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-800 text-slate-200 font-semibold cursor-pointer"
          >
            +
          </button>
          <span className="px-1.5 text-slate-400 tabular-nums">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.4).toFixed(2))))}
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-800 text-slate-200 font-semibold cursor-pointer"
          >
            −
          </button>
          <button
            onClick={() => {
              setZoom(1.18);
              setPan({ x: 0, y: 0 });
            }}
            className="min-h-[40px] px-2.5 rounded-lg hover:bg-slate-800 text-amber-300 cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );
};
