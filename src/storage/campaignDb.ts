import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Difficulty } from '../data/types';
import type { LanguageCode } from '../data/i18n';
import type { CampaignState } from '../sim/types';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  defaultDifficulty: Difficulty;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  instructorEnabled: boolean;
  instructorVoiceEnabled: boolean;
  cameraSpeed: number; // 0.5 .. 2.0
  language: LanguageCode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  defaultDifficulty: 'beginner',
  graphicsQuality: 'high',
  muted: false,
  instructorEnabled: true,
  instructorVoiceEnabled: false,
  cameraSpeed: 1.0,
  language: 'en',
};

interface WorldcraftDB extends DBSchema {
  campaigns: {
    key: string;
    value: CampaignState;
    indexes: { 'by-updated': number };
  };
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = 'worldcraft-campaigns-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<WorldcraftDB>> | null = null;

function getDb(): Promise<IDBPDatabase<WorldcraftDB>> {
  if (!dbPromise) {
    dbPromise = openDB<WorldcraftDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('campaigns')) {
          const store = db.createObjectStore('campaigns', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveCampaign(campaign: CampaignState): Promise<void> {
  const db = await getDb();
  const payload: CampaignState = { ...campaign, updatedAt: Date.now() };
  await db.put('campaigns', payload);
  await db.put('meta', { key: 'lastActiveCampaignId', value: payload.id });
}

export async function loadCampaign(id: string): Promise<CampaignState | undefined> {
  const db = await getDb();
  return db.get('campaigns', id);
}

export async function listCampaigns(): Promise<CampaignState[]> {
  const db = await getDb();
  const all = await db.getAll('campaigns');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getLastActiveCampaign(): Promise<CampaignState | undefined> {
  const db = await getDb();
  const meta = await db.get('meta', 'lastActiveCampaignId');
  if (meta && typeof meta.value === 'string') {
    const found = await db.get('campaigns', meta.value);
    if (found) return found;
  }
  const all = await listCampaigns();
  return all[0];
}

export async function deleteCampaign(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('campaigns', id);
}

export async function saveSettings(settings: GameSettings): Promise<void> {
  try {
    const db = await getDb();
    await db.put('meta', { key: 'settings', value: settings });
  } catch {
    // Fallback gracefully if IndexedDB unavailable in restricted mode
  }
}

export async function loadSettings(): Promise<GameSettings> {
  try {
    const db = await getDb();
    const record = await db.get('meta', 'settings');
    if (record && typeof record.value === 'object' && record.value !== null) {
      return { ...DEFAULT_SETTINGS, ...(record.value as Partial<GameSettings>) };
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_SETTINGS;
}
