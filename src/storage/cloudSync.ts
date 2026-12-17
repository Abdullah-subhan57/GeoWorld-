import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { HistoricalScenario } from '../data/types';
import type { LanguageCode } from '../data/i18n';
import { FICTIONAL_TERRITORIES, WORLD_TERRITORIES } from '../data/worldGeo';
import type { CampaignState } from '../sim/types';

export interface CloudCampaignSummary {
  id: string;
  name: string;
  mode: CampaignState['worldMode'];
  era: string;
  currentDateLabel: string;
  playerCountryName: string;
  ownedCount: number;
  score: number;
  updatedAtIso: string;
  state: CampaignState;
}

export interface LearningProgressRecord {
  score: number;
  totalAnswered: number;
  bestPct: number;
  answeredIds: string[];
}

function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `item_${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T, insideArray = false): T {
  if (Array.isArray(value)) {
    const mapped = value
      .filter((item) => item !== undefined)
      .map((item) => {
        if (insideArray && Array.isArray(item)) {
          if (item.length === 2 && typeof item[0] === 'number' && typeof item[1] === 'number') {
            return { lng: item[0], lat: item[1] };
          }
          return { items: stripUndefinedDeep(item, true) };
        }
        return stripUndefinedDeep(item, true);
      });
    return mapped as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v, false);
      }
    }
    return out as T;
  }
  return value;
}

function compactCampaignForCloud(campaign: CampaignState): Record<string, unknown> {
  const compactTerritories = campaign.territories.map(({ polygon: _polygon, ...rest }) => rest);
  const compactBattlePlans = (campaign.battlePlans ?? []).map((bp) => ({
    ...bp,
    waypoints: (bp.waypoints ?? []).map((pt) =>
      Array.isArray(pt) ? { lng: pt[0], lat: pt[1] } : pt
    ),
  }));
  const compacted = {
    ...campaign,
    territories: compactTerritories,
    battlePlans: compactBattlePlans,
    ledger: campaign.ledger.slice(-80),
    events: campaign.events.slice(-40),
  };
  return stripUndefinedDeep(compacted) as Record<string, unknown>;
}

function rehydrateCampaignFromCloud(payload: Record<string, unknown>): CampaignState {
  const polygonMap = new Map<string, [number, number][]>();
  for (const t of WORLD_TERRITORIES) polygonMap.set(t.id, t.polygon);
  for (const t of FICTIONAL_TERRITORIES) polygonMap.set(t.id, t.polygon);

  const raw = payload as unknown as CampaignState;
  const territories = (raw.territories ?? []).map((t) => ({
    ...t,
    trainedDivisions: t.trainedDivisions ?? Math.max(0, Math.floor((t.armyDivisions ?? 0) * 0.45)),
    polygon: t.polygon && t.polygon.length > 0 ? t.polygon : (polygonMap.get(t.id) ?? []),
  }));

  const battlePlans = (raw.battlePlans ?? []).map((bp) => {
    const rawWps = (bp as { waypoints?: unknown[] }).waypoints ?? [];
    const waypoints: Array<[number, number]> = rawWps
      .map((wp) => {
        if (Array.isArray(wp) && wp.length >= 2) {
          return [Number(wp[0]), Number(wp[1])] as [number, number];
        }
        if (wp && typeof wp === 'object') {
          const obj = wp as { lng?: unknown; lat?: unknown };
          return [Number(obj.lng ?? 0), Number(obj.lat ?? 0)] as [number, number];
        }
        return null;
      })
      .filter((pt): pt is [number, number] => Boolean(pt));
    return {
      ...bp,
      waypoints,
    };
  });

  return {
    ...raw,
    territories,
    battlePlans,
    nuclear: raw.nuclear ?? {
      status: 'none',
      progress: 0,
      warheads: 0,
      deterrenceOnly: true,
    },
  };
}

export async function ensureUserProfile(user: User, preferredLanguage: LanguageCode): Promise<void> {
  const userId = sanitizeFirestoreId(user.uid);
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    const existing = await getDoc(ref);
    const displayName = (user.displayName || user.email || 'Commander').slice(0, 100);
    const email = (user.email || '').slice(0, 200);
    const photoUrl = (user.photoURL || '').slice(0, 500);
    if (!existing.exists()) {
      await setDoc(ref, {
        userId,
        displayName,
        email,
        photoUrl,
        preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoUrl,
        preferredLanguage,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCampaignToCloud(userId: string, campaign: CampaignState): Promise<void> {
  const safeUid = sanitizeFirestoreId(userId);
  const campaignId = sanitizeFirestoreId(campaign.id);
  const path = `users/${safeUid}/campaigns/${campaignId}`;
  const ref = doc(db, 'users', safeUid, 'campaigns', campaignId);
  const ownedCount = campaign.territories.filter((t) => t.ownerId === 'player').length;
  const computedScore = Math.max(
    0,
    Math.round(campaign.treasury / 100 + ownedCount * 250 + campaign.population / 1000)
  );
  const payload = compactCampaignForCloud(campaign);

  try {
    const existing = await getDoc(ref);
    const baseData = {
      name: (campaign.slotName || campaign.nationName || 'Imperial Campaign').slice(0, 120),
      era: (campaign.eraLabel || 'Grand Campaign').slice(0, 64),
      currentDateLabel: (campaign.yearLabel || 'Turn 1').slice(0, 64),
      playerCountryName: (campaign.nationName || 'Empire').slice(0, 120),
      ownedCount,
      score: computedScore,
      payload,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        id: campaignId,
        userId: safeUid,
        mode: campaign.worldMode,
        ...baseData,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, baseData);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listCloudCampaigns(userId: string): Promise<CloudCampaignSummary[]> {
  const safeUid = sanitizeFirestoreId(userId);
  const path = `users/${safeUid}/campaigns`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'campaigns'),
      where('userId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const ts = data.updatedAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? 'Campaign'),
        mode: (data.mode as CampaignState['worldMode']) ?? 'historical',
        era: String(data.era ?? ''),
        currentDateLabel: String(data.currentDateLabel ?? ''),
        playerCountryName: String(data.playerCountryName ?? ''),
        ownedCount: Number(data.ownedCount ?? 0),
        score: Number(data.score ?? 0),
        updatedAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
        state: rehydrateCampaignFromCloud((data.payload as Record<string, unknown>) ?? {}),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteCloudCampaign(userId: string, campaignId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(userId);
  const safeCid = sanitizeFirestoreId(campaignId);
  const path = `users/${safeUid}/campaigns/${safeCid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'campaigns', safeCid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCustomScenarioToCloud(
  userId: string,
  scenario: HistoricalScenario,
  baseScenarioId: string
): Promise<void> {
  const safeUid = sanitizeFirestoreId(userId);
  const scenarioId = sanitizeFirestoreId(scenario.id);
  const path = `users/${safeUid}/customScenarios/${scenarioId}`;
  const ref = doc(db, 'users', safeUid, 'customScenarios', scenarioId);
  const payload = stripUndefinedDeep(scenario) as unknown as Record<string, unknown>;
  try {
    const existing = await getDoc(ref);
    const fields = {
      name: scenario.empireName.slice(0, 120),
      era: scenario.eraLabel.slice(0, 64),
      startYear: scenario.year,
      dateLabel: scenario.yearLabel.slice(0, 64),
      leaderName: scenario.leader.name.slice(0, 100),
      leaderTitle: scenario.leader.title.slice(0, 100),
      capital: scenario.capital.slice(0, 80),
      description: scenario.overview.slice(0, 600),
      payload,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        id: scenarioId,
        userId: safeUid,
        baseScenarioId: baseScenarioId.slice(0, 128),
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, fields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listCustomScenariosFromCloud(userId: string): Promise<HistoricalScenario[]> {
  const safeUid = sanitizeFirestoreId(userId);
  const path = `users/${safeUid}/customScenarios`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'customScenarios'),
      where('userId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as { payload?: HistoricalScenario };
      return data.payload as HistoricalScenario;
    }).filter(Boolean);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteCustomScenarioFromCloud(userId: string, scenarioId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(userId);
  const safeSid = sanitizeFirestoreId(scenarioId);
  const path = `users/${safeUid}/customScenarios/${safeSid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'customScenarios', safeSid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveLearningProgressToCloud(
  userId: string,
  progress: LearningProgressRecord
): Promise<void> {
  const safeUid = sanitizeFirestoreId(userId);
  const path = `users/${safeUid}/learning/progress`;
  const ref = doc(db, 'users', safeUid, 'learning', 'progress');
  try {
    await setDoc(ref, {
      userId: safeUid,
      score: Math.max(0, Math.min(500, Math.round(progress.score))),
      totalAnswered: Math.max(0, Math.min(500, Math.round(progress.totalAnswered))),
      bestPct: Math.max(0, Math.min(100, Math.round(progress.bestPct))),
      answeredIds: progress.answeredIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadLearningProgressFromCloud(userId: string): Promise<LearningProgressRecord | null> {
  const safeUid = sanitizeFirestoreId(userId);
  const path = `users/${safeUid}/learning/progress`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'learning', 'progress'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<LearningProgressRecord>;
    return {
      score: Number(data.score ?? 0),
      totalAnswered: Number(data.totalAnswered ?? 0),
      bestPct: Number(data.bestPct ?? 0),
      answeredIds: Array.isArray(data.answeredIds) ? data.answeredIds.map(String) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}
