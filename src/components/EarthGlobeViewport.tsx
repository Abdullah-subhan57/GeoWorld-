import React, { useEffect, useRef, useState } from 'react';
import { EarthGlobeScene, type GlobeHoverInfo } from '../engine/EarthGlobeScene';
import type { CampaignState } from '../sim/types';
import { useGameStore } from '../store/gameStore';

interface EarthGlobeViewportProps {
  campaign: CampaignState;
}

export const EarthGlobeViewport: React.FC<EarthGlobeViewportProps> = ({ campaign }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<EarthGlobeScene | null>(null);
  const [hoverInfo, setHoverInfo] = useState<GlobeHoverInfo | null>(null);

  const selectTerritory = useGameStore((s) => s.selectTerritory);
  const cameraCommand = useGameStore((s) => s.cameraCommand);

  const selectRef = useRef(selectTerritory);
  selectRef.current = selectTerritory;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new EarthGlobeScene(
      el,
      campaign,
      (territoryId) => {
        selectRef.current(territoryId);
      },
      (info) => {
        setHoverInfo(info.territoryId ? info : null);
      }
    );
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // Mount once per active campaign session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id]);

  useEffect(() => {
    sceneRef.current?.syncCampaign(campaign);
  }, [campaign]);

  useEffect(() => {
    if (!cameraCommand || !sceneRef.current) return;
    if (cameraCommand.type === 'zoom_in') sceneRef.current.zoomBy(0.8);
    else if (cameraCommand.type === 'zoom_out') sceneRef.current.zoomBy(1.25);
    else if (cameraCommand.type === 'focus') {
      const target = campaign.territories.find((t) => t.id === campaign.selectedTerritoryId);
      if (target) sceneRef.current.focusTerritory(target);
    } else if (cameraCommand.type === 'reset') {
      const home = campaign.territories.find((t) => t.id === campaign.homeTerritoryId);
      sceneRef.current.resetCamera(home);
    }
  }, [cameraCommand, campaign.territories, campaign.selectedTerritoryId, campaign.homeTerritoryId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#040812]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {hoverInfo && hoverInfo.territoryId && (
        <div
          className="pointer-events-none absolute z-10 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-amber-500/40 shadow-xl text-xs"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 240),
            top: Math.max(12, hoverInfo.screenY - 12),
          }}
        >
          <div className="font-semibold text-white">{hoverInfo.name}</div>
          <div className="text-[11px] text-amber-300">
            {hoverInfo.ownerName} · {campaign.yearLabel}
          </div>
        </div>
      )}
    </div>
  );
};
