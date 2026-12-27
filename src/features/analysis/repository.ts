import { useCallback, useEffect, useState } from 'react';

import { store } from '@/data/store';
import type { CaptionSet } from '@/features/captions/types';
import type { EffectId } from '@/features/effects/effects';
import type { RecommendationSet } from '@/features/music/types';

import type { AnalysisUsage } from './claude';
import type { ImageAnalysis } from './types';

/** One saved analysis – what the history shows and what Phase 5 recommends from. */
export interface AnalysisRecord {
  id: string;
  /** ISO timestamp */
  createdAt: string;
  /** Small JPEG data URI */
  thumbnail: string;
  /** width / height of the photo */
  aspect: number;
  effect: EffectId | null;
  context: string;
  analysis: ImageAnalysis;
  /** The user corrected the AI result */
  edited: boolean;
  usage: AnalysisUsage;
  /** Latest song recommendations for this photo (Phase 5) */
  recommendations?: RecommendationSet;
  /** Part of a story series analysed together (added 27.12.) */
  series?: { id: string; index: number; count: number };
  /** Latest caption suggestions for this photo (added 27.12.) */
  captions?: CaptionSet;
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function newAnalysisId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const analysisRepository = {
  async save(record: AnalysisRecord) {
    await store.put('analyses', record.id, record);
    emit();
  },
  get: (id: string) => store.get<AnalysisRecord>('analyses', id),
  async list(): Promise<AnalysisRecord[]> {
    const all = await store.list<AnalysisRecord>('analyses');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async remove(id: string) {
    await store.remove('analyses', id);
    await store.remove('photos', id).catch(() => {});
    emit();
  },
  async clear() {
    await store.clear('analyses');
    await store.clear('photos').catch(() => {});
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** All saved analyses, newest first. Updates when one is saved or deleted. */
export function useAnalyses(): { records: AnalysisRecord[]; loading: boolean } {
  const [records, setRecords] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    analysisRepository
      .list()
      .then(setRecords)
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    return analysisRepository.subscribe(load);
  }, [load]);

  return { records, loading };
}

/** A single analysis by id. `undefined` while loading, `null` if not found. */
export function useAnalysis(id: string | undefined): AnalysisRecord | null | undefined {
  const [record, setRecord] = useState<AnalysisRecord | null | undefined>(undefined);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const load = () =>
      analysisRepository
        .get(id)
        .then((r) => active && setRecord(r ?? null))
        .catch(() => active && setRecord(null));
    load();
    const unsubscribe = analysisRepository.subscribe(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [id]);

  return id ? record : null;
}

/** All photos of a story series, in order. */
export function useSeries(seriesId: string | undefined): AnalysisRecord[] | undefined {
  const { records, loading } = useAnalyses();
  if (loading) return undefined;
  return records.filter((r) => r.series?.id === seriesId).sort((a, b) => a.series!.index - b.series!.index);
}
