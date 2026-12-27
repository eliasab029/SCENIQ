import { store } from '@/data/store';
import { COLLECTIONS, type Collection } from '@/data/store/types';

/**
 * Backup of everything SYMPIC keeps on this device: analyses (with thumbnails and the sharper
 * photo copies), favourites, feedback, music profile and cost log – as one JSON file.
 * The API key is deliberately NOT included (the file may end up in a cloud or chat).
 */
export const BACKUP_FORMAT = 1;

interface BackupFile {
  app: 'SYMPIC';
  format: number;
  exportedAt: string;
  data: Partial<Record<Collection, { id: string; value: unknown }[]>>;
}

export interface BackupSummary {
  analyses: number;
  favorites: number;
  feedback: number;
  photos: number;
  profile: boolean;
  exportedAt: string;
}

function summarize(data: BackupFile['data'], exportedAt: string): BackupSummary {
  return {
    analyses: data.analyses?.length ?? 0,
    favorites: data.favorites?.length ?? 0,
    feedback: data.feedback?.length ?? 0,
    photos: data.photos?.length ?? 0,
    profile: !!data.profile?.length,
    exportedAt,
  };
}

export async function createBackup(): Promise<{ file: File; summary: BackupSummary }> {
  const data: BackupFile['data'] = {};
  for (const c of COLLECTIONS) data[c] = await store.entries(c);
  const exportedAt = new Date().toISOString();
  const body: BackupFile = { app: 'SYMPIC', format: BACKUP_FORMAT, exportedAt, data };
  const day = exportedAt.slice(0, 10);
  const file = new File([JSON.stringify(body)], `sympic-sicherung-${day}.json`, { type: 'application/json' });
  return { file, summary: summarize(data, exportedAt) };
}

export class BackupError extends Error {}

export function readBackup(text: string): { data: BackupFile['data']; summary: BackupSummary } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('Die Datei ist keine SYMPIC-Sicherung.');
  }
  const b = parsed as Partial<BackupFile>;
  if (!b || b.app !== 'SYMPIC' || typeof b.data !== 'object' || !b.data)
    throw new BackupError('Die Datei ist keine SYMPIC-Sicherung.');
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT)
    throw new BackupError('Diese Sicherung stammt aus einer neueren App-Version.');
  const data: BackupFile['data'] = {};
  for (const c of COLLECTIONS) {
    const list = (b.data as Record<string, unknown>)[c];
    if (!Array.isArray(list)) continue;
    data[c] = list.filter(
      (e): e is { id: string; value: unknown } =>
        !!e && typeof e === 'object' && typeof (e as { id?: unknown }).id === 'string' && 'value' in e,
    );
  }
  return { data, summary: summarize(data, typeof b.exportedAt === 'string' ? b.exportedAt : '') };
}

/** Adds everything from the backup; entries with the same id are replaced, nothing is deleted. */
export async function restoreBackup(data: BackupFile['data']): Promise<void> {
  for (const c of COLLECTIONS) {
    for (const e of data[c] ?? []) await store.put(c, e.id, e.value);
  }
}
