import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe2,
  History,
  MapPin,
  Play,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FICTIONAL_NATIONS, FICTIONAL_WORLD_LORE } from '../data/fictionalWorld';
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
import { computeHistoricalCompleteness, formatYearLabel } from '../sim/engine';
import { useGameStore, type SetupInitialTab } from '../store/gameStore';
import { FlagBadge } from './FlagBadge';
import { LeaderPortrait } from './ImperiaCrests';

const ERA_FILTERS: Array<{ id: EraId | 'all'; label: string; image: string }> = [
  { id: 'all', label: 'All Eras', image: '/src/assets/images/worldcraft_era_ancient_1797349758159.jpg' },
  { id: 'ancient', label: 'Ancient', image: '/src/assets/images/worldcraft_era_ancient_1797349758159.jpg' },
  { id: 'classical', label: 'Classical', image: '/src/assets/images/worldcraft_era_ancient_1797349758159.jpg' },
  { id: 'medieval', label: 'Medieval / Golden Age', image: '/src/assets/images/worldcraft_era_medieval_1797349759390.jpg' },
  { id: 'early_modern', label: 'Early Modern', image: '/src/assets/images/worldcraft_era_earlymodern_1797349757121.jpg' },
  { id: 'industrial', label: 'Industrial', image: '/src/assets/images/worldcraft_era_earlymodern_1797349757121.jpg' },
  { id: 'ww1', label: 'World War I', image: '/src/assets/images/worldcraft_era_earlymodern_1797349757121.jpg' },
  { id: 'ww2', label: 'World War II', image: '/src/assets/images/worldcraft_era_modern_1797349759462.jpg' },
  { id: 'decolonization', label: 'Decolonization', image: '/src/assets/images/worldcraft_era_modern_1797349759462.jpg' },
  { id: 'cold_war', label: 'Cold War', image: '/src/assets/images/worldcraft_era_modern_1797349759462.jpg' },
];

export const CampaignSetup: React.FC = () => {
  const {
    setupInitialTab,
    navigate,
    startNewCampaign,
    settings,
    customScenarios,
    saveCustomScenario,
    deleteCustomScenario,
  } = useGameStore();

  const [modeTab, setModeTab] = useState<SetupInitialTab>(setupInitialTab);
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.defaultDifficulty);
  const [historyPreference, setHistoryPreference] = useState<HistoryModePreference>('historical_accuracy');

  // IMPORTANT: Never auto-select any Modern country — player must choose!
  const [selectedModern, setSelectedModern] = useState<ModernCountry | null>(null);
  const [modernSearch, setModernSearch] = useState('');

  // Historical Timeline filters, custom start date, and clone editor
  const [eraFilter, setEraFilter] = useState<EraId | 'all'>('all');
  const [selectedHistorical, setSelectedHistorical] = useState<HistoricalScenario | null>(null);
  const [useCustomYear, setUseCustomYear] = useState(false);
  const [customStartYear, setCustomStartYear] = useState<number>(1939);
  const [cloningScenario, setCloningScenario] = useState(false);
  const [cloneEmpireName, setCloneEmpireName] = useState('');
  const [cloneCapital, setCloneCapital] = useState('');
  const [cloneLeaderName, setCloneLeaderName] = useState('');
  const [cloneLeaderTitle, setCloneLeaderTitle] = useState('');
  const [cloneYear, setCloneYear] = useState(1939);
  const [cloneOverview, setCloneOverview] = useState('');

  // Fictional Sandbox selection + Custom nation builder
  const [selectedFictional, setSelectedFictional] = useState<FictionalNation | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('Commonwealth of Aurelia');
  const [customCapital, setCustomCapital] = useState('Port Aurelia');
  const [customLeader, setCustomLeader] = useState('Chancellor Cassian Vale');
  const [customTitle, setCustomTitle] = useState('First Chancellor');
  const [customGov, setCustomGov] = useState('Maritime Parliamentary Commonwealth');
  const [customColor1, setCustomColor1] = useState('#1d3557');
  const [customColor2, setCustomColor2] = useState('#e9c46a');

  const filteredModern = useMemo(() => {
    const q = modernSearch.trim().toLowerCase();
    if (!q) return MODERN_COUNTRIES;
    return MODERN_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [modernSearch]);

  const allHistoricalScenarios = useMemo(
    () => [...customScenarios, ...HISTORICAL_SCENARIOS],
    [customScenarios]
  );

  const filteredHistorical = useMemo(() => {
    if (eraFilter === 'all') return allHistoricalScenarios;
    return allHistoricalScenarios.filter((s) => s.eraId === eraFilter);
  }, [eraFilter, allHistoricalScenarios]);

  const openCloneEditor = (scen: HistoricalScenario) => {
    setCloningScenario(true);
    setCloneEmpireName(`${scen.empireName} (Custom)`);
    setCloneCapital(scen.capital);
    setCloneLeaderName(scen.leader.name);
    setCloneLeaderTitle(scen.leader.title);
    setCloneYear(scen.year);
    setCloneOverview(scen.overview);
  };

  const handleSaveClone = async () => {
    if (!selectedHistorical) return;
    const yearNum = Number.isFinite(cloneYear) ? cloneYear : selectedHistorical.year;
    const cloned: HistoricalScenario = {
      ...selectedHistorical,
      id: `clone_${selectedHistorical.baseScenarioId ?? selectedHistorical.id}_${Date.now()}`,
      isCustomClone: true,
      baseScenarioId: selectedHistorical.baseScenarioId ?? selectedHistorical.id,
      empireName: cloneEmpireName.trim() || `${selectedHistorical.empireName} (Custom)`,
      capital: cloneCapital.trim() || selectedHistorical.capital,
      year: yearNum,
      yearLabel: formatYearLabel(yearNum),
      overview: cloneOverview.trim() || selectedHistorical.overview,
      leader: {
        ...selectedHistorical.leader,
        name: cloneLeaderName.trim() || selectedHistorical.leader.name,
        title: cloneLeaderTitle.trim() || selectedHistorical.leader.title,
      },
    };
    await saveCustomScenario(cloned);
    setSelectedHistorical(cloned);
    setCustomStartYear(cloned.year);
    setCloningScenario(false);
  };

  const eraArt =
    modeTab === 'modern'
      ? '/src/assets/images/worldcraft_era_modern_1797349759462.jpg'
      : modeTab === 'fictional'
        ? '/src/assets/images/worldcraft_fictional_atlas_1797349759279.jpg'
        : ERA_FILTERS.find((e) => e.id === eraFilter)?.image ?? '/src/assets/images/worldcraft_era_ancient_1797349758159.jpg';

  const handleLaunchCampaign = async () => {
    if (modeTab === 'modern' && selectedModern) {
      await startNewCampaign({
        slotName: `${selectedModern.name} (2026)`,
        difficulty,
        historyPreference,
        modernCountry: selectedModern,
      });
    } else if (modeTab === 'historical' && selectedHistorical) {
      const effectiveYear = useCustomYear ? customStartYear : selectedHistorical.year;
      await startNewCampaign({
        slotName: `${selectedHistorical.empireName} (${formatYearLabel(effectiveYear)})`,
        difficulty,
        historyPreference,
        customStartYear: useCustomYear ? customStartYear : undefined,
        historicalScenario: selectedHistorical,
      });
    } else if (modeTab === 'fictional') {
      if (creatingCustom) {
        const customNation: FictionalNation = {
          id: 'fic_custom_starter',
          name: customName.trim() || 'Custom Commonwealth',
          capital: customCapital.trim() || 'Port Aurelia',
          culture: 'Player-Created Civilization',
          governmentSystem: customGov.trim() || 'Republic',
          currency: 'Imperial Sovereign (ISV)',
          leader: {
            name: customLeader.trim() || 'Founding Leader',
            title: customTitle.trim() || 'Head of State',
            reignOrTerm: 'Founding Term',
            biography: 'Founder and elected leader of a newly chartered nation in the Aethelgard Archipelago.',
            achievements: ['Chartered the capital city'],
            isVerified: false,
          },
          biome: 'coastal_harbor',
          architecturalStyle: 'fictional_archipelago',
          flag: { type: 'imperial_emblem', colors: [customColor1, customColor2], emblem: 'star', emblemColor: customColor2 },
          primaryResources: ['Timber', 'Stone', 'River Grain'],
          alliances: [],
          background: 'A custom player-founded nation entering the geopolitical stage of Aethelgard.',
          neighbors: FICTIONAL_NATIONS[0].neighbors,
        };
        await startNewCampaign({
          slotName: `${customNation.name} (Sandbox)`,
          difficulty,
          historyPreference: 'alternate_history',
          fictionalNation: customNation,
        });
      } else if (selectedFictional) {
        await startNewCampaign({
          slotName: `${selectedFictional.name} (Sandbox)`,
          difficulty,
          historyPreference: 'alternate_history',
          fictionalNation: selectedFictional,
        });
      }
    }
  };

  const canLaunch =
    (modeTab === 'modern' && selectedModern !== null) ||
    (modeTab === 'historical' && selectedHistorical !== null) ||
    (modeTab === 'fictional' && (selectedFictional !== null || creatingCustom));

  const customCompleteness = computeHistoricalCompleteness(customStartYear);

  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/90 bg-[#0d1420] shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('MAIN_MENU')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-wide text-amber-100" style={{ fontFamily: 'var(--font-display)' }}>
              IMPERIA — Campaign Setup
            </h1>
            <p className="text-xs text-slate-400">Select your era, sovereign power, historical accuracy mode, and difficulty</p>
          </div>
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setModeTab('historical')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'historical' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historical Timeline</span>
          </button>
          <button
            type="button"
            onClick={() => setModeTab('modern')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'modern' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Modern World</span>
          </button>
          <button
            type="button"
            onClick={() => setModeTab('fictional')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              modeTab === 'fictional' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fictional Sandbox</span>
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left List / Timeline Picker */}
        <div className="lg:col-span-5 border-r border-slate-800/80 flex flex-col overflow-hidden bg-[#0e1522]">
          {modeTab === 'modern' && (
            <div className="p-5 flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Choose a Modern Nation</h2>
                  <p className="text-xs text-slate-400">No country is pre-selected — pick your sovereign state</p>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">{filteredModern.length} nations</span>
              </div>
              <input
                type="text"
                value={modernSearch}
                onChange={(e) => setModernSearch(e.target.value)}
                placeholder="Search country, capital, or region..."
                className="w-full px-3.5 py-2.5 mb-3 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <div className="flex-1 overflow-y-auto wc-scroll space-y-2 pr-1">
                {filteredModern.map((c) => {
                  const active = selectedModern?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedModern(c)}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-sky-500/15 border-sky-400 text-white'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FlagBadge flag={c.flag} className="w-11 h-7" title={c.name} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{c.name}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {c.capital} · {c.region}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-xs text-slate-400 tabular-nums">
                        <div>{(c.population / 1_000_000).toFixed(1)}M</div>
                        <div>{c.currencyCode}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {modeTab === 'historical' && (
            <div className="p-5 flex flex-col h-full overflow-hidden">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-white">Historical Timeline Scenarios</h2>
                <p className="text-xs text-slate-400">
                  From Bronze Age kingdoms &amp; Rome to WWI, WWII, Decolonization &amp; Cold War
                </p>
              </div>

              {/* Era Selector */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {ERA_FILTERS.map((era) => (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => setEraFilter(era.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      eraFilter === era.id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {era.label}
                  </button>
                ))}
              </div>

              {/* Chronological Scenario List */}
              <div className="flex-1 overflow-y-auto wc-scroll space-y-2 pr-1">
                {filteredHistorical.map((scen) => {
                  const active = selectedHistorical?.id === scen.id;
                  return (
                    <div
                      key={scen.id}
                      onClick={() => {
                        setSelectedHistorical(scen);
                        setCustomStartYear(scen.year);
                        setCloningScenario(false);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          setSelectedHistorical(scen);
                          setCustomStartYear(scen.year);
                          setCloningScenario(false);
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FlagBadge flag={scen.banner} className="w-11 h-7" title={scen.empireName} />
                        <div className="min-w-0">
                          <div className="text-xs text-amber-300 font-medium flex items-center gap-2">
                            <span>{scen.yearLabel} · {scen.eraLabel}</span>
                            {scen.isCustomClone && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[10px] text-emerald-300 font-semibold">
                                Clone
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-sm truncate">{scen.empireName}</div>
                          <div className="text-xs text-slate-400 truncate">
                            Capital: {scen.capital} · {scen.leader.name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-emerald-300 tabular-nums">
                          {scen.dataCompletenessPct}% data
                        </span>
                        {scen.isCustomClone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void deleteCustomScenario(scen.id);
                              if (selectedHistorical?.id === scen.id) setSelectedHistorical(null);
                            }}
                            aria-label="Delete cloned scenario"
                            className="p-1.5 rounded bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {modeTab === 'fictional' && (
            <div className="p-5 flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-semibold text-white">{FICTIONAL_WORLD_LORE.worldName}</h2>
                  <p className="text-xs text-slate-400">Original sandbox study &amp; geopolitics separate from real history</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCreatingCustom(true);
                  setSelectedFictional(null);
                }}
                className={`w-full mb-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  creatingCustom
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-slate-900/80 border-slate-700 hover:border-emerald-500/50 text-slate-200'
                }`}
              >
                <div className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Create Custom Fictional Nation</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Name your own nation, capital, leader, government, and heraldic colors
                </div>
              </button>

              <div className="flex-1 overflow-y-auto wc-scroll space-y-2 pr-1">
                {FICTIONAL_NATIONS.map((f) => {
                  const active = !creatingCustom && selectedFictional?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setCreatingCustom(false);
                        setSelectedFictional(f);
                      }}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FlagBadge flag={f.flag} className="w-11 h-7" title={f.name} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{f.name}</div>
                          <div className="text-xs text-slate-400 truncate">
                            Capital: {f.capital} · {f.governmentSystem}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Detail Dossier & Launch Controls */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden bg-[#0b1019]">
          <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-8 space-y-6">
            {/* Era Key Art Banner */}
            <div className="relative h-40 rounded-xl overflow-hidden border border-slate-800">
              <img
                src={eraArt}
                alt="World era illustration"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1019] via-[#0b1019]/40 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                {modeTab === 'modern' && selectedModern && (
                  <div className="flex items-center gap-3.5">
                    <FlagBadge flag={selectedModern.flag} className="w-14 h-9" />
                    <div>
                      <div className="text-xs text-sky-300">{selectedModern.region} · Modern World</div>
                      <h2 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                        {selectedModern.name}
                      </h2>
                    </div>
                  </div>
                )}
                {modeTab === 'historical' && selectedHistorical && (
                  <div className="flex items-center gap-3.5">
                    <FlagBadge flag={selectedHistorical.banner} className="w-14 h-9" />
                    <div>
                      <div className="text-xs text-amber-300">
                        {useCustomYear ? formatYearLabel(customStartYear) : selectedHistorical.yearLabel} ·{' '}
                        {selectedHistorical.eraLabel}
                      </div>
                      <h2 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                        {selectedHistorical.empireName}
                      </h2>
                    </div>
                  </div>
                )}
                {modeTab === 'fictional' && (selectedFictional || creatingCustom) && (
                  <div>
                    <div className="text-xs text-emerald-300">{FICTIONAL_WORLD_LORE.worldName}</div>
                    <h2 className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                      {creatingCustom ? customName : selectedFictional?.name}
                    </h2>
                  </div>
                )}
                {!canLaunch && (
                  <div>
                    <div className="text-xs text-amber-300">Select a State to Begin</div>
                    <h2 className="text-xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                      {modeTab === 'modern'
                        ? 'Modern World Briefing'
                        : modeTab === 'historical'
                          ? 'Historical Command Dossier'
                          : 'Fictional World Charter'}
                    </h2>
                  </div>
                )}
              </div>
            </div>

            {!canLaunch && (
              <div className="p-6 rounded-xl bg-slate-900/50 border border-slate-800 text-sm text-slate-300 leading-relaxed">
                Select a country or historical empire from the left panel to review its starting territories, head of state, governance structure, historical data completeness, and campaign objectives.
              </div>
            )}

            {/* MODERN COUNTRY DETAILS */}
            {modeTab === 'modern' && selectedModern && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="text-xs text-slate-400">Capital City</div>
                    <div className="text-sm font-semibold text-white mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-400" />
                      <span>{selectedModern.capital}</span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="text-xs text-slate-400">Population ({selectedModern.populationReferenceDate})</div>
                    <div className="text-sm font-semibold text-white mt-1 tabular-nums">
                      {selectedModern.population.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="text-xs text-slate-400">Currency</div>
                    <div className="text-sm font-semibold text-white mt-1">{selectedModern.currency}</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="text-xs text-slate-400">Coordinates</div>
                    <div className="text-sm font-semibold text-white mt-1 tabular-nums">
                      {selectedModern.coordinates.lat.toFixed(2)}°, {selectedModern.coordinates.lng.toFixed(2)}°
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start gap-3.5">
                    <LeaderPortrait
                      name={selectedModern.leader.name}
                      title={selectedModern.leader.title}
                      eraId="modern"
                      flag={selectedModern.flag}
                      className="w-16 h-16 shrink-0"
                    />
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-xs text-sky-300 font-semibold">Head of Government / State</div>
                      <div className="text-base font-bold text-white">{selectedModern.leader.name}</div>
                      <div className="text-xs text-slate-400">
                        {selectedModern.leader.title} · {selectedModern.leader.reignOrTerm}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{selectedModern.leader.biography}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                    <div className="text-xs text-sky-300 font-semibold">Government &amp; Economy</div>
                    <div className="text-sm font-semibold text-white">{selectedModern.governmentType}</div>
                    <div className="text-xs text-slate-300">
                      Key Sectors: {selectedModern.majorEconomy.join(' · ')}
                    </div>
                    <div className="text-xs text-slate-400 leading-relaxed">{selectedModern.geographySummary}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-800 pt-3">
                  <span>
                    Source: {selectedModern.provenance.sourceName} · Verified {selectedModern.provenance.lastVerified}
                  </span>
                  <a
                    href={selectedModern.provenance.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                  >
                    <span>Dataset Reference</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {/* HISTORICAL SCENARIO DETAILS */}
            {modeTab === 'historical' && selectedHistorical && (
              <div className="space-y-5">
                {/* Historical Accuracy vs Alternate History & Custom Date Indicator */}
                <div className="p-4 rounded-xl bg-slate-900/80 border border-amber-500/25 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <div className="font-semibold text-amber-300">Simulation Mode</div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryPreference('historical_accuracy')}
                        className={`flex-1 py-2 px-2.5 rounded-lg font-semibold cursor-pointer ${
                          historyPreference === 'historical_accuracy'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-950 text-slate-300 border border-slate-800'
                        }`}
                      >
                        Historical Accuracy
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryPreference('alternate_history')}
                        className={`flex-1 py-2 px-2.5 rounded-lg font-semibold cursor-pointer ${
                          historyPreference === 'alternate_history'
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-950 text-slate-300 border border-slate-800'
                        }`}
                      >
                        Alternate History
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {historyPreference === 'historical_accuracy'
                        ? 'AI states & historical events track documented era developments closely.'
                        : 'Open sandbox diplomacy & divergent border outcomes from your chosen start year.'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-300">Start Year &amp; Data Completeness</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useCustomYear}
                          onChange={(e) => setUseCustomYear(e.target.checked)}
                          className="accent-amber-500"
                        />
                        Custom Date
                      </label>
                    </div>
                    {useCustomYear ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={-3000}
                          max={2026}
                          value={customStartYear}
                          onChange={(e) => setCustomStartYear(Number(e.target.value) || selectedHistorical.year)}
                          className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white tabular-nums"
                        />
                        <span className="text-slate-300">({formatYearLabel(customStartYear)})</span>
                        <span className="ml-auto text-emerald-300 font-semibold tabular-nums">
                          {customCompleteness}% completeness
                        </span>
                      </div>
                    ) : (
                      <div className="text-slate-300 flex items-center justify-between pt-1">
                        <span>Anchor Date: <strong className="text-white">{selectedHistorical.yearLabel}</strong></span>
                        <span className="text-emerald-300 font-semibold tabular-nums">
                          {selectedHistorical.dataCompletenessPct}% documented record
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Clone & Customize Action + Inline Editor */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                  <div className="text-xs text-slate-300">
                    Want to customize this dynasty, leader, capital, or starting year?
                  </div>
                  <button
                    type="button"
                    onClick={() => (cloningScenario ? setCloningScenario(false) : openCloneEditor(selectedHistorical))}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{cloningScenario ? 'Close Clone Editor' : 'Clone & Customize'}</span>
                  </button>
                </div>

                {cloningScenario && (
                  <div className="p-4 rounded-xl bg-[#0e1726] border border-amber-500/35 space-y-3">
                    <div className="text-xs font-semibold text-amber-300">
                      Customize Cloned Scenario (Inherits Exact Historical Borders)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-400">Empire / State Name</span>
                        <input
                          type="text"
                          value={cloneEmpireName}
                          onChange={(e) => setCloneEmpireName(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Capital City</span>
                        <input
                          type="text"
                          value={cloneCapital}
                          onChange={(e) => setCloneCapital(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Leader Name</span>
                        <input
                          type="text"
                          value={cloneLeaderName}
                          onChange={(e) => setCloneLeaderName(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Leader Title</span>
                        <input
                          type="text"
                          value={cloneLeaderTitle}
                          onChange={(e) => setCloneLeaderTitle(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Start Year (Negative for BCE)</span>
                        <input
                          type="number"
                          min={-3000}
                          max={2026}
                          value={cloneYear}
                          onChange={(e) => setCloneYear(Number(e.target.value) || selectedHistorical.year)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white tabular-nums"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-slate-400">Scenario Briefing</span>
                        <textarea
                          rows={2}
                          value={cloneOverview}
                          onChange={(e) => setCloneOverview(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCloningScenario(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveClone()}
                        className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Save Cloned Scenario
                      </button>
                    </div>
                  </div>
                )}

                {/* Leader Profile Card */}
                <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row gap-5 items-start">
                  <LeaderPortrait
                    name={selectedHistorical.leader.name}
                    title={selectedHistorical.leader.title}
                    eraId={selectedHistorical.eraId}
                    flag={selectedHistorical.banner}
                    className="w-28 h-28 shrink-0"
                  />

                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-amber-300 font-medium">{selectedHistorical.leader.title}</div>
                        <h3 className="text-lg font-bold text-white">{selectedHistorical.leader.name}</h3>
                      </div>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{selectedHistorical.leader.reignOrTerm}</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{selectedHistorical.leader.biography}</p>
                    <ul className="text-xs text-slate-300 space-y-1">
                      {selectedHistorical.leader.achievements.map((ach, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>{ach}</span>
                        </li>
                      ))}
                    </ul>
                    {selectedHistorical.contestedClaims && selectedHistorical.contestedClaims.length > 0 && (
                      <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-md p-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                        <span>Contested / Uncertain Context: {selectedHistorical.contestedClaims[0]}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Empire Metadata */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5">
                    <div className="text-amber-300 font-semibold">Capital &amp; Strategic Territory</div>
                    <div className="text-sm font-semibold text-white">{selectedHistorical.capital}</div>
                    <p className="text-slate-300 leading-relaxed">{selectedHistorical.territoryDescription}</p>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5">
                    <div className="text-amber-300 font-semibold">Government &amp; Currency</div>
                    <div className="text-sm font-semibold text-white">{selectedHistorical.currencyName}</div>
                    <p className="text-slate-300 leading-relaxed">{selectedHistorical.governmentStructure}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-slate-800 pt-3">
                  <span>
                    Historical Source: {selectedHistorical.provenance.sourceName} · Confidence:{' '}
                    {selectedHistorical.provenance.confidence}
                  </span>
                  <a
                    href={selectedHistorical.provenance.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                  >
                    <span>Historical Reference</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {/* FICTIONAL SANDBOX DETAILS */}
            {modeTab === 'fictional' && creatingCustom && (
              <div className="p-5 rounded-xl bg-slate-900/70 border border-emerald-500/30 space-y-4">
                <h3 className="text-base font-semibold text-white">Charter Your Custom Fictional Nation</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Nation Name</span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Capital City</span>
                    <input
                      type="text"
                      value={customCapital}
                      onChange={(e) => setCustomCapital(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Leader Name</span>
                    <input
                      type="text"
                      value={customLeader}
                      onChange={(e) => setCustomLeader(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Leader Title</span>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-xs text-slate-400">Government System</span>
                    <input
                      type="text"
                      value={customGov}
                      onChange={(e) => setCustomGov(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Banner Field Color</span>
                    <input
                      type="color"
                      value={customColor1}
                      onChange={(e) => setCustomColor1(e.target.value)}
                      className="w-full h-10 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-slate-400">Banner Emblem Color</span>
                    <input
                      type="color"
                      value={customColor2}
                      onChange={(e) => setCustomColor2(e.target.value)}
                      className="w-full h-10 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}

            {modeTab === 'fictional' && !creatingCustom && selectedFictional && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                  <div className="text-xs text-emerald-300 font-semibold">
                    {selectedFictional.leader.title} · {selectedFictional.leader.name}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{selectedFictional.background}</p>
                  <div className="text-xs text-slate-400">
                    Culture: {selectedFictional.culture} · Currency: {selectedFictional.currency} · Primary Resources:{' '}
                    {selectedFictional.primaryResources.join(', ')}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Difficulty & Launch Footer */}
          <div className="px-6 md:px-8 py-4 border-t border-slate-800 bg-[#0d1420] flex flex-wrap items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Difficulty:</span>
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
                {(['beginner', 'normal', 'expert'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      difficulty === d ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!canLaunch}
              onClick={() => void handleLaunchCampaign()}
              className="flex items-center gap-2.5 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Launch Grand Strategy</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
