/// <reference types="google.maps" />
import React, { useCallback, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  Map3D,
  Pin,
} from '@vis.gl/react-google-maps';
import { Globe, Layers, MapPin, ShieldAlert } from 'lucide-react';
import type { CampaignState } from '../sim/types';
import { useGameStore } from '../store/gameStore';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

interface CampaignSatelliteViewProps {
  campaign: CampaignState;
}

export const CampaignSatelliteView: React.FC<CampaignSatelliteViewProps> = ({ campaign }) => {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const selectTerritory = useGameStore((s) => s.selectTerritory);
  const setMapViewMode = useGameStore((s) => s.setMapViewMode);
  const [mode3d, setMode3d] = useState(false);
  const [mapsLoadFailed, setMapsLoadFailed] = useState(false);
  const handleMapsLoadError = useCallback(() => setMapsLoadFailed(true), []);

  const selectedTerritory =
    campaign.territories.find((t) => t.id === campaign.selectedTerritoryId) ?? campaign.territories[0];

  if (campaign.worldMode === 'fictional') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#07101d] p-6">
        <div className="max-w-md p-6 rounded-2xl bg-slate-900 border border-slate-700 text-center space-y-3">
          <Globe className="w-8 h-8 text-emerald-400 mx-auto" />
          <h3 className="text-base font-bold text-white">Original Fictional Archipelago</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Aethelgard &amp; Valoria exists strictly outside real-world Earth geography, so Google Maps Satellite imagery is reserved for real-world Historical and Modern campaigns.
          </p>
          <button
            onClick={() => setMapViewMode('globe3d')}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Return to 3D Planetary Globe
          </button>
        </div>
      </div>
    );
  }

  if (!mapsApiKey || mapsLoadFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#07101d] p-6">
        <div className="max-w-md p-6 rounded-2xl bg-slate-900 border border-slate-700 text-center space-y-3">
          <MapPin className="w-8 h-8 text-amber-400 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {mapsLoadFailed ? 'Google Maps Unavailable in This Session' : 'Satellite Recon Key Not Configured'}
          </h3>
          <p className="text-xs text-slate-300">
            {mapsLoadFailed
              ? 'Could not load the external Google Maps script right now. Switch back to 2D Strategic Atlas or 3D Planetary Globe anytime.'
              : 'VITE_GOOGLE_MAPS_API_KEY is missing. Switch back to 3D Globe or 2D Strategic Map anytime.'}
          </p>
          <button
            onClick={() => setMapViewMode('strategic2d')}
            className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Switch to 2D Strategic Map
          </button>
        </div>
      </div>
    );
  }

  const centerLat = selectedTerritory?.lat ?? campaign.coordinates.lat;
  const centerLng = selectedTerritory?.lng ?? campaign.coordinates.lng;

  return (
    <div className="relative w-full h-full">
      {/* Satellite View Controls */}
      <div className="pointer-events-auto absolute top-20 right-4 z-20 flex flex-col items-end gap-2">
        <div className="bg-slate-950/95 border border-slate-700 rounded-xl p-1 flex items-center gap-1 text-xs shadow-xl">
          <button
            onClick={() => setMode3d(false)}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              !mode3d ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 2D Satellite Hybrid
          </button>
          <button
            onClick={() => setMode3d(true)}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer ${
              mode3d ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> 3D Photorealistic Satellite
          </button>
        </div>

        <div className="max-w-xs px-3 py-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-[10px] text-slate-300 flex items-start gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
          <span>
            Real-world Satellite Recon layer via Google Maps Platform. Click territory pins to issue strategic orders; imagery is never scraped into meshes.
          </span>
        </div>
      </div>

      <APIProvider
        apiKey={mapsApiKey}
        version="alpha"
        language="en"
        region="US"
        onError={handleMapsLoadError}
      >
        {mode3d ? (
          <Map3D
            internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
            mode="SATELLITE"
            center={{ lat: centerLat, lng: centerLng, altitude: 1800 }}
            range={18000}
            tilt={55}
            heading={15}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            mapTypeId="hybrid"
            internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
            center={{ lat: centerLat, lng: centerLng }}
            defaultZoom={5}
            gestureHandling="greedy"
            style={{ width: '100%', height: '100%' }}
          >
            {campaign.territories.map((t) => {
              const isSelected = t.id === campaign.selectedTerritoryId;
              const isPlayer = t.ownerId === 'player';
              return (
                <AdvancedMarker
                  key={t.id}
                  position={{ lat: t.lat, lng: t.lng }}
                  onClick={() => selectTerritory(t.id)}
                  title={`${t.capital} — ${t.name} (${t.ownerName})`}
                >
                  <Pin
                    background={isSelected ? '#fde047' : isPlayer ? '#f59e0b' : '#38bdf8'}
                    borderColor="#020617"
                    glyphColor="#020617"
                    scale={isSelected ? 1.25 : isPlayer ? 1.05 : 0.85}
                  />
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
        )}
      </APIProvider>
    </div>
  );
};
