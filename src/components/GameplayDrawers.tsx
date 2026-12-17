import React, { useState } from 'react';
import {
  Atom,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  ExternalLink,
  Flame,
  Globe2,
  Handshake,
  Landmark,
  Pause,
  Play,
  Scale,
  ScrollText,
  Shield,
  Ship,
  Sparkles,
  Swords,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { TECH_TREE } from '../sim/techTree';
import type {
  CampaignState,
  ForeignPolicyPosture,
  MobilizationLaw,
  ProgressionTier,
  TransactionCategory,
} from '../sim/types';
import { useGameStore, type ActiveDrawer } from '../store/gameStore';
import { FlagBadge } from './FlagBadge';
import { LeaderPortrait } from './ImperiaCrests';

const TIER_LADDER: ProgressionTier[] = [
  'Regional State',
  'Sovereign Kingdom',
  'Continental Power',
  'Industrial Powerhouse',
  'Maritime Hegemon',
  'Great Power',
  'Global Superpower',
];

const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  tax_income: 'Provincial Tax Income',
  business_income: 'Commercial Revenue',
  industrial_income: 'Industrial Output',
  trade_income: 'Maritime & Treaty Trade',
  tourism_income: 'Cultural Revenue',
  investment_income: 'Mission Grants & Yield',
  construction_expense: 'Province Projects',
  government_salaries: 'Ministries & Civil Salaries',
  maintenance: 'Infrastructure Upkeep',
  public_services: 'Public Services & Welfare',
  imports: 'Emergency Resource Imports',
  infrastructure_cost: 'Rail & Port Logistics',
  diplomacy_cost: 'Foreign Aid & Envoys',
  policy_cost: 'Active National Edicts',
  military_expense: 'Armed Forces Upkeep',
  research_expense: 'Science & Research Grants',
};

const CASUS_BELLI_OPTIONS = [
  'Territorial Sovereignty Claim',
  'Trade Corridor Security',
  'Defensive Pre-emption',
  'Historical Frontier Reclamation',
];

interface GameplayDrawersProps {
  campaign: CampaignState;
  activeDrawer: ActiveDrawer;
  onClose: () => void;
}

export const GameplayDrawers: React.FC<GameplayDrawersProps> = ({ campaign, activeDrawer, onClose }) => {
  const [showAdvancedFinance, setShowAdvancedFinance] = useState(false);
  const [diplomacyTab, setDiplomacyTab] = useState<'bilateral' | 'summits'>('bilateral');
  const [casusBelliMap, setCasusBelliMap] = useState<Record<string, string>>({});
  const [fleetFromId, setFleetFromId] = useState<string>('');
  const [fleetToId, setFleetToId] = useState<string>('');

  const dispatchDepartmentBudget = useGameStore((s) => s.dispatchDepartmentBudget);
  const dispatchToggleMinisterAuto = useGameStore((s) => s.dispatchToggleMinisterAuto);
  const dispatchTogglePolicy = useGameStore((s) => s.dispatchTogglePolicy);
  const dispatchDiplomacy = useGameStore((s) => s.dispatchDiplomacy);
  const dispatchMilitary = useGameStore((s) => s.dispatchMilitary);
  const dispatchTrainForces = useGameStore((s) => s.dispatchTrainForces);
  const dispatchStartNuclearProgram = useGameStore((s) => s.dispatchStartNuclearProgram);
  const dispatchRedeployForce = useGameStore((s) => s.dispatchRedeployForce);
  const dispatchStartResearch = useGameStore((s) => s.dispatchStartResearch);
  const dispatchDeclareWar = useGameStore((s) => s.dispatchDeclareWar);
  const dispatchNegotiatePeace = useGameStore((s) => s.dispatchNegotiatePeace);
  const dispatchImposeSanctions = useGameStore((s) => s.dispatchImposeSanctions);
  const dispatchProposeResolution = useGameStore((s) => s.dispatchProposeResolution);
  const dispatchResolveDecision = useGameStore((s) => s.dispatchResolveDecision);
  const dispatchSetTaxRate = useGameStore((s) => s.dispatchSetTaxRate);
  const dispatchSetMobilizationLaw = useGameStore((s) => s.dispatchSetMobilizationLaw);
  const dispatchSetForeignPosture = useGameStore((s) => s.dispatchSetForeignPosture);
  const dispatchToggleBattlePlan = useGameStore((s) => s.dispatchToggleBattlePlan);
  const dispatchRemoveBattlePlan = useGameStore((s) => s.dispatchRemoveBattlePlan);
  const dispatchClearBattlePlans = useGameStore((s) => s.dispatchClearBattlePlans);
  const selectTerritory = useGameStore((s) => s.selectTerritory);
  const navigate = useGameStore((s) => s.navigate);

  if (activeDrawer === 'none') return null;

  const currentMonthTx = campaign.ledger.filter(
    (tx) => tx.month === campaign.month && tx.year === campaign.year
  );
  const monthIncome = currentMonthTx.filter((t) => t.amount >= 0).reduce((acc, t) => acc + t.amount, 0);
  const monthExpenses = currentMonthTx
    .filter((t) => t.amount < 0)
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);
  const monthNet = monthIncome - monthExpenses;

  const categoryTotals = currentMonthTx.reduce<Record<string, number>>((acc, tx) => {
    acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
    return acc;
  }, {});

  const drawerMeta: Record<Exclude<ActiveDrawer, 'none'>, { title: string; subtitle: string; icon: React.ReactNode }> = {
    economy: {
      title: 'Treasury & National Economy',
      subtitle: `${campaign.currencyCode} Ledger · Single-Entry Authoritative Accounting`,
      icon: <Coins className="w-4 h-4 text-amber-400" />,
    },
    government: {
      title: 'Presidential Cabinet & Executive Ministries',
      subtitle: `${campaign.leader.title} ${campaign.leader.name} · Taxation, Laws & 11 Ministers`,
      icon: <Landmark className="w-4 h-4 text-amber-400" />,
    },
    tech: {
      title: 'Science & Technology Tree',
      subtitle: `${campaign.tech.unlockedIds.length}/${TECH_TREE.length} Technologies Researched`,
      icon: <Cpu className="w-4 h-4 text-sky-400" />,
    },
    diplomacy: {
      title: 'International Relations, Summits & War Desk',
      subtitle: `Bilateral Treaties, Sanctions, War Declarations & ${campaign.worldOrg.orgName}`,
      icon: <Handshake className="w-4 h-4 text-sky-400" />,
    },
    world_map: {
      title: 'Global Powers & Territory Ledger',
      subtitle: 'Active AI Nations (Same Economic & Geographic Rules)',
      icon: <Globe2 className="w-4 h-4 text-emerald-400" />,
    },
    military: {
      title: 'Theater Command & Armed Forces',
      subtitle:
        campaign.military.airForceStrength === null
          ? `Era-Authentic Forces (${campaign.eraLabel}) · Battle Plans & Active Wars`
          : 'Joint Army, Naval, Air & Frontline Battle Plan Command',
      icon: <Swords className="w-4 h-4 text-rose-400" />,
    },
    missions: {
      title: 'Strategic Objectives & Great Power Rank',
      subtitle: `Current Rank: ${campaign.tier}`,
      icon: <Award className="w-4 h-4 text-amber-400" />,
    },
    events: {
      title: 'Chronicle & Epistemic Record',
      subtitle: `Historical Accuracy Mode: ${campaign.historyPreference === 'historical_accuracy' ? 'On' : 'Alternate History'}`,
      icon: <ScrollText className="w-4 h-4 text-amber-400" />,
    },
  };

  const meta = drawerMeta[activeDrawer];
  const playerTerritories = campaign.territories.filter((t) => t.ownerId === 'player');
  const totalTrainedElites = playerTerritories.reduce((acc, t) => acc + (t.trainedDivisions ?? 0), 0);
  const activeTrainTargetId =
    playerTerritories.find((t) => t.id === campaign.selectedTerritoryId && t.armyDivisions > (t.trainedDivisions ?? 0))?.id ??
    playerTerritories.find((t) => t.armyDivisions > (t.trainedDivisions ?? 0))?.id ??
    campaign.homeTerritoryId;
  const playerCoastalPorts = playerTerritories.filter((t) => t.navalPortLevel > 0 || t.seaLinks.length > 0);
  const effectiveFleetFrom = fleetFromId && playerCoastalPorts.some((p) => p.id === fleetFromId)
    ? fleetFromId
    : (playerCoastalPorts.find((p) => p.navalFleets > 0)?.id ?? playerCoastalPorts[0]?.id ?? '');
  const effectiveFleetTo = fleetToId && playerCoastalPorts.some((p) => p.id === fleetToId && p.id !== effectiveFleetFrom)
    ? fleetToId
    : (playerCoastalPorts.find((p) => p.id !== effectiveFleetFrom)?.id ?? '');
  const activeWars = campaign.wars.filter((w) => w.active);
  const nuc = campaign.nuclear ?? { status: 'none', progress: 0, warheads: 0, deterrenceOnly: true };
  const hasIndustrialNucBase = playerTerritories.some((t) => t.industryLevel >= 6 && t.educationLevel >= 6);
  const canStartNuclear =
    nuc.status === 'none' &&
    (campaign.year >= 1945 || campaign.tech.unlockedIds.includes('tech_aviation_radar')) &&
    campaign.treasury >= 6000 &&
    playerTerritories.length >= 2 &&
    hasIndustrialNucBase;

  return (
    <div
      className="pointer-events-auto fixed top-16 right-3 sm:right-4 bottom-20 w-full max-w-[92vw] sm:max-w-xl bg-slate-950 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-30"
      role="dialog"
      aria-label={meta.title}
    >
      <div className="px-4 sm:px-5 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {meta.icon}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">{meta.title}</h2>
            <p className="text-[11px] text-slate-400 truncate">{meta.subtitle}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center"
          aria-label="Close panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto wc-scroll p-4 sm:p-5 space-y-5 text-sm">
        {/* ================= ECONOMY ================= */}
        {activeDrawer === 'economy' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">Treasury</div>
                <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">
                  {campaign.treasury.toLocaleString()} {campaign.currencyCode}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">Month Income</div>
                <div className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">
                  +{monthIncome.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">Month Expenses</div>
                <div className="text-base font-bold text-rose-400 tabular-nums mt-0.5">
                  -{monthExpenses.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] text-slate-400">Net This Month</div>
                <div
                  className={`text-base font-bold tabular-nums mt-0.5 ${
                    monthNet >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {monthNet >= 0 ? '+' : ''}
                  {monthNet.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Strategic Resources &amp; Output
                </h3>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  Tax Rate: {campaign.taxRate}% · Opening: {campaign.monthOpeningBalance.toLocaleString()} {campaign.currencyCode}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Energy Grid', pool: campaign.resources.energy },
                  { label: 'Food & Grain', pool: campaign.resources.food },
                  { label: 'Industrial Output', pool: campaign.resources.industrialOutput },
                  { label: 'Logistics Capacity', pool: campaign.resources.logisticsCapacity },
                ].map((r) => (
                  <div key={r.label} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="flex justify-between font-medium text-slate-200">
                      <span>{r.label}</span>
                      <span className={`tabular-nums ${r.pool.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {r.pool.net >= 0 ? '+' : ''}
                        {r.pool.net}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      Prod {r.pool.produced} · Demand {r.pool.consumed}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
              <button
                onClick={() => setShowAdvancedFinance((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-amber-300 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Advanced Financial Breakdown &amp; Monthly Settlements
                </span>
                {showAdvancedFinance ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showAdvancedFinance && (
                <div className="p-4 border-t border-slate-800 space-y-4 text-xs">
                  <div className="space-y-1.5">
                    {Object.entries(CATEGORY_LABELS).map(([cat, label]) => {
                      const val = categoryTotals[cat] ?? 0;
                      if (val === 0) return null;
                      return (
                        <div key={cat} className="flex justify-between py-1 border-b border-slate-800/70">
                          <span className="text-slate-300">{label}</span>
                          <span className={`tabular-nums font-semibold ${val >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {val >= 0 ? '+' : ''}
                            {val.toLocaleString()} {campaign.currencyCode}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {campaign.monthlySummaries.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-slate-300">Closed Monthly Settlements</h4>
                      {[...campaign.monthlySummaries].reverse().slice(0, 6).map((m) => (
                        <div
                          key={`${m.year}_${m.month}`}
                          className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between tabular-nums"
                        >
                          <span className="text-slate-300 font-medium">
                            M{m.month} · {Math.abs(m.year)} {m.year < 0 ? 'BCE' : 'CE'}
                          </span>
                          <span className="text-slate-400">
                            +{m.totalIncome} / -{m.totalExpenses}
                          </span>
                          <span className={m.netChange >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            Close {m.closingBalance}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Recent Treasury Ledger</h3>
              <div className="space-y-1.5 max-h-44 overflow-y-auto wc-scroll pr-1 text-xs">
                {[...campaign.ledger]
                  .reverse()
                  .slice(0, 16)
                  .map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                      <div className="min-w-0 pr-2">
                        <div className="text-slate-200 truncate">{tx.description}</div>
                        <div className="text-[10px] text-slate-500">
                          Day {tx.day}, Month {tx.month}
                        </div>
                      </div>
                      <span className={`tabular-nums font-semibold shrink-0 ${tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tx.amount >= 0 ? '+' : ''}
                        {tx.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </>
        )}

        {/* ================= GOVERNMENT & PRESIDENTIAL CABINET ================= */}
        {activeDrawer === 'government' && (
          <>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3.5">
              <LeaderPortrait
                name={campaign.leader.name}
                title={campaign.leader.title}
                eraId={campaign.eraId}
                flag={campaign.flag}
                className="w-16 h-16 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <FlagBadge flag={campaign.flag} className="w-7 h-5 shrink-0" />
                  <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider truncate">
                    {campaign.leader.title}
                  </span>
                </div>
                <div className="text-base font-bold text-white mt-0.5">{campaign.leader.name}</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{campaign.leader.biography}</p>
              </div>
            </div>

            {/* Active Presidential Cabinet Decision */}
            {campaign.activeDecision && (
              <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/45 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5" /> Presidential Cabinet Decision Required
                  </span>
                  <span className="text-[10px] text-slate-400">{campaign.activeDecision.eraContext}</span>
                </div>
                <div className="text-sm font-semibold text-white">{campaign.activeDecision.title}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{campaign.activeDecision.prompt}</p>
                <div className="space-y-2">
                  {campaign.activeDecision.options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => dispatchResolveDecision(opt.id)}
                      className="w-full p-3 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-800 hover:border-amber-400/60 text-left space-y-1 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{opt.label}</span>
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[10px] font-semibold text-sky-300 shrink-0">
                          IR: {opt.irTheory}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{opt.summary}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Executive Laws: Tax Rate, Mobilization Law, Foreign Policy Posture */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Presidential Executive Laws &amp; Doctrine
              </h3>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-200 font-medium">National Tax Rate</span>
                  <span className="font-bold text-amber-300 tabular-nums">
                    {campaign.taxRate}% ({campaign.taxRate > 28 ? 'High Fiscal Extraction' : campaign.taxRate < 18 ? 'Pro-Growth Relief' : 'Balanced'})
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={45}
                  step={1}
                  value={campaign.taxRate}
                  onChange={(e) => dispatchSetTaxRate(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-slate-200 font-medium">Mobilization Law</div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'volunteer', label: 'Volunteer Force' },
                      { id: 'partial_conscription', label: 'Partial Draft' },
                      { id: 'war_economy', label: 'War Economy' },
                    ] as Array<{ id: MobilizationLaw; label: string }>
                  ).map((law) => (
                    <button
                      key={law.id}
                      onClick={() => dispatchSetMobilizationLaw(law.id)}
                      className={`py-2 px-2 rounded-lg font-semibold border cursor-pointer ${
                        campaign.mobilizationLaw === law.id
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {law.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-slate-200 font-medium">International Relations Doctrine</div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'realpolitik', label: 'Realpolitik (Realism)' },
                      { id: 'liberal_institutionalism', label: 'Liberal Institutionalism' },
                      { id: 'collective_security', label: 'Collective Security' },
                      { id: 'mercantilism', label: 'Economic Mercantilism' },
                    ] as Array<{ id: ForeignPolicyPosture; label: string }>
                  ).map((posture) => (
                    <button
                      key={posture.id}
                      onClick={() => dispatchSetForeignPosture(posture.id)}
                      className={`py-2 px-2.5 rounded-lg font-semibold border text-left cursor-pointer ${
                        campaign.foreignPolicyPosture === posture.id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {posture.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                11 Executive Departments &amp; Minister Automation
              </h3>
              {campaign.departments.map((dept) => (
                <div key={dept.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">{dept.label}</div>
                      <div className="text-[11px] text-slate-400">{dept.ministerName}</div>
                    </div>
                    <button
                      onClick={() => dispatchToggleMinisterAuto(dept.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        dept.autoManage
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {dept.autoManage ? 'Minister Auto: ON' : 'Manual Control'}
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={50}
                      max={150}
                      step={5}
                      disabled={dept.autoManage}
                      value={dept.budgetLevel}
                      onChange={(e) => dispatchDepartmentBudget(dept.id, Number(e.target.value))}
                      className="flex-1 accent-amber-400 disabled:opacity-50 cursor-pointer"
                    />
                    <span className="w-12 text-right text-xs font-semibold text-amber-300 tabular-nums">
                      {dept.budgetLevel}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">National Edicts &amp; Policies</h3>
              {campaign.policies.map((pol) => (
                <div key={pol.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-white">{pol.name}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{pol.description}</p>
                    <div className="text-[11px] text-amber-300 mt-1">
                      {pol.effectSummary} · {pol.monthlyCost} {campaign.currencyCode}/mo
                    </div>
                  </div>
                  <button
                    onClick={() => dispatchTogglePolicy(pol.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                      pol.active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {pol.active ? 'Enacted' : 'Enact'}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ================= TECHNOLOGY TREE ================= */}
        {activeDrawer === 'tech' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs flex items-center justify-between">
              <span className="text-slate-300">
                Research Output: <strong className="text-sky-300">+{campaign.resources.researchPoints.produced}/cycle</strong>
              </span>
              <span className="text-slate-400 tabular-nums">
                Active Progress: {Math.round(campaign.tech.activeProgress)}%
              </span>
            </div>

            {TECH_TREE.map((tech) => {
              const unlocked = campaign.tech.unlockedIds.includes(tech.id);
              const active = campaign.tech.activeTechId === tech.id;
              return (
                <div
                  key={tech.id}
                  className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                    unlocked
                      ? 'bg-emerald-950/25 border-emerald-500/40'
                      : active
                        ? 'bg-sky-950/30 border-sky-400'
                        : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-amber-300">
                      {tech.category} · Cost {tech.researchCost} RP
                    </div>
                    <div className="text-xs font-bold text-white">{tech.name}</div>
                    <div className="text-[11px] text-slate-300">{tech.bonusSummary}</div>
                  </div>
                  {unlocked ? (
                    <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Unlocked
                    </span>
                  ) : (
                    <button
                      onClick={() => dispatchStartResearch(tech.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                        active ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {active ? `Researching (${Math.round(campaign.tech.activeProgress)}%)` : 'Research'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ================= DIPLOMACY, WARFARE & WORLD SUMMITS ================= */}
        {activeDrawer === 'diplomacy' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              <button
                onClick={() => setDiplomacyTab('bilateral')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  diplomacyTab === 'bilateral' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Bilateral Treaties &amp; War ({campaign.diplomacy.length})
              </button>
              <button
                onClick={() => setDiplomacyTab('summits')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  diplomacyTab === 'summits' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {campaign.worldOrg.orgName}
              </button>
            </div>

            {diplomacyTab === 'summits' ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-slate-900 border border-sky-500/35 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-sky-300 uppercase tracking-wider">
                      Multilateral Assembly
                    </div>
                    <div className="text-sm font-semibold text-white">{campaign.worldOrg.orgName}</div>
                    <div className="text-[11px] text-slate-400">
                      Members: {campaign.worldOrg.memberCount} Sovereign Polities · Doctrine:{' '}
                      <span className="capitalize text-slate-200">{campaign.foreignPolicyPosture.replace('_', ' ')}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Diplomatic Standing</div>
                    <div className="text-lg font-bold text-sky-300 tabular-nums">{campaign.worldOrg.reputation}/100</div>
                  </div>
                </div>

                {campaign.worldOrg.resolutions.map((res) => (
                  <div key={res.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white">{res.title}</span>
                          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-semibold text-sky-300">
                            IR: {res.irTheory}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1">{res.summary}</p>
                        <div className="text-[11px] text-amber-300 mt-1">{res.effectSummary}</div>
                      </div>
                    </div>

                    {res.status === 'open' ? (
                      <button
                        onClick={() => dispatchProposeResolution(res.id)}
                        className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Propose &amp; Call Assembly Vote
                      </button>
                    ) : (
                      <div
                        className={`text-xs font-semibold ${
                          res.status === 'passed' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {res.status === 'passed' ? 'PASSED' : 'REJECTED'} ({res.votesFor} For – {res.votesAgainst} Against)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {campaign.diplomacy.map((rel) => {
                  const activeWar = activeWars.find(
                    (w) =>
                      w.enemyId === rel.id ||
                      w.enemyName === rel.name ||
                      (w.alliedEnemyIds ?? []).includes(rel.id)
                  );
                  const aiNode = campaign.aiNations.find((a) => a.id === rel.id);
                  const cb = casusBelliMap[rel.id] ?? CASUS_BELLI_OPTIONS[0];
                  return (
                    <div
                      key={rel.id}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        rel.atWar || activeWar
                          ? 'bg-rose-950/25 border-rose-500/50'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-white flex items-center gap-2 flex-wrap">
                            <span>{rel.name}</span>
                            {(rel.atWar || activeWar) && (
                              <span className="px-2 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold">
                                AT WAR
                              </span>
                            )}
                            {aiNode?.coalitionId && (
                              <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[10px] font-semibold uppercase">
                                {aiNode.coalitionId.replace('_', ' ')}
                              </span>
                            )}
                            {rel.sanctioned && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-semibold">
                                SANCTIONED
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {rel.government} · Treaty:{' '}
                            <span className="text-amber-300 capitalize">{rel.treaty.replace('_', ' ')}</span>
                            {rel.tradeValue > 0 ? ` · Trade +${rel.tradeValue}/cycle` : ''}
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            rel.relation >= 35 ? 'text-emerald-400' : rel.relation >= 0 ? 'text-sky-300' : 'text-rose-400'
                          }`}
                        >
                          {rel.relation >= 0 ? `+${rel.relation}` : rel.relation}
                        </span>
                      </div>

                      {activeWar ? (
                        <div className="p-3 rounded-lg bg-slate-950/80 border border-rose-500/35 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-rose-200 font-semibold">
                              Casus Belli: {activeWar.casusBelli}
                            </span>
                            <span className="font-bold text-amber-300 tabular-nums">
                              War Score: {activeWar.playerWarScore >= 0 ? `+${activeWar.playerWarScore}` : activeWar.playerWarScore}
                            </span>
                          </div>
                          {(activeWar.alliedEnemyIds?.length ?? 0) > 0 && (
                            <div className="text-[11px] text-rose-300">
                              Coalition Co-belligerents:{' '}
                              {activeWar.alliedEnemyIds!
                                .map((id) => campaign.aiNations.find((a) => a.id === id)?.name ?? id)
                                .join(', ')}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            Casualties — Friendly: {activeWar.playerCasualties.toLocaleString()} · Enemy: {activeWar.enemyCasualties.toLocaleString()}
                          </div>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              onClick={() => dispatchNegotiatePeace(activeWar.enemyId, 'white_peace')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                            >
                              White Peace
                            </button>
                            <button
                              onClick={() => dispatchNegotiatePeace(activeWar.enemyId, 'annex_occupied')}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold cursor-pointer"
                            >
                              Annex Occupied (+15 WS)
                            </button>
                            <button
                              onClick={() => dispatchNegotiatePeace(activeWar.enemyId, 'reparations')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 cursor-pointer"
                            >
                              Demand Reparations (+10 WS)
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              onClick={() => dispatchDiplomacy(rel.id, 'send_envoy')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                            >
                              Envoy (50)
                            </button>
                            <button
                              onClick={() => dispatchDiplomacy(rel.id, 'foreign_aid')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                            >
                              Aid (140)
                            </button>
                            <button
                              onClick={() => dispatchDiplomacy(rel.id, 'non_aggression')}
                              disabled={rel.treaty !== 'none'}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-200 disabled:opacity-40 cursor-pointer"
                            >
                              Non-Aggression
                            </button>
                            <button
                              onClick={() => dispatchDiplomacy(rel.id, 'trade_pact')}
                              disabled={rel.treaty === 'trade_pact' || rel.treaty === 'alliance'}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-xs text-sky-200 disabled:opacity-40 cursor-pointer"
                            >
                              Trade Pact
                            </button>
                            <button
                              onClick={() => dispatchDiplomacy(rel.id, 'alliance')}
                              disabled={rel.treaty === 'alliance'}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs text-emerald-200 disabled:opacity-40 cursor-pointer"
                            >
                              Alliance
                            </button>
                            <button
                              onClick={() => dispatchImposeSanctions(rel.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>{rel.sanctioned ? 'Lift Sanctions' : 'Sanctions'}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2 pt-1 border-t border-slate-800/70">
                            <select
                              value={cb}
                              onChange={(e) => setCasusBelliMap((m) => ({ ...m, [rel.id]: e.target.value }))}
                              className="flex-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-slate-200"
                            >
                              {CASUS_BELLI_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => dispatchDeclareWar(rel.id, cb)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>Declare War</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= AI WORLD POWERS & TERRITORY LEDGER ================= */}
        {activeDrawer === 'world_map' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-emerald-300">
                  Your Controlled Provinces ({playerTerritories.length})
                </div>
                <button
                  onClick={() => navigate('WORLD_EXPLORER')}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-sky-300 cursor-pointer"
                >
                  Open Real-World Explorer
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {playerTerritories.map((pt) => (
                  <button
                    key={pt.id}
                    onClick={() => {
                      selectTerritory(pt.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-400 text-left text-xs cursor-pointer"
                  >
                    <div className="font-semibold text-white">{pt.capital} · {pt.name}</div>
                    <div className="text-[11px] text-slate-400">
                      Infra L{pt.infrastructureLevel} · Ind L{pt.industryLevel} · Supply {pt.supplyScore}%
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Active AI Nations (Non-Cheating Economic Simulation)
              </h3>
              {campaign.aiNations.slice(0, 12).map((ai) => (
                <div key={ai.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: ai.color }} />
                    <div>
                      <div className="font-semibold text-white">{ai.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {ai.government} · Focus: {ai.strategyFocus}
                      </div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums text-[11px] text-slate-300">
                    <div>Treasury: {ai.treasury.toLocaleString()}</div>
                    <div className="text-amber-300">GDP Score: {ai.gdpScore}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= MILITARY & THEATER COMMAND ================= */}
        {activeDrawer === 'military' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Force Readiness</div>
                <div className="text-xl font-bold text-amber-300 tabular-nums mt-0.5">
                  {Math.round(campaign.military.readiness)}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-slate-400">National Security</div>
                <div className="text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                  {Math.round(campaign.military.nationalSecurity)}%
                </div>
              </div>
            </div>

            {/* Active Wars Summary */}
            {activeWars.length > 0 && (
              <div className="p-4 rounded-xl bg-rose-950/25 border border-rose-500/45 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                  Active Wars ({activeWars.length})
                </div>
                {activeWars.map((w) => (
                  <div key={w.id} className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-white">{w.enemyName}</div>
                      <div className="text-[11px] text-slate-400">
                        {w.casusBelli} · Started {w.startedYearLabel}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-amber-300 tabular-nums">
                        WS {w.playerWarScore >= 0 ? `+${w.playerWarScore}` : w.playerWarScore}
                      </div>
                      <button
                        onClick={() => dispatchNegotiatePeace(w.enemyId, 'white_peace')}
                        className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                      >
                        Offer Peace
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Frontline & Battle Plan Orders */}
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Theater Battle Plans &amp; Frontlines ({campaign.battlePlans.length})
                </h3>
                {campaign.battlePlans.some((b) => b.ownerId === 'player') && (
                  <button
                    onClick={dispatchClearBattlePlans}
                    className="text-[11px] text-rose-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear Player Plans
                  </button>
                )}
              </div>
              {campaign.battlePlans.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Switch to the 2D Strategic Map and select <strong>Draw Attack Arrow</strong> or <strong>Defense Line</strong> to draw WWII-style military battle plans.
                </p>
              ) : (
                <div className="space-y-2">
                  {campaign.battlePlans.map((bp) => (
                    <div key={bp.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className={bp.ownerId === 'player' ? 'font-semibold text-orange-300' : 'font-semibold text-rose-400'}>
                          {bp.ownerId === 'player' ? 'Player Op:' : 'Enemy Invasion:'} {bp.label}
                        </span>
                        {bp.ownerId === 'player' && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => dispatchToggleBattlePlan(bp.id)}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                              title={bp.active ? 'Pause operation' : 'Resume operation'}
                            >
                              {bp.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            </button>
                            <button
                              onClick={() => dispatchRemoveBattlePlan(bp.id)}
                              className="p-1 rounded bg-slate-800 hover:bg-rose-900 text-rose-300 cursor-pointer"
                              title="Cancel operation"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>
                          {bp.assignedDivisions} Div
                          {(bp.assignedFleets ?? 0) > 0 ? ` · ${bp.assignedFleets} Fleets` : ''}
                          {(bp.assignedAir ?? 0) > 0 ? ` · ${bp.assignedAir} Air` : ''} · Posture:{' '}
                          <span className="capitalize text-slate-200">{bp.posture}</span>
                        </span>
                        <span className="text-amber-300 font-semibold">{Math.round(bp.progress)}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${bp.ownerId === 'player' ? 'bg-orange-400' : 'bg-rose-500'}`}
                          style={{ width: `${Math.min(100, Math.round(bp.progress))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {playerCoastalPorts.length >= 2 && (
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <Ship className="w-4 h-4" /> Coastal Fleet Relocation
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <select
                    value={effectiveFleetFrom}
                    onChange={(e) => setFleetFromId(e.target.value)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {playerCoastalPorts.map((p) => (
                      <option key={p.id} value={p.id}>
                        From: {p.capital} ({p.navalFleets} Fleets)
                      </option>
                    ))}
                  </select>
                  <select
                    value={effectiveFleetTo}
                    onChange={(e) => setFleetToId(e.target.value)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {playerCoastalPorts
                      .filter((p) => p.id !== effectiveFleetFrom)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          To: {p.capital} ({p.navalFleets} Fleets)
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  disabled={!effectiveFleetFrom || !effectiveFleetTo}
                  onClick={() => dispatchRedeployForce(effectiveFleetFrom, effectiveFleetTo, 'navy', 1)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-45"
                >
                  Transfer 1 Naval Squadron
                </button>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" /> Ground Divisions &amp; Elite Regulars
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    Total Deployed: {campaign.military.armyStrength} ({totalTrainedElites} Trained Elites · 2.4x combat power)
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => dispatchMilitary('army', -2)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    -2
                  </button>
                  <button
                    onClick={() => dispatchMilitary('army', 2)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    Recruit +2 (90)
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                <span className="text-slate-300">
                  Drill raw levies into Trained Elite Divisions (outfight untrained mobs 2.4-to-1).
                </span>
                <button
                  onClick={() => dispatchTrainForces(activeTrainTargetId, 2)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-semibold cursor-pointer"
                >
                  Train Elites +2 (110 {campaign.currencyCode})
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Naval Fleets</div>
                <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  Total Deployed: {campaign.military.navyStrength} squadrons
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => dispatchMilitary('navy', -2)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  -2
                </button>
                <button
                  onClick={() => dispatchMilitary('navy', 2)}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-xs font-semibold text-slate-950 cursor-pointer"
                >
                  Commission +2 (130)
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Air Defence &amp; Aviation</div>
                {campaign.military.airForceStrength === null ? (
                  <div className="text-xs text-amber-300/90 mt-0.5">
                    Unavailable in {campaign.eraLabel} ({campaign.yearLabel}) — aviation is era-locked until 20th-century tech.
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    Total Deployed: {campaign.military.airForceStrength} air wings
                  </div>
                )}
              </div>
              {campaign.military.airForceStrength !== null && (
                <div className="flex gap-2">
                  <button
                    onClick={() => dispatchMilitary('air', -2)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    -2
                  </button>
                  <button
                    onClick={() => dispatchMilitary('air', 2)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    Deploy +2 (165)
                  </button>
                </div>
              )}
            </div>

            {/* Strategic Nuclear Deterrence Program (No Offensive First-Strike Launch) */}
            <div className="p-4 rounded-xl bg-slate-900 border border-amber-500/35 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                  <Atom className="w-4 h-4 text-amber-400" />
                  <span>Strategic Nuclear Deterrence</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-bold uppercase text-amber-300">
                  No-First-Use Restraint
                </span>
              </div>

              {nuc.status === 'armed' ? (
                <div className="text-xs text-emerald-300 space-y-1">
                  <div className="font-semibold">
                    Strategic Deterrent Active · {nuc.warheads} Standby Warheads
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Doctrine locked to Defensive Deterrence Only: discourages opportunistic AI invasions and boosts Great Power prestige without offensive strikes.
                  </p>
                </div>
              ) : nuc.status === 'researching' ? (
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-sky-300 font-semibold tabular-nums">
                    <span>Atomic Enrichment &amp; Delivery Research</span>
                    <span>{Math.round(nuc.progress)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, Math.round(nuc.progress))}%` }} />
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <p className="text-slate-400 text-[11px]">
                    Requires Year 1945+ (or Aviation &amp; Radar), Treasury &ge; 6,000, 2+ Provinces, and 1+ Province with Industry L6+ &amp; Education L6+.
                  </p>
                  <button
                    disabled={!canStartNuclear}
                    onClick={() => dispatchStartNuclearProgram()}
                    className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Initiate Nuclear Deterrence Program (2,200 {campaign.currencyCode})
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= MISSIONS ================= */}
        {activeDrawer === 'missions' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
              {TIER_LADDER.map((tierName, idx) => {
                const currentIdx = TIER_LADDER.indexOf(campaign.tier);
                const reached = idx <= currentIdx;
                return (
                  <div
                    key={tierName}
                    className={`px-2.5 py-2 rounded-lg border text-center font-medium ${
                      tierName === campaign.tier
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : reached
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    {tierName}
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {campaign.missions.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border ${
                    m.completed ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{m.title}</span>
                    <span className={`text-[11px] font-semibold ${m.completed ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {m.completed ? 'Completed' : `+${m.rewardTreasury} ${campaign.currencyCode}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{m.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= EVENTS & CHRONICLE ================= */}
        {activeDrawer === 'events' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong className="text-amber-300">Documented Historical Facts</strong> are strictly separated from{' '}
                <strong className="text-sky-300">Simulated / Alternate-History Outcomes</strong>.
              </span>
            </div>

            {campaign.events.map((ev) => (
              <div
                key={ev.id}
                className={`p-4 rounded-xl border space-y-1.5 ${
                  ev.isHistoricalFact ? 'bg-amber-950/20 border-amber-500/35' : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`font-semibold uppercase tracking-wider flex items-center gap-1 ${
                      ev.isHistoricalFact ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    {ev.epistemicTag.replace('_', ' ')}
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    Day {ev.day}, Month {ev.month} · {ev.yearLabel}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">{ev.title}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{ev.summary}</p>
                {ev.provenance && (
                  <div className="pt-1 text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                    <span>Source: {ev.provenance.sourceName}</span>
                    <a
                      href={ev.provenance.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-300 hover:underline inline-flex items-center gap-1"
                    >
                      Reference <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
