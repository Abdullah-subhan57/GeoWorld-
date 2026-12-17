/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Map3D,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  Compass,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Wind,
  CloudSun,
  AlertTriangle,
} from 'lucide-react';
import { HISTORICAL_SCENARIOS } from '../data/historicalScenarios';
import { MODERN_COUNTRIES } from '../data/modernCountries';
import { useGameStore } from '../store/gameStore';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

interface LocationSpot {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  iso3?: string;
  kind: 'modern' | 'historical' | 'searched';
}

const MODERN_SPOTS: LocationSpot[] = MODERN_COUNTRIES.map((c) => ({
  id: `mod_${c.id}`,
  label: c.capital,
  subtitle: `${c.name} · Modern Capital`,
  lat: c.coordinates.lat,
  lng: c.coordinates.lng,
  iso3: c.iso3,
  kind: 'modern',
}));

const HISTORICAL_SPOTS: LocationSpot[] = HISTORICAL_SCENARIOS.map((h) => ({
  id: `hist_${h.id}`,
  label: h.capital,
  subtitle: `${h.empireName} (${h.yearLabel})`,
  lat: h.coordinates.lat,
  lng: h.coordinates.lng,
  kind: 'historical',
}));

function useAutocompleteSuggestions(inputString: string) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib) return;
    if (trimmed === '') {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          setError(err instanceof Error ? err.message : 'Autocomplete request failed');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setError(null);
    setIsLoading(false);
  }, []);

  return { suggestions, isLoading, error, retry, resetSession };
}

interface RouteOverlayProps {
  originLat: number | null;
  originLng: number | null;
  destLat: number | null;
  destLng: number | null;
  onRouteResult: (info: { distanceKm: number; durationMin: number } | null, error: string | null) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  originLat,
  originLng,
  destLat,
  destLng,
  onRouteResult,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polyRef = useRef<google.maps.Polyline | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const onRouteResultRef = useRef(onRouteResult);
  onRouteResultRef.current = onRouteResult;

  useEffect(() => {
    if (!map || !routesLib || originLat === null || originLng === null || destLat === null || destLng === null) {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
      return;
    }

    const requestKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}`;
    if (lastFetchedKeyRef.current === requestKey) return;
    lastFetchedKeyRef.current = requestKey;

    let cancelled = false;
    routesLib.Route.computeRoutes({
      origin: { lat: originLat, lng: originLng },
      destination: { lat: destLat, lng: destLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis'],
    })
      .then((res) => {
        if (cancelled) return;
        if (polyRef.current) {
          polyRef.current.setMap(null);
          polyRef.current = null;
        }
        const route = res.routes?.[0];
        if (!route) {
          onRouteResultRef.current(null, 'No drivable surface route between these coordinates.');
          return;
        }
        const polylines = route.createPolylines({
          polylineOptions: {
            strokeColor: '#f59e0b',
            strokeWeight: 4,
            strokeOpacity: 0.9,
          },
        });
        const firstLine = polylines[0] ?? null;
        if (firstLine) {
          firstLine.setMap(map);
          polyRef.current = firstLine;
        }
        onRouteResultRef.current(
          {
            distanceKm: Math.round(((route.distanceMeters ?? 0) / 1000) * 10) / 10,
            durationMin: Math.round((route.durationMillis ?? 0) / 60000),
          },
          null
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onRouteResultRef.current(
          null,
          err instanceof Error ? err.message : 'Route calculation unavailable between these two points.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
    };
  }, []);

  return null;
};

interface ExplorerInnerProps {
  selectedSpot: LocationSpot;
  onSelectSpot: (spot: LocationSpot) => void;
  viewMode: '2d' | '3d';
  routeTarget: LocationSpot | null;
  onRouteResult: (info: { distanceKm: number; durationMin: number } | null, error: string | null) => void;
}

const ExplorerMapPane: React.FC<ExplorerInnerProps> = ({
  selectedSpot,
  onSelectSpot,
  viewMode,
  routeTarget,
  onRouteResult,
}) => {
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const map = useMap();

  const [searchInput, setSearchInput] = useState('');
  const [infoOpenId, setInfoOpenId] = useState<string | null>(selectedSpot.id);
  const { suggestions, isLoading, error, retry, resetSession } = useAutocompleteSuggestions(searchInput);

  useEffect(() => {
    if (map) {
      map.panTo({ lat: selectedSpot.lat, lng: selectedSpot.lng });
    }
  }, [map, selectedSpot.lat, selectedSpot.lng]);

  const handleSelectPrediction = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      if (place.location) {
        const spot: LocationSpot = {
          id: `place_${place.id ?? Date.now()}`,
          label: place.displayName || suggestion.placePrediction.text.text,
          subtitle: place.formattedAddress || 'Searched Real-World Location',
          lat: place.location.lat(),
          lng: place.location.lng(),
          kind: 'searched',
        };
        onSelectSpot(spot);
        setInfoOpenId(spot.id);
      }
      setSearchInput('');
      resetSession();
    } catch (err) {
      console.error('Place fetchFields error:', err);
    }
  };

  if (loadingStatus === APILoadingStatus.AUTH_FAILURE || loadingStatus === APILoadingStatus.FAILED) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950 p-6 text-center">
        <div className="max-w-md p-6 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-2">
          <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
          <h3 className="text-sm font-semibold text-white">Google Maps Loading Interrupted</h3>
          <p className="text-xs text-slate-300">
            Map tiles or API authentication failed. Your city simulation remains fully playable offline in the main HUD.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {/* Floating Autocomplete Search */}
      <div className="absolute top-3 left-3 z-10 w-80 max-w-[calc(100%-1.5rem)]">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/95 border border-slate-700 shadow-xl">
          <Search className="w-4 h-4 text-amber-400 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search real-world city or landmark..."
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          {isLoading && <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin" />}
        </div>

        {error && (
          <div className="mt-1.5 p-2 rounded-lg bg-rose-950/95 border border-rose-500/50 text-[11px] text-rose-200 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={retry} className="underline font-semibold cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {suggestions.length > 0 && (
          <ul className="mt-1.5 rounded-xl bg-slate-950/95 border border-slate-700 shadow-2xl overflow-hidden divide-y divide-slate-800 max-h-60 overflow-y-auto wc-scroll">
            {suggestions.map((s) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return (
                <li key={pred.placeId || pred.text.text}>
                  <button
                    onClick={() => void handleSelectPrediction(s)}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    {pred.text.text}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {viewMode === '3d' ? (
        <Map3D
          internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
          mode="SATELLITE"
          center={{ lat: selectedSpot.lat, lng: selectedSpot.lng, altitude: 650 }}
          range={3200}
          tilt={62}
          heading={20}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
          defaultCenter={{ lat: selectedSpot.lat, lng: selectedSpot.lng }}
          defaultZoom={7}
          gestureHandling="greedy"
          style={{ width: '100%', height: '100%' }}
        >
          {[...MODERN_SPOTS, ...HISTORICAL_SPOTS, ...(selectedSpot.kind === 'searched' ? [selectedSpot] : [])].map(
            (spot) => {
              const isSelected = spot.id === selectedSpot.id;
              return (
                <AdvancedMarker
                  key={spot.id}
                  position={{ lat: spot.lat, lng: spot.lng }}
                  onClick={() => {
                    onSelectSpot(spot);
                    setInfoOpenId(spot.id);
                  }}
                >
                  <Pin
                    background={isSelected ? '#f59e0b' : spot.kind === 'historical' ? '#a855f7' : '#0ea5e9'}
                    borderColor="#020617"
                    glyphColor="#020617"
                    scale={isSelected ? 1.25 : 0.9}
                  />
                </AdvancedMarker>
              );
            }
          )}

          {infoOpenId === selectedSpot.id && (
            <InfoWindow
              position={{ lat: selectedSpot.lat, lng: selectedSpot.lng }}
              onCloseClick={() => setInfoOpenId(null)}
            >
              <div className="text-slate-900 text-xs p-0.5 max-w-[200px]">
                <div className="font-bold">{selectedSpot.label}</div>
                <div className="text-slate-600">{selectedSpot.subtitle}</div>
                <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                  {selectedSpot.lat.toFixed(4)}, {selectedSpot.lng.toFixed(4)}
                </div>
              </div>
            </InfoWindow>
          )}

          <RouteOverlay
            originLat={selectedSpot.lat}
            originLng={selectedSpot.lng}
            destLat={routeTarget ? routeTarget.lat : null}
            destLng={routeTarget ? routeTarget.lng : null}
            onRouteResult={onRouteResult}
          />
        </GoogleMap>
      )}
    </div>
  );
};

interface EnvResponse {
  source: string;
  checkedAt: string;
  quotaExceeded?: boolean;
  weather?: {
    status: string;
    condition?: string | null;
    temperatureC?: number | null;
    humidityPct?: number | null;
    windKph?: number | null;
    error?: string;
  };
  airQuality?: {
    status: string;
    aqi?: number | null;
    category?: string | null;
    dominantPollutant?: string | null;
    error?: string;
  };
  elevation?: {
    status: string;
    elevationMeters?: number | null;
    resolutionMeters?: number | null;
    error?: string;
  };
}

interface WorldBankResponse {
  status: string;
  iso3: string;
  countryName?: string;
  sourceName: string;
  sourceUrl?: string;
  lastUpdated: string;
  indicators?: {
    population: { value: number | null; date: string | null };
    gdpUsd: { value: number | null; date: string | null };
    gdpPerCapitaUsd: { value: number | null; date: string | null };
  };
  message?: string;
}

interface GroundingResponse {
  status: string;
  source?: string;
  checkedAt?: string;
  text?: string;
  places?: Array<{ name?: string; url: string }>;
  message?: string;
}

export const WorldExplorer: React.FC = () => {
  const campaign = useGameStore((s) => s.campaign);
  const navigate = useGameStore((s) => s.navigate);

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

  const initialSpot = useMemo<LocationSpot>(() => {
    if (campaign) {
      const matchingModern = MODERN_COUNTRIES.find((c) => c.id === campaign.nationId);
      return {
        id: `active_${campaign.nationId}`,
        label: campaign.capitalName,
        subtitle: `${campaign.nationName} · Active Campaign Origin`,
        lat: campaign.coordinates.lat,
        lng: campaign.coordinates.lng,
        iso3: matchingModern?.iso3,
        kind: campaign.worldMode === 'historical' ? 'historical' : 'modern',
      };
    }
    return MODERN_SPOTS[0];
  }, [campaign]);

  const [selectedSpot, setSelectedSpot] = useState<LocationSpot>(initialSpot);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [mapsLoadFailed, setMapsLoadFailed] = useState(false);
  const handleMapsLoadError = useCallback(() => setMapsLoadFailed(true), []);
  const [routeTarget, setRouteTarget] = useState<LocationSpot | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationMin: number } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [envData, setEnvData] = useState<EnvResponse | null>(null);
  const [envLoading, setEnvLoading] = useState(false);

  const [wbData, setWbData] = useState<WorldBankResponse | null>(null);
  const [wbLoading, setWbLoading] = useState(false);

  const [groundingData, setGroundingData] = useState<GroundingResponse | null>(null);
  const [groundingLoading, setGroundingLoading] = useState(false);

  const fetchEnvironment = useCallback(async (lat: number, lng: number) => {
    setEnvLoading(true);
    try {
      const res = await fetch(`/api/maps/environment?lat=${lat}&lng=${lng}`);
      const json = (await res.json()) as EnvResponse;
      setEnvData(json);
      if (json.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    } catch {
      setEnvData(null);
    } finally {
      setEnvLoading(false);
    }
  }, []);

  const fetchWorldBank = useCallback(async (iso3?: string) => {
    if (!iso3) {
      setWbData(null);
      return;
    }
    setWbLoading(true);
    try {
      const res = await fetch(`/api/worldbank/${encodeURIComponent(iso3)}`);
      setWbData((await res.json()) as WorldBankResponse);
    } catch {
      setWbData({
        status: 'unavailable',
        iso3,
        sourceName: 'World Bank Open Data',
        lastUpdated: new Date().toISOString(),
        message: 'Network error contacting /api/worldbank.',
      });
    } finally {
      setWbLoading(false);
    }
  }, []);

  const fetchGrounding = useCallback(async (spot: LocationSpot) => {
    setGroundingLoading(true);
    try {
      const res = await fetch('/api/maps/grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `${spot.label}, ${spot.subtitle}`,
          latitude: spot.lat,
          longitude: spot.lng,
        }),
      });
      setGroundingData((await res.json()) as GroundingResponse);
    } catch {
      setGroundingData({ status: 'unavailable', message: 'Could not load Maps grounding insights.' });
    } finally {
      setGroundingLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEnvironment(selectedSpot.lat, selectedSpot.lng);
    void fetchWorldBank(selectedSpot.iso3);
    setGroundingData(null);
  }, [selectedSpot, fetchEnvironment, fetchWorldBank]);

  const handleRouteResult = useCallback(
    (info: { distanceKm: number; durationMin: number } | null, error: string | null) => {
      setRouteInfo(info);
      setRouteError(error);
    },
    []
  );

  return (
    <div className="w-screen h-screen bg-[#0a1019] text-slate-100 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="px-5 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(campaign ? 'PLAYING' : 'MAIN_MENU')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{campaign ? 'Return to Map' : 'Main Menu'}</span>
          </button>
          <div>
            <h1 className="text-base font-bold text-amber-200 flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-400" />
              Real-World Geographic Explorer
            </h1>
            <p className="text-[11px] text-slate-400">
              Live Google Maps Platform & World Bank Open Data · Strictly separated from 3D simulation geometry
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-xs">
            <button
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                viewMode === '2d' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              2D Interactive Map
            </button>
            <button
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1 rounded-md cursor-pointer ${
                viewMode === '3d' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              3D Satellite View
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Map Canvas */}
        <div className="flex-1 relative min-h-[340px]">
          {!mapsApiKey || mapsLoadFailed ? (
            <div className="w-full h-full flex items-center justify-center bg-slate-950 p-6 text-center">
              <div className="max-w-md p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <MapPin className="w-7 h-7 text-amber-400 mx-auto" />
                <h2 className="text-sm font-semibold text-white">
                  {mapsLoadFailed ? 'Google Maps Unavailable Right Now' : 'Google Maps Key Missing'}
                </h2>
                <p className="text-xs text-slate-400">
                  {mapsLoadFailed
                    ? 'The interactive Google Maps script could not load in this browser/network session. Live World Bank indicators, Environment stats, and Country Explorer data in the right panel continue functioning.'
                    : 'Set VITE_GOOGLE_MAPS_API_KEY in your environment to enable interactive maps. Live World Bank data still functions in the right panel.'}
                </p>
              </div>
            </div>
          ) : (
            <APIProvider
              apiKey={mapsApiKey}
              version="alpha"
              language="en"
              region="US"
              onError={handleMapsLoadError}
            >
              <ExplorerMapPane
                selectedSpot={selectedSpot}
                onSelectSpot={setSelectedSpot}
                viewMode={viewMode}
                routeTarget={routeTarget}
                onRouteResult={handleRouteResult}
              />
            </APIProvider>
          )}
        </div>

        {/* Right Live World Data & Quick-Jump Inspector */}
        <aside className="w-full lg:w-[420px] bg-slate-950 border-t lg:border-t-0 lg:border-l border-slate-800 overflow-y-auto wc-scroll p-4 space-y-4">
          {/* Selected Place Summary */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
              Selected Real-World Location
            </div>
            <div className="text-base font-bold text-white">{selectedSpot.label}</div>
            <div className="text-xs text-slate-300">{selectedSpot.subtitle}</div>
            <div className="text-[11px] text-slate-500 tabular-nums pt-0.5">
              Coordinates: {selectedSpot.lat.toFixed(4)}, {selectedSpot.lng.toFixed(4)}
            </div>
          </div>

          {/* Quick-Jump Capitals */}
          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-400" /> Quick Jump: Modern & Historical Capitals
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto wc-scroll">
              {MODERN_SPOTS.map((spot) => (
                <button
                  key={spot.id}
                  onClick={() => {
                    setRouteTarget(null);
                    setSelectedSpot(spot);
                  }}
                  className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                    selectedSpot.id === spot.id
                      ? 'bg-sky-400 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {spot.label}
                </button>
              ))}
              {HISTORICAL_SPOTS.map((spot) => (
                <button
                  key={spot.id}
                  onClick={() => {
                    setRouteTarget(null);
                    setSelectedSpot(spot);
                  }}
                  className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                    selectedSpot.id === spot.id
                      ? 'bg-purple-400 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-purple-200 hover:bg-slate-700'
                  }`}
                >
                  {spot.label}
                </button>
              ))}
            </div>
          </div>

          {/* Routes API Explorer */}
          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-amber-400" /> Surface Route Explorer (Routes API)
            </div>
            <div className="flex items-center gap-2">
              <select
                value={routeTarget?.id ?? ''}
                onChange={(e) => {
                  const found = [...MODERN_SPOTS, ...HISTORICAL_SPOTS].find((s) => s.id === e.target.value) ?? null;
                  setRouteInfo(null);
                  setRouteError(null);
                  setRouteTarget(found);
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="">Select destination capital to compute route...</option>
                {[...MODERN_SPOTS, ...HISTORICAL_SPOTS]
                  .filter((s) => s.id !== selectedSpot.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.subtitle})
                    </option>
                  ))}
              </select>
            </div>
            {routeInfo && (
              <div className="text-xs text-emerald-300 tabular-nums">
                Driving distance: <strong>{routeInfo.distanceKm.toLocaleString()} km</strong> · Est.{' '}
                <strong>{Math.round(routeInfo.durationMin / 60)} hrs</strong>
              </div>
            )}
            {routeError && <div className="text-[11px] text-amber-300">{routeError}</div>}
          </div>

          {/* Live Google Maps Environment Panel */}
          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <CloudSun className="w-3.5 h-3.5 text-amber-400" /> Live Environment (Weather, AQI, Elevation)
              </div>
              <button
                onClick={() => void fetchEnvironment(selectedSpot.lat, selectedSpot.lng)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                title="Refresh Environment"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${envLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {envData ? (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Weather</div>
                    <div className="font-semibold text-white mt-0.5">
                      {envData.weather?.status === 'live'
                        ? `${envData.weather.temperatureC ?? '—'}°C`
                        : 'Unavailable'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {envData.weather?.condition ?? envData.weather?.error ?? ''}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Wind className="w-3 h-3" /> Air Quality
                    </div>
                    <div className="font-semibold text-white mt-0.5">
                      {envData.airQuality?.status === 'live'
                        ? `UAQI ${envData.airQuality.aqi ?? '—'}`
                        : 'Unavailable'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {envData.airQuality?.category ?? envData.airQuality?.error ?? ''}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Mountain className="w-3 h-3" /> Elevation
                    </div>
                    <div className="font-semibold text-white mt-0.5 tabular-nums">
                      {envData.elevation?.status === 'live'
                        ? `${envData.elevation.elevationMeters ?? '—'} m`
                        : 'Unavailable'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {envData.elevation?.status === 'live' ? 'Above sea level' : envData.elevation?.error ?? ''}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-slate-500">
                  Source: {envData.source} · Checked {new Date(envData.checkedAt).toLocaleTimeString()}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400">Loading environmental telemetry...</div>
            )}
          </div>

          {/* Live World Bank Open Data Panel */}
          {selectedSpot.iso3 && (
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-400" /> World Bank Live Indicators ({selectedSpot.iso3})
                </div>
                <button
                  onClick={() => void fetchWorldBank(selectedSpot.iso3)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  title="Refresh World Bank Data"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${wbLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {wbData?.indicators ? (
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Population ({wbData.indicators.population.date ?? '—'})</span>
                    <span className="font-semibold text-white tabular-nums">
                      {wbData.indicators.population.value
                        ? wbData.indicators.population.value.toLocaleString()
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">GDP USD ({wbData.indicators.gdpUsd.date ?? '—'})</span>
                    <span className="font-semibold text-emerald-300 tabular-nums">
                      {wbData.indicators.gdpUsd.value
                        ? `$${(wbData.indicators.gdpUsd.value / 1e9).toFixed(1)}B`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      GDP / Capita ({wbData.indicators.gdpPerCapitaUsd.date ?? '—'})
                    </span>
                    <span className="font-semibold text-sky-300 tabular-nums">
                      {wbData.indicators.gdpPerCapitaUsd.value
                        ? `$${Math.round(wbData.indicators.gdpPerCapitaUsd.value).toLocaleString()}`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 pt-1 flex items-center justify-between">
                    <span>
                      Status: {wbData.status} · {wbData.sourceName}
                    </span>
                    {wbData.sourceUrl && (
                      <a
                        href={wbData.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-300 hover:underline inline-flex items-center gap-0.5"
                      >
                        Verify <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400">
                  {wbData?.message ?? (wbLoading ? 'Querying World Bank Open Data...' : 'No data available.')}
                </div>
              )}
            </div>
          )}

          {/* Gemini Maps Grounding Landmark Insights */}
          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Grounded Civic & Landmark Brief
              </div>
              <button
                onClick={() => void fetchGrounding(selectedSpot)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                title="Refresh Maps Grounding"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${groundingLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {groundingLoading ? (
              <div className="text-xs text-slate-400">Retrieving grounded place links...</div>
            ) : groundingData?.text ? (
              <div className="space-y-2 text-xs">
                <p className="text-slate-300 leading-relaxed whitespace-pre-line">{groundingData.text}</p>
                {groundingData.places && groundingData.places.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Google Maps Place Citations
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {groundingData.places.map((p) => (
                        <a
                          key={p.url}
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-sky-300 inline-flex items-center gap-1"
                        >
                          <span>{p.name || 'View on Google Maps'}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {groundingData?.message && (
                  <div className="text-amber-300">{groundingData.message}</div>
                )}
                <button
                  onClick={() => void fetchGrounding(selectedSpot)}
                  disabled={groundingLoading}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-medium cursor-pointer disabled:opacity-50"
                >
                  Load Grounded Landmark Brief for {selectedSpot.label}
                </button>
              </div>
            )}
          </div>

          {/* Compliance & Separation Notice */}
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
            Google Maps imagery, routes, and environmental feeds operate strictly within this Real-World Explorer and are never scraped or converted into 3D simulation meshes.
          </div>
        </aside>
      </div>
    </div>
  );
};
