import { describe, expect, it } from 'vitest';
import { FICTIONAL_NATIONS } from '../data/fictionalWorld';
import { HISTORICAL_SCENARIOS } from '../data/historicalScenarios';
import { MODERN_COUNTRIES } from '../data/modernCountries';
import { REAL_WORLD_COUNTRIES, resolveCountryOwnership } from '../data/realWorldAtlas';
import { postTransaction, settleMonth } from './economy';
import {
  MAX_SUBSYSTEM_LEVEL,
  createBattlePlan,
  createInitialCampaign,
  declareWar,
  getTerritoryUpgradeCost,
  imposeSanctions,
  investInTerritory,
  negotiatePeace,
  performDiplomaticAction,
  proposeSummitResolution,
  recruitForceInTerritory,
  redeployForce,
  resolveCabinetDecision,
  setTaxRate,
  startNuclearProgram,
  startResearch,
  stepSimulation,
  trainForcesInTerritory,
} from './engine';

describe('IMPERIA Authoritative Map-First Simulation Engine', () => {
  it('initializes Modern, Historical (Ancient vs WWII), and Fictional campaigns with era constraints and epistemic modes', () => {
    const japan = MODERN_COUNTRIES.find((c) => c.id === 'jpn')!;
    const modern = createInitialCampaign({
      slotName: 'Modern Japan',
      difficulty: 'normal',
      modernCountry: japan,
    });
    expect(modern.worldMode).toBe('modern');
    expect(modern.capitalName).toBe('Tokyo');
    expect(modern.military.airForceStrength).not.toBeNull();
    expect(modern.territories.some((t) => t.id === 'terr_japan' && t.ownerId === 'player')).toBe(true);

    const egypt = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_new_kingdom_egypt')!;
    const ancient = createInitialCampaign({
      slotName: 'New Kingdom Egypt',
      difficulty: 'normal',
      historicalScenario: egypt,
      historyPreference: 'historical_accuracy',
    });
    expect(ancient.worldMode).toBe('historical');
    expect(ancient.year).toBe(-1279);
    expect(ancient.military.airForceStrength).toBeNull();
    expect(ancient.territories.find((t) => t.id === ancient.homeTerritoryId)?.airSquadrons).toBeNull();
    expect(ancient.events.some((e) => e.epistemicTag === 'documented_fact')).toBe(true);

    const ww2Uk = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ww2_britain')!;
    const ww2 = createInitialCampaign({
      slotName: 'WWII Britain',
      difficulty: 'expert',
      historicalScenario: ww2Uk,
      historyPreference: 'alternate_history',
      customStartYear: 1940,
    });
    expect(ww2.historyPreference).toBe('alternate_history');
    expect(ww2.military.airForceStrength).not.toBeNull();
    expect(ww2.territories.filter((t) => t.ownerId === 'player').length).toBeGreaterThan(2);

    const valoria = FICTIONAL_NATIONS[0];
    const fictional = createInitialCampaign({
      slotName: 'Valoria Sandbox',
      difficulty: 'beginner',
      fictionalNation: valoria,
    });
    expect(fictional.worldMode).toBe('fictional');
    expect(fictional.territories.every((t) => t.id.startsWith('fic_terr_'))).toBe(true);
    expect(fictional.treasury).toBeGreaterThan(modern.treasury);
  });

  it('enforces historically accurate 1455 CE Ottoman borders (Anatolia + Balkans ONLY, Mamluk Sultanate holds Levant & Egypt)', () => {
    const ottoman1455 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ottoman_1455')!;
    expect(ottoman1455).toBeDefined();

    const state = createInitialCampaign({
      slotName: 'Ottoman 1455',
      difficulty: 'normal',
      historicalScenario: ottoman1455,
      historyPreference: 'historical_accuracy',
    });

    const ownedIds = state.territories.filter((t) => t.ownerId === 'player').map((t) => t.id);
    expect(ownedIds.sort()).toEqual(['terr_anatolia', 'terr_balkans']);

    const levant = state.territories.find((t) => t.id === 'terr_levant')!;
    const egypt = state.territories.find((t) => t.id === 'terr_egypt')!;
    expect(levant.ownerId).not.toBe('player');
    expect(egypt.ownerId).not.toBe('player');
    expect(levant.ownerName).toContain('Mamluk');
    expect(egypt.ownerName).toContain('Mamluk');

    // Verify Natural Earth 177-country realWorldAtlas also distinguishes Turkey vs Egypt/Syria in 1455 CE
    const terrMap = new Map(state.territories.map((t) => [t.id, t]));
    const turkeyFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '792')!;
    const egyptFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '818')!;
    const syriaFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '760')!;

    expect(resolveCountryOwnership(turkeyFeat, state, terrMap).isPlayer).toBe(true);
    expect(resolveCountryOwnership(egyptFeat, state, terrMap).isPlayer).toBe(false);
    expect(resolveCountryOwnership(egyptFeat, state, terrMap).sovereignName).toContain('Mamluk');
    expect(resolveCountryOwnership(syriaFeat, state, terrMap).sovereignName).toContain('Mamluk');
  });

  it('excludes Egypt from 1858 CE British Empire borders before the 1882 intervention', () => {
    const brit1858 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_british_empire')!;
    const state = createInitialCampaign({
      slotName: 'Victorian Britain 1858',
      difficulty: 'normal',
      historicalScenario: brit1858,
    });
    const egypt = state.territories.find((t) => t.id === 'terr_egypt')!;
    expect(egypt.ownerId).not.toBe('player');
  });

  it('supports WWII-style frontline battle plans, war declarations, province capture, and peace treaties', () => {
    const ottoman1455 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ottoman_1455')!;
    let state = createInitialCampaign({
      slotName: 'Warfare Test',
      difficulty: 'beginner',
      historicalScenario: ottoman1455,
    });

    // Reinforce Anatolia and draw a defensive shield on Balkans
    const defRes = createBattlePlan(state, {
      type: 'defensive_frontline',
      fromTerritoryId: 'terr_balkans',
      toTerritoryId: 'terr_balkans',
      waypoints: [
        [21, 41],
        [23, 42],
      ],
    });
    expect(defRes.ok).toBe(true);
    state = defRes.state;
    expect(state.territories.find((t) => t.id === 'terr_balkans')!.frontlineEntrenchment).toBe(1);

    // Recruit extra divisions in Anatolia and draw a strong offensive spearhead arrow into Levant
    const rec = recruitForceInTerritory(state, 'terr_anatolia', 'army', 10);
    expect(rec.ok).toBe(true);
    state = rec.state;

    const levant = state.territories.find((t) => t.id === 'terr_levant')!;
    const enemyId = levant.ownerId;

    const arrowRes = createBattlePlan(state, {
      type: 'offensive_arrow',
      fromTerritoryId: 'terr_anatolia',
      toTerritoryId: 'terr_levant',
      waypoints: [
        [32.8, 39.9],
        [34.5, 36.2],
        [36.3, 33.5],
      ],
      posture: 'blitz',
      assignedDivisions: 18,
    });
    expect(arrowRes.ok).toBe(true);
    state = arrowRes.state;
    expect(state.battlePlans.some((bp) => bp.toTerritoryId === 'terr_levant')).toBe(true);

    // Declare war on enemy and advance ticks until offensive captures Levant
    const warRes = declareWar(state, enemyId, 'Levantine Campaign');
    expect(warRes.ok).toBe(true);
    state = warRes.state;
    expect(state.wars.some((w) => w.active && w.enemyId === enemyId)).toBe(true);

    // Run 25 in-game days (100 ticks) for blitz spearhead arrow to break fortified defenses & capture
    state = stepSimulation(state, 100);
    expect(state.territories.find((t) => t.id === 'terr_levant')!.ownerId).toBe('player');

    const activeWar = state.wars.find((w) => w.active && w.enemyId === enemyId)!;
    expect(activeWar.playerWarScore).toBeGreaterThanOrEqual(15);

    // Negotiate Peace Treaty annexing occupied province
    const peaceRes = negotiatePeace(state, enemyId, 'annex_occupied');
    expect(peaceRes.ok).toBe(true);
    state = peaceRes.state;
    expect(state.wars.some((w) => w.active && w.enemyId === enemyId)).toBe(false);
    expect(state.territories.find((t) => t.id === 'terr_levant')!.deJureOwnerId).toBe('player');
  });

  it('supports IR summits, presidential cabinet decisions, tax rate slider, and sanctions', () => {
    const turkey = MODERN_COUNTRIES.find((c) => c.id === 'tur')!;
    let state = createInitialCampaign({
      slotName: 'IR & Governance Test',
      difficulty: 'normal',
      modernCountry: turkey,
    });

    expect(state.activeDecision).not.toBeNull();
    const decRes = resolveCabinetDecision(state, 'opt_liberalism');
    expect(decRes.ok).toBe(true);
    state = decRes.state;
    expect(state.activeDecision).toBeNull();

    const firstRes = state.worldOrg.resolutions[0];
    const sumRes = proposeSummitResolution(state, firstRes.id);
    expect(sumRes.ok).toBe(true);
    state = sumRes.state;
    expect(state.worldOrg.resolutions[0].status).not.toBe('open');

    const taxed = setTaxRate(state, 34);
    expect(taxed.taxRate).toBe(34);
    expect(taxed.happiness).toBeLessThanOrEqual(state.happiness);

    const partner = taxed.diplomacy[0];
    const sanc = imposeSanctions(taxed, partner.id);
    expect(sanc.ok).toBe(true);
    expect(sanc.state.diplomacy.find((d) => d.id === partner.id)!.sanctioned).toBe(true);
  });

  it('validates direct province investments and completes infrastructure projects over simulation ticks', () => {
    const germany = MODERN_COUNTRIES.find((c) => c.id === 'deu')!;
    let state = createInitialCampaign({
      slotName: 'Germany Test',
      difficulty: 'normal',
      modernCountry: germany,
    });

    const home = state.territories.find((t) => t.id === state.homeTerritoryId)!;
    const initialInfra = home.infrastructureLevel;

    // Cannot invest in foreign territory
    const foreign = state.territories.find((t) => t.ownerId !== 'player')!;
    const foreignRes = investInTerritory(state, foreign.id, 'infrastructure');
    expect(foreignRes.ok).toBe(false);

    // Invest in own territory
    const invRes = investInTerritory(state, home.id, 'infrastructure');
    expect(invRes.ok).toBe(true);
    state = invRes.state;
    expect(state.territories.find((t) => t.id === home.id)!.investmentQueue.length).toBe(1);

    // Step 4 in-game days (4 * 4 = 16 ticks at 6h/tick) to complete ticksRequired: 4 project
    state = stepSimulation(state, 16);
    const updatedHome = state.territories.find((t) => t.id === home.id)!;
    expect(updatedHome.investmentQueue.length).toBe(0);
    expect(updatedHome.infrastructureLevel).toBe(initialInfra + 1);
  });

  it('enforces single-entry treasury ledger accounting and non-double-counting monthly settlement', () => {
    const uk = MODERN_COUNTRIES.find((c) => c.id === 'gbr')!;
    const state = createInitialCampaign({
      slotName: 'Accounting Test',
      difficulty: 'normal',
      modernCountry: uk,
    });

    const opening = state.treasury;
    postTransaction(state, 'tax_income', 'Test provincial tax receipt', 500);
    postTransaction(state, 'military_expense', 'Test garrison upkeep', -120);

    expect(state.treasury).toBe(opening + 380);
    expect(state.ledger.length).toBe(2);

    const treasuryBeforeSettlement = state.treasury;
    const summary = settleMonth(state, state.month, state.year);

    // Settlement must NEVER modify treasury a second time
    expect(state.treasury).toBe(treasuryBeforeSettlement);
    expect(summary.openingBalance).toBe(opening);
    expect(summary.totalIncome).toBe(500);
    expect(summary.totalExpenses).toBe(120);
    expect(summary.netChange).toBe(380);
    expect(summary.closingBalance).toBe(opening + 380);
  });

  it('enforces era-locked aviation, strategic redeployment adjacency, research, and fair AI fiscal parity', () => {
    const rome = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_roman_empire')!;
    let state = createInitialCampaign({
      slotName: 'Rome Strategy',
      difficulty: 'beginner',
      historicalScenario: rome,
    });

    // Pre-aviation era blocks air squadrons
    const airAttempt = recruitForceInTerritory(state, state.homeTerritoryId, 'air', 1);
    expect(airAttempt.ok).toBe(false);

    // Army recruitment succeeds
    const armyRecruit = recruitForceInTerritory(state, state.homeTerritoryId, 'army', 2);
    expect(armyRecruit.ok).toBe(true);
    state = armyRecruit.state;

    // Strategic redeployment across adjacent/sea-linked owned provinces (Italy -> France)
    const italyBefore = state.territories.find((t) => t.id === 'terr_italy')!.armyDivisions;
    const franceBefore = state.territories.find((t) => t.id === 'terr_france')!.armyDivisions;
    const moveRes = redeployForce(state, 'terr_italy', 'terr_france', 'army', 2);
    expect(moveRes.ok).toBe(true);
    state = moveRes.state;
    expect(state.territories.find((t) => t.id === 'terr_italy')!.armyDivisions).toBe(italyBefore - 2);
    expect(state.territories.find((t) => t.id === 'terr_france')!.armyDivisions).toBe(franceBefore + 2);

    // Start research & diplomacy
    const researchTarget = state.tech.activeTechId ?? 'tech_public_medicine';
    const resStart = startResearch(state, researchTarget);
    expect(resStart.ok).toBe(true);
    state = resStart.state;

    const firstPartner = state.diplomacy[0];
    const envoy = performDiplomaticAction(state, firstPartner.id, 'send_envoy');
    expect(envoy.ok).toBe(true);
    state = envoy.state;

    // Step across 30-day month rollover (124 ticks = 31 days)
    const afterRollover = stepSimulation(state, 124);
    expect(afterRollover.month).toBeGreaterThanOrEqual(2);
    expect(afterRollover.monthlySummaries.length).toBeGreaterThanOrEqual(1);
    const firstSummary = afterRollover.monthlySummaries[0];
    expect(firstSummary.closingBalance).toBe(
      firstSummary.openingBalance + firstSummary.totalIncome - firstSummary.totalExpenses
    );

    // Verify AI nations stayed within finite fiscal bounds (no infinite cheat treasuries)
    expect(afterRollover.aiNations.length).toBeGreaterThan(0);
    for (const ai of afterRollover.aiNations) {
      expect(Number.isFinite(ai.treasury)).toBe(true);
    }
  });

  it('produces deterministic simulation outcomes from identical campaign configurations', () => {
    const turkey = MODERN_COUNTRIES.find((c) => c.id === 'tur')!;
    const a = createInitialCampaign({ slotName: 'Replay A', difficulty: 'normal', modernCountry: turkey });
    const b = createInitialCampaign({ slotName: 'Replay B', difficulty: 'normal', modernCountry: turkey });

    const aAfter = stepSimulation(a, 24);
    const bAfter = stepSimulation(b, 24);

    expect(aAfter.treasury).toBe(bAfter.treasury);
    expect(aAfter.population).toBe(bAfter.population);
    expect(aAfter.rngState).toBe(bAfter.rngState);
    expect(aAfter.stability).toBe(bAfter.stability);
  });

  it('keeps captured territories in unified player amber color both while occupied and after annexation', () => {
    const turkey = MODERN_COUNTRIES.find((c) => c.id === 'tur')!;
    let state = createInitialCampaign({
      slotName: 'Unified Conquest Color Test',
      difficulty: 'beginner',
      modernCountry: turkey,
    });

    const anatolia = state.territories.find((t) => t.id === 'terr_anatolia')!;
    const persia = state.territories.find((t) => t.id === 'terr_persia')!;
    const iranId = persia.ownerId;

    // Reinforce Anatolia so offensive arrow captures Iran cleanly
    const rec = recruitForceInTerritory(state, anatolia.id, 'army', 12);
    expect(rec.ok).toBe(true);
    state = rec.state;

    const arrow = createBattlePlan(state, {
      type: 'offensive_arrow',
      fromTerritoryId: anatolia.id,
      toTerritoryId: persia.id,
      waypoints: [
        [anatolia.lng, anatolia.lat],
        [persia.lng, persia.lat],
      ],
      posture: 'blitz',
      assignedDivisions: 14,
    });
    expect(arrow.ok).toBe(true);
    state = arrow.state;

    state = declareWar(state, iranId, 'Persian Front').state;
    state = stepSimulation(state, 100);

    const occupiedPersia = state.territories.find((t) => t.id === 'terr_persia')!;
    expect(occupiedPersia.ownerId).toBe('player');
    expect(occupiedPersia.capturedByPlayer).toBe(true);

    const iranFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '364')!;
    let terrMap = new Map(state.territories.map((t) => [t.id, t]));
    const occupiedOwnership = resolveCountryOwnership(iranFeat, state, terrMap);
    expect(occupiedOwnership.isPlayer).toBe(true);
    expect(occupiedOwnership.fillColor).toBe('#f59e0b');

    // Now sign peace treaty annexing occupied province permanently
    const peace = negotiatePeace(state, iranId, 'annex_occupied');
    expect(peace.ok).toBe(true);
    state = peace.state;

    terrMap = new Map(state.territories.map((t) => [t.id, t]));
    const annexedPersia = terrMap.get('terr_persia')!;
    expect(annexedPersia.deJureOwnerId).toBe('player');
    expect(annexedPersia.capturedByPlayer).toBe(true);

    const annexedOwnership = resolveCountryOwnership(iranFeat, state, terrMap);
    expect(annexedOwnership.isPlayer).toBe(true);
    expect(annexedOwnership.fillColor).toBe('#f59e0b');
    expect(annexedOwnership.strokeColor).toBe('#fde047');
  });

  it('excludes Cyprus, Serbia, and Albania from 1455 CE Ottoman borders in realWorldAtlas', () => {
    const ottoman1455 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ottoman_1455')!;
    const state = createInitialCampaign({
      slotName: 'Ottoman 1455 Border Precision',
      difficulty: 'normal',
      historicalScenario: ottoman1455,
      historyPreference: 'historical_accuracy',
    });

    const terrMap = new Map(state.territories.map((t) => [t.id, t]));
    const turkeyFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '792')!;
    const cyprusFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '196')!;
    const serbiaFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '688')!;
    const albaniaFeat = REAL_WORLD_COUNTRIES.find((c) => c.isoNumeric === '008')!;

    expect(resolveCountryOwnership(turkeyFeat, state, terrMap).isPlayer).toBe(true);
    expect(resolveCountryOwnership(cyprusFeat, state, terrMap).isPlayer).toBe(false);
    expect(resolveCountryOwnership(cyprusFeat, state, terrMap).sovereignName).toContain('Cyprus');
    expect(resolveCountryOwnership(serbiaFeat, state, terrMap).isPlayer).toBe(false);
    expect(resolveCountryOwnership(albaniaFeat, state, terrMap).isPlayer).toBe(false);
  });

  it('repels under-strength offensive arrows with attrition and negative war score', () => {
    const ottoman1455 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ottoman_1455')!;
    let state = createInitialCampaign({
      slotName: 'Offensive Defeat Test',
      difficulty: 'normal',
      historicalScenario: ottoman1455,
    });

    const anatolia = state.territories.find((t) => t.id === 'terr_anatolia')!;
    const levant = state.territories.find((t) => t.id === 'terr_levant')!;
    levant.armyDivisions = 18;
    levant.fortificationLevel = 4;

    const weakArrow = createBattlePlan(state, {
      type: 'offensive_arrow',
      fromTerritoryId: anatolia.id,
      toTerritoryId: levant.id,
      waypoints: [
        [anatolia.lng, anatolia.lat],
        [levant.lng, levant.lat],
      ],
      posture: 'cautious',
      assignedDivisions: 2,
    });
    expect(weakArrow.ok).toBe(true);
    state = weakArrow.state;

    state = declareWar(state, levant.ownerId, 'Under-strength Probe').state;
    state = stepSimulation(state, 16);

    expect(state.territories.find((t) => t.id === 'terr_levant')!.ownerId).not.toBe('player');
    expect(state.battlePlans.some((bp) => bp.toTerritoryId === levant.id)).toBe(false);
    expect(state.wars.find((w) => w.enemyId === levant.ownerId)!.playerWarScore).toBeLessThan(0);
    expect(state.advisorAlerts.some((a) => a.title.includes('Failed'))).toBe(true);
  });

  it('supports naval fleet redeployment across coastal ports and proactive debt & annual report alerts', () => {
    const ottoman1455 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_ottoman_1455')!;
    let state = createInitialCampaign({
      slotName: 'Naval & Proactive Advisor Test',
      difficulty: 'normal',
      historicalScenario: ottoman1455,
    });

    const anatolia = state.territories.find((t) => t.id === 'terr_anatolia')!;
    const balkans = state.territories.find((t) => t.id === 'terr_balkans')!;
    anatolia.navalFleets = Math.max(2, anatolia.navalFleets);
    const balkansBefore = balkans.navalFleets;

    const fleetMove = redeployForce(state, anatolia.id, balkans.id, 'navy', 1);
    expect(fleetMove.ok).toBe(true);
    state = fleetMove.state;
    expect(state.territories.find((t) => t.id === balkans.id)!.navalFleets).toBe(balkansBefore + 1);

    // Trigger debt alert and year rollover annual report
    state.treasury = -150;
    state.month = 12;
    state.day = 30;
    state.hourOfDay = 18;
    const afterYearRollover = stepSimulation(state, 1);

    expect(afterYearRollover.year).toBe(state.year + 1);
    expect(afterYearRollover.advisorAlerts.some((a) => a.title === 'Treasury Debt Crisis')).toBe(true);
    expect(afterYearRollover.advisorAlerts.some((a) => a.title.includes('Annual State Report'))).toBe(true);
  });

  it('supports progressive L10 territory upgrades, Elite Regular training (2.4x combat weight), and coalition escalation', () => {
    const usa1962 = HISTORICAL_SCENARIOS.find((s) => s.id === 'hist_cold_war_1962')!;
    let state = createInitialCampaign({
      slotName: 'L10 & Coalition Test',
      difficulty: 'beginner',
      historicalScenario: usa1962,
    });
    state.treasury = 12000;

    // L10 upgrade cap & progressive scaling
    expect(MAX_SUBSYSTEM_LEVEL).toBe(10);
    const l2Cost = getTerritoryUpgradeCost('industry', 2);
    const l9Cost = getTerritoryUpgradeCost('industry', 9);
    expect(l9Cost).toBeGreaterThan(l2Cost);

    const home = state.territories.find((t) => t.id === state.homeTerritoryId)!;
    home.industryLevel = 9;
    const invToL10 = investInTerritory(state, home.id, 'industry');
    expect(invToL10.ok).toBe(true);
    state = stepSimulation(invToL10.state, 20);
    expect(state.territories.find((t) => t.id === home.id)!.industryLevel).toBe(10);

    // At L10, further upgrades to industry are blocked
    const blockedL11 = investInTerritory(state, home.id, 'industry');
    expect(blockedL11.ok).toBe(false);

    // Train Elite Regulars from untrained levies -> increases trainedDivisions and delivers 2.4x combat weight
    const tHome = state.territories.find((t) => t.id === home.id)!;
    tHome.armyDivisions = Math.max(tHome.armyDivisions, 10);
    tHome.trainedDivisions = 2;
    const treasuryBeforeTrain = state.treasury;
    const trainRes = trainForcesInTerritory(state, home.id, 4);
    expect(trainRes.ok).toBe(true);
    state = trainRes.state;
    expect(state.territories.find((t) => t.id === home.id)!.trainedDivisions).toBe(6);
    expect(state.treasury).toBe(treasuryBeforeTrain - 300);

    // Coalition escalation: declaring war on a coalition member pulls co-belligerents in
    const coalitionAi = state.aiNations.find(
      (a) => a.coalitionId && state.aiNations.some((b) => b.id !== a.id && b.coalitionId === a.coalitionId)
    );
    if (coalitionAi) {
      const warRes = declareWar(state, coalitionAi.id, 'Coalition Escalation Test');
      expect(warRes.ok).toBe(true);
      const war = warRes.state.wars.find((w) => w.active && w.enemyId === coalitionAi.id)!;
      expect((war.alliedEnemyIds ?? []).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('gates the Strategic Nuclear Deterrence Program until industrial, educational, and treasury prerequisites are met', () => {
    const brazil = MODERN_COUNTRIES.find((c) => c.id === 'bra')!;
    let state = createInitialCampaign({
      slotName: 'Nuclear Deterrence Test',
      difficulty: 'normal',
      modernCountry: brazil,
    });

    // Blocked initially (insufficient provinces / Industry L6+ & Education L6+ / treasury)
    const blocked = startNuclearProgram(state);
    expect(blocked.ok).toBe(false);

    // Grant 2 provinces, L6 Industry & Education hub, and >= 6000 treasury
    const owned = state.territories.filter((t) => t.ownerId === 'player');
    if (owned.length < 2) {
      const extra = state.territories.find((t) => t.ownerId !== 'player')!;
      extra.ownerId = 'player';
      extra.ownerName = state.nationName;
    }
    const hub = state.territories.find((t) => t.ownerId === 'player')!;
    hub.industryLevel = 6;
    hub.educationLevel = 6;
    state.treasury = 8000;

    const started = startNuclearProgram(state);
    expect(started.ok).toBe(true);
    expect(started.state.nuclear?.status).toBe('researching');
    expect(started.state.nuclear?.deterrenceOnly).toBe(true);

    // Advance simulation until Nuclear Program completes (progress += 1.6/day = 0.4/tick -> 260 ticks)
    const afterResearch = stepSimulation(started.state, 260);
    expect(afterResearch.nuclear?.status).toBe('armed');
    expect(afterResearch.nuclear?.warheads).toBeGreaterThanOrEqual(2);
    expect(afterResearch.nuclear?.deterrenceOnly).toBe(true);
  });
});
