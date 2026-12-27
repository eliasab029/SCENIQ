import { useEffect, useState } from 'react';

import { store } from '@/data/store';
import type { AnalysisUsage } from '@/features/analysis/claude';
import type { AnalysisRecord } from '@/features/analysis/repository';

/**
 * Cost log: one entry per billed Claude request, kept even when the analysis is deleted.
 * Costs are estimates from the token counts Claude reports and the list prices in claude.ts –
 * the binding balance is the one on platform.claude.com.
 */
export interface UsageEntry {
  id: string;
  createdAt: string;
  analysisId: string;
  kind: 'analysis' | 'songs' | 'captions';
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd?: number;
}

const META_ID = '__meta';
interface UsageMeta {
  id: typeof META_ID;
  backfilled: boolean;
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Older analyses (before the log existed) are added once, from what they stored. */
let backfill: Promise<void> | null = null;
function backfillOnce(): Promise<void> {
  backfill ??= doBackfill().catch(() => {
    backfill = null;
  });
  return backfill;
}
async function doBackfill() {
  const meta = await store.get<UsageMeta>('usage', META_ID);
  if (meta?.backfilled) return;
  const records = await store.list<AnalysisRecord>('analyses');
  for (const r of records) {
    const add = (kind: UsageEntry['kind'], u: AnalysisUsage, createdAt: string) => {
      const id = newId();
      return store.put<UsageEntry>('usage', id, { id, createdAt, analysisId: r.id, kind, ...u });
    };
    if (r.usage) await add('analysis', r.usage, r.createdAt);
    if (r.recommendations?.usage) await add('songs', r.recommendations.usage, r.recommendations.createdAt);
    if (r.captions?.usage) await add('captions', r.captions.usage, r.captions.createdAt);
  }
  await store.put<UsageMeta>('usage', META_ID, { id: META_ID, backfilled: true });
}

export const usageRepository = {
  async log(analysisId: string, kind: UsageEntry['kind'], usage: AnalysisUsage) {
    await backfillOnce();
    const id = newId();
    await store.put<UsageEntry>('usage', id, { id, createdAt: new Date().toISOString(), analysisId, kind, ...usage });
    emit();
  },
  async list(): Promise<UsageEntry[]> {
    await backfillOnce();
    const all = await store.list<UsageEntry | UsageMeta>('usage');
    return (all.filter((e) => e.id !== META_ID) as UsageEntry[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  /** Starts counting from zero (e.g. after topping up). Old analyses are not added again. */
  async clear() {
    await store.clear('usage');
    await store.put<UsageMeta>('usage', META_ID, { id: META_ID, backfilled: true });
    emit();
  },
};

export interface UsageGroup {
  analysisId: string;
  createdAt: string;
  entries: UsageEntry[];
  costUsd: number;
}

export function useUsage() {
  const [entries, setEntries] = useState<UsageEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = () =>
      usageRepository
        .list()
        .then((e) => alive && setEntries(e))
        .catch(() => {})
        .finally(() => alive && setLoading(false));
    load();
    listeners.add(load);
    return () => {
      alive = false;
      listeners.delete(load);
    };
  }, []);

  const totalUsd = entries.reduce((sum, e) => sum + (e.costUsd ?? 0), 0);
  const groups = new Map<string, UsageGroup>();
  for (const e of entries) {
    const g = groups.get(e.analysisId) ?? { analysisId: e.analysisId, createdAt: e.createdAt, entries: [], costUsd: 0 };
    g.entries.push(e);
    g.costUsd += e.costUsd ?? 0;
    if (e.createdAt < g.createdAt) g.createdAt = e.createdAt;
    groups.set(e.analysisId, g);
  }
  return {
    entries,
    loading,
    totalUsd,
    groups: [...groups.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}
