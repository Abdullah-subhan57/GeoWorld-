import React from 'react';
import {
  Anchor,
  ArrowRight,
  Cpu,
  Factory,
  GraduationCap,
  Layers,
  Plane,
  Shield,
  Ship,
  Train,
  Wheat,
  X,
} from 'lucide-react';
import {
  MAX_SUBSYSTEM_LEVEL,
  TERRITORY_PROJECT_COSTS,
  getTerritoryUpgradeCost,
} from '../sim/engine';
import {
  getAgricultureProfile,
  getEducationBreakdown,
  getIndustryProfile,
  getRailAndGridProfile,
} from '../sim/provinceIntel';
import type { CampaignState, TerritoryProjectId, TerritoryState } from '../sim/types';
import { useGameStore } from '../store/gameStore';

interface ProvinceSubsystemModalProps {
  campaign: CampaignState;
  territory: TerritoryState;
  activeTab: TerritoryProjectId | null;
  selectedCountryName: string | null;
  onSelectTab: (tab: TerritoryProjectId) => void;
  onClose: () => void;
}

const TABS: Array<{ id: TerritoryProjectId; label: string; icon: React.ReactNode }> = [
  { id: 'infrastructure', label: 'Rail & Grid', icon: <Train className="w-4 h-4 text-amber-300" /> },
  { id: 'industry', label: 'Industry', icon: <Factory className="w-4 h-4 text-sky-300" /> },
  { id: 'agriculture', label: 'Agriculture', icon: <Wheat className="w-4 h-4 text-emerald-300" /> },
  { id: 'education', label: 'Education', icon: <GraduationCap className="w-4 h-4 text-purple-300" /> },
  { id: 'naval_port', label: 'Naval Port', icon: <Ship className="w-4 h-4 text-cyan-300" /> },
  { id: 'fortification', label: 'Forts & Air', icon: <Shield className="w-4 h-4 text-rose-300" /> },
];

export const ProvinceSubsystemModal: React.FC<ProvinceSubsystemModalProps> = ({
  campaign,
  territory,
  activeTab,
  selectedCountryName,
  onSelectTab,
  onClose,
}) => {
  const dispatchInvestTerritory = useGameStore((s) => s.dispatchInvestTerritory);
  const dispatchRedeployForce = useGameStore((s) => s.dispatchRedeployForce);
  const activeMapLayers = useGameStore((s) => s.activeMapLayers);
  const toggleMapLayer = useGameStore((s) => s.toggleMapLayer);
  const setMapViewMode = useGameStore((s) => s.setMapViewMode);

  if (!activeTab) return null;

  const isPlayerOwned = territory.ownerId === 'player';
  const def = TERRITORY_PROJECT_COSTS[activeTab];
  const currentLevel =
    activeTab === 'infrastructure'
      ? territory.infrastructureLevel
      : activeTab === 'industry'
        ? territory.industryLevel
        : activeTab === 'agriculture'
          ? territory.agricultureLevel
          : activeTab === 'education'
            ? territory.educationLevel
            : activeTab === 'naval_port'
              ? territory.navalPortLevel
              : territory.fortificationLevel;

  const railIntel = getRailAndGridProfile(territory, campaign);
  const industryIntel = getIndustryProfile(territory);
  const agriIntel = getAgricultureProfile(territory);
  const eduIntel = getEducationBreakdown(territory, campaign.year);

  const playerPorts = campaign.territories.filter(
    (t) => t.ownerId === 'player' && t.id !== territory.id && (t.navalPortLevel > 0 || t.seaLinks.length > 0)
  );
  const isCoastal = territory.navalPortLevel > 0 || territory.seaLinks.length > 0;
  const playerAirBases = campaign.territories.filter((t) => t.ownerId === 'player');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-label={`${territory.capital} Province Subsystem`}
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              {selectedCountryName ? `${selectedCountryName} · ` : ''}
              {territory.capital} ({territory.name})
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              {territory.ownerName} · Supply {territory.supplyScore}% · Pop {(territory.population / 1_000_000).toFixed(1)}M · {campaign.yearLabel}
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            aria-label="Close subsystem view"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subsystem Tab Strip */}
        <div className="px-4 py-2 bg-slate-900/60 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto wc-scroll p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {/* Level Summary & Upgrade CTA */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                {def.label} · Level {currentLevel}/{MAX_SUBSYSTEM_LEVEL}
              </div>
              <div className="text-xs text-slate-300">{def.summary}</div>
            </div>
            <div className="flex items-center gap-2">
              {isPlayerOwned ? (
                <button
                  onClick={() => dispatchInvestTerritory(territory.id, activeTab)}
                  disabled={currentLevel >= MAX_SUBSYSTEM_LEVEL}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40"
                >
                  {currentLevel >= MAX_SUBSYSTEM_LEVEL
                    ? `Max Level (L${MAX_SUBSYSTEM_LEVEL})`
                    : `Upgrade L${currentLevel + 1} (${getTerritoryUpgradeCost(activeTab, currentLevel)} ${campaign.currencyCode})`}
                </button>
              ) : (
                <span className="text-xs text-rose-300 font-medium">
                  Controlled by {territory.ownerName}
                </span>
              )}
            </div>
          </div>

          {/* 1. RAIL & GRID */}
          {activeTab === 'infrastructure' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Network Class</div>
                  <div className="text-xs font-bold text-white mt-0.5">{railIntel.throughputLabel}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Power Grid Coverage</div>
                  <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">{railIntel.gridCoveragePct}%</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Logistics Supply</div>
                  <div className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">{territory.supplyScore}%</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Connected Rail &amp; Transit Cities ({railIntel.connectedCities.length})
                  </h4>
                  <button
                    onClick={() => {
                      if (!activeMapLayers.includes('infrastructure')) toggleMapLayer('infrastructure');
                      setMapViewMode('strategic2d');
                      onClose();
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Show Rail Lines on Map</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {railIntel.connectedCities.map((c) => (
                    <div key={c.territoryId} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-white">{territory.capital} ↔ {c.capital}</div>
                        <div className="text-[11px] text-slate-400">{c.territoryName}</div>
                      </div>
                      <span className={`font-semibold tabular-nums ${c.isFriendly ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {c.isFriendly ? 'Domestic' : 'Cross-Border'} · L{c.railLevel}
                      </span>
                    </div>
                  ))}
                </div>
                {railIntel.nearbyChokepoints.length > 0 && (
                  <div className="text-xs text-sky-300 pt-1">
                    Strategic Chokepoint Access: <strong>{railIntel.nearbyChokepoints.join(' · ')}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. INDUSTRY */}
          {activeTab === 'industry' && (
            <div className="space-y-3">
              {industryIntel.capturedAssetsNote && (
                <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/40 text-xs text-amber-200">
                  {industryIntel.capturedAssetsNote}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Regional Specialization</div>
                  <div className="text-xs font-bold text-white mt-0.5">{industryIntel.specialization}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Industrial Capacity Utilization</div>
                  <div className="text-base font-bold text-sky-300 tabular-nums mt-0.5">{industryIntel.capacityPct}% (L{territory.industryLevel}/{MAX_SUBSYSTEM_LEVEL})</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Operating Industries &amp; Production Sectors
                </h4>
                <div className="space-y-2">
                  {industryIntel.activeSectors.map((sec) => (
                    <div key={sec.name} className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-white">{sec.name}</div>
                        <div className="text-[11px] text-slate-400">{sec.tierLabel} Facility</div>
                      </div>
                      <div className="font-bold text-emerald-400 tabular-nums">+{sec.outputScore} Output</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. AGRICULTURE */}
          {activeTab === 'agriculture' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Food Production</div>
                  <div className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">+{agriIntel.regionalYield}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Local Demand</div>
                  <div className="text-base font-bold text-slate-200 tabular-nums mt-0.5">-{agriIntel.regionalDemand}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Regional Balance</div>
                  <div className={`text-base font-bold tabular-nums mt-0.5 ${agriIntel.netBalance >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                    {agriIntel.netBalance >= 0 ? `+${agriIntel.netBalance} Surplus` : `${agriIntel.netBalance} Deficit`}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="text-xs text-slate-300">{agriIntel.soilClimateNote}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 mb-1.5">
                      Best Climate Crops &amp; Livestock
                    </div>
                    <ul className="space-y-1 text-xs text-slate-200">
                      {agriIntel.bestCrops.map((crop) => (
                        <li key={crop}>• {crop}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
                      Required Imports / Trade Goods
                    </div>
                    <ul className="space-y-1 text-xs text-slate-300">
                      {agriIntel.importNeeds.map((imp) => (
                        <li key={imp}>• {imp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. EDUCATION */}
          {activeTab === 'education' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Schools</div>
                  <div className="text-xl font-bold text-white tabular-nums mt-0.5">{eduIntel.schools}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Colleges</div>
                  <div className="text-xl font-bold text-sky-300 tabular-nums mt-0.5">{eduIntel.colleges}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Universities</div>
                  <div className="text-xl font-bold text-purple-300 tabular-nums mt-0.5">{eduIntel.universities}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Research Centers</div>
                  <div className="text-xl font-bold text-amber-300 tabular-nums mt-0.5">{eduIntel.researchCenters}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="text-white font-semibold">Provincial Literacy &amp; Scholarly Output</div>
                  <div className="text-slate-400">
                    Upgrading Education expands Colleges, Universities, and Research Centers (+Stability &amp; Tech speed).
                  </div>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <div>
                    <span className="text-slate-400">Literacy: </span>
                    <strong className="text-emerald-400">{eduIntel.literacyPct}%</strong>
                  </div>
                  <div className="flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    <strong className="text-sky-300">+{eduIntel.researchPerCycle} RP/cycle</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. NAVAL PORT */}
          {activeTab === 'naval_port' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Harbor Status</div>
                  <div className="text-xs font-bold text-white mt-0.5">
                    {isCoastal ? `Deepwater Coastal Port (L${territory.navalPortLevel})` : 'Inland Region'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Docked Naval Squadrons</div>
                  <div className="text-xl font-bold text-cyan-300 tabular-nums mt-0.5">{territory.navalFleets}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Sea Corridors</div>
                  <div className="text-base font-bold text-slate-200 tabular-nums mt-0.5">{territory.seaLinks.length} Routes</div>
                </div>
              </div>

              {isPlayerOwned && (
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Anchor className="w-3.5 h-3.5" /> Strategic Naval Fleet Transfer Across Ports
                    </h4>
                    <button
                      onClick={() => {
                        if (!activeMapLayers.includes('trade')) toggleMapLayer('trade');
                        setMapViewMode('strategic2d');
                        onClose();
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold cursor-pointer"
                    >
                      Show Sea Lanes on Map
                    </button>
                  </div>
                  {playerPorts.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      Capture or control another coastal province to relocate naval fleets between ports.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {playerPorts.map((port) => (
                        <div key={port.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-semibold text-white">{port.capital} Naval Base ({port.name})</div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              Port L{port.navalPortLevel} · {port.navalFleets} Fleets Docked
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              disabled={!isCoastal || territory.navalFleets < 1}
                              onClick={() => dispatchRedeployForce(territory.id, port.id, 'navy', 1)}
                              className="min-h-[38px] px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              <span>Send 1</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              disabled={!isCoastal || port.navalFleets < 1}
                              onClick={() => dispatchRedeployForce(port.id, territory.id, 'navy', 1)}
                              className="min-h-[38px] px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold cursor-pointer disabled:opacity-40"
                            >
                              Recall 1 Here
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 6. FORTS & AIR */}
          {activeTab === 'fortification' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Fortifications</div>
                  <div className="text-base font-bold text-rose-300 tabular-nums mt-0.5">
                    L{territory.fortificationLevel} (+{territory.fortificationLevel * 2.2} Def)
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Army Garrison</div>
                  <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">{territory.armyDivisions} Divisions</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Airbase Wing</div>
                  <div className="text-base font-bold text-emerald-300 tabular-nums mt-0.5">
                    {territory.airSquadrons === null ? 'Era-Locked' : `${territory.airSquadrons} Squadrons`}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5 text-emerald-400" /> Province Garrisons, Forts &amp; Airbases
                  </h4>
                  <button
                    onClick={() => {
                      if (!activeMapLayers.includes('military')) toggleMapLayer('military');
                      setMapViewMode('strategic2d');
                      onClose();
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-semibold cursor-pointer"
                  >
                    Highlight Forces on Map
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {playerAirBases.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-white">{b.capital}</div>
                        <div className="text-[11px] text-slate-400">
                          Fort L{b.fortificationLevel} · Shields {b.frontlineEntrenchment ?? 0}
                        </div>
                      </div>
                      <div className="text-right tabular-nums text-slate-200 font-semibold">
                        {b.armyDivisions}A · {b.airSquadrons === null ? 'No Air' : `${b.airSquadrons}Air`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
