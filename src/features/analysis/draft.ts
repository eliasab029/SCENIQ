import { useSyncExternalStore } from 'react';

import type { EffectId } from '@/features/effects/effects';

/**
 * In-memory state of the analysis currently being set up (photo → effect → analyze).
 * Kept out of the URL because image URIs can be very long (data URIs on web).
 * Not persisted: a finished analysis is saved via analysis/repository.
 */
export type DraftImage = { uri: string; width: number; height: number };

/** Up to this many photos can be analysed in one go (a story series). */
export const MAX_SERIES_PHOTOS = 5;

export interface AnalysisDraft {
  /** First (or only) photo */
  image: DraftImage | null;
  /** Further photos of a story series (photo 2 … 5); empty for a single photo */
  more: DraftImage[];
  effect: EffectId | null;
  /** Optional occasion typed by the user, e.g. "Geburtstag mit Freunden" */
  context: string;
}

let draft: AnalysisDraft = { image: null, more: [], effect: null, context: '' };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export const draftStore = {
  get: () => draft,
  setImage(image: AnalysisDraft['image']) {
    draft = { ...draft, image, more: [] };
    emit();
  },
  /** Sets all photos at once (first = image, rest = more) */
  setImages(images: DraftImage[]) {
    const list = images.slice(0, MAX_SERIES_PHOTOS);
    draft = { ...draft, image: list[0] ?? null, more: list.slice(1) };
    emit();
  },
  setEffect(effect: EffectId | null) {
    draft = { ...draft, effect };
    emit();
  },
  setContext(context: string) {
    draft = { ...draft, context };
    emit();
  },
  reset() {
    draft = { image: null, more: [], effect: null, context: '' };
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useAnalysisDraft(): AnalysisDraft {
  return useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get);
}

/** All photos of the draft in order */
export function draftImages(d: AnalysisDraft): DraftImage[] {
  return d.image ? [d.image, ...d.more] : [];
}
