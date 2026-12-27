import { useCallback, useEffect, useState } from 'react';

import { store } from '@/data/store';
import type { RecommendedSong } from '@/features/music/types';

import type { FeedbackEntry, FeedbackKind, MusicProfile } from './types';

/**
 * Profile, feedback and favorites – all stored locally in the document store.
 * Every change notifies the hooks so all screens stay in sync.
 */

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const PROFILE_ID = 'me';

export function emptyProfile(): MusicProfile {
  return {
    schemaVersion: 2,
    favoriteGenres: [],
    dislikedGenres: [],
    favoriteArtists: [],
    popularity: 'mixed',
    discovery: 'balanced',
    decades: [],
    languages: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

/** A song saved with the heart. */
export interface FavoriteSong {
  id: string;
  song: RecommendedSong;
  savedAt: string;
}

export const profileRepository = {
  async getProfile(): Promise<MusicProfile | null> {
    const p = await store.get<MusicProfile>('profile', PROFILE_ID);
    return p && p.schemaVersion === 2 ? p : null;
  },
  async saveProfile(profile: MusicProfile) {
    await store.put('profile', PROFILE_ID, { ...profile, updatedAt: new Date().toISOString() });
    emit();
  },
  /** Deletes the profile and everything learned from feedback. Favorites stay. */
  async resetProfile() {
    await store.clear('profile');
    await store.clear('feedback');
    emit();
  },

  listFeedback: () => store.list<FeedbackEntry>('feedback'),
  /** Sets or (kind = null) removes the feedback for a song. */
  async setFeedback(song: Pick<RecommendedSong, 'key' | 'title' | 'artist' | 'genre'>, kind: FeedbackKind | null) {
    if (kind === null) await store.remove('feedback', song.key);
    else
      await store.put<FeedbackEntry>('feedback', song.key, {
        id: song.key,
        title: song.title,
        artist: song.artist,
        genre: song.genre,
        kind,
        createdAt: new Date().toISOString(),
      });
    emit();
  },

  async listFavorites(): Promise<FavoriteSong[]> {
    const all = await store.list<FavoriteSong>('favorites');
    return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  },
  async toggleFavorite(song: RecommendedSong): Promise<boolean> {
    const existing = await store.get<FavoriteSong>('favorites', song.key);
    if (existing) await store.remove('favorites', song.key);
    else await store.put<FavoriteSong>('favorites', song.key, { id: song.key, song, savedAt: new Date().toISOString() });
    emit();
    return !existing;
  },
};

function useStoreValue<T>(load: () => Promise<T>, initial: T): { value: T; loading: boolean } {
  const [value, setValue] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    load()
      .then(setValue)
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    reload();
    return subscribe(reload);
  }, [reload]);
  return { value, loading };
}

/** `profile` is null if the user hasn't set one up yet. */
export function useProfile() {
  const { value, loading } = useStoreValue(profileRepository.getProfile, null as MusicProfile | null);
  return { profile: value, loading };
}

/** Feedback per song key. */
export function useFeedback() {
  const { value, loading } = useStoreValue(profileRepository.listFeedback, [] as FeedbackEntry[]);
  const byKey = new Map(value.map((f) => [f.id, f.kind]));
  return { entries: value, byKey, loading };
}

export function useFavorites() {
  const { value, loading } = useStoreValue(profileRepository.listFavorites, [] as FavoriteSong[]);
  const keys = new Set(value.map((f) => f.id));
  return { favorites: value, keys, loading };
}
