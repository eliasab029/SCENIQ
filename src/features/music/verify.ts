import { Platform } from 'react-native';

import { normalizeForKey, type VerificationSource } from './types';

/**
 * Confirms that a song suggested by Claude really exists, using free public music databases
 * (no account, no key):
 *   1. iTunes Search API – huge catalog, gives cover art and release year
 *   2. MusicBrainz – open music database, backup if iTunes doesn't find it or is unavailable
 *
 * Returns the song's data as the database knows it, or null if it can't be confirmed.
 */

export interface VerifiedTrack {
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  artworkUrl?: string;
  source: VerificationSource;
}

export interface SongQuery {
  title: string;
  artist: string;
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

/** Drops " - Remastered 2011", "(feat. X)" etc. before comparing. */
const cleanTitle = (t: string) => normalizeForKey(t.split(' - ')[0] ?? t);
const mainArtist = (a: string) => normalizeForKey(a.split(/,|&| x | feat\.| ft\.| und /i)[0] ?? a);

export function titlesMatch(suggested: string, found: string): boolean {
  const a = cleanTitle(suggested);
  const b = cleanTitle(found);
  if (!a || !b) return false;
  return a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `);
}

export function artistsMatch(suggested: string, found: string): boolean {
  const a = mainArtist(suggested);
  const b = normalizeForKey(found);
  if (!a || !b) return false;
  return b === a || b.includes(a) || a.includes(mainArtist(found));
}

/** "Dreams - 2004 Remaster" → "Dreams" (only remaster/version noise, never real title parts). */
export function displayTitle(t: string): string {
  return t
    .replace(/\s+-\s+(\d{4}\s+)?(digital\s+)?remaster(ed)?(\s+\d{4})?(\s+version)?$/i, '')
    .replace(/\s+\((\d{4}\s+)?(digital\s+)?remaster(ed)?(\s+\d{4})?(\s+version)?\)$/i, '')
    .trim();
}

// ---------------------------------------------------------------------------
// iTunes Search API
// ---------------------------------------------------------------------------

interface ItunesTrack {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
}

let itunesMode: 'fetch' | 'jsonp' = 'fetch';

/**
 * Apple allows roughly 20 searches per minute. We stay below that and switch to MusicBrainz
 * instead of risking blocked requests (which would look like "song not found").
 */
const ITUNES_PER_MINUTE = 18;
const itunesCalls: number[] = [];
let itunesBlockedUntil = 0;

function itunesAvailable(): boolean {
  const now = Date.now();
  while (itunesCalls.length && itunesCalls[0] < now - 60_000) itunesCalls.shift();
  return now >= itunesBlockedUntil && itunesCalls.length < ITUNES_PER_MINUTE;
}
let jsonpCounter = 0;

/** JSONP fallback for browsers where the iTunes API sends no CORS headers. */
function jsonp<T>(url: string, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const cb = `__sceniqJsonp${++jsonpCounter}`;
    const script = document.createElement('script');
    const w = window as unknown as Record<string, unknown>;
    const cleanup = () => {
      clearTimeout(timer);
      delete w[cb];
      script.remove();
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Zeitüberschreitung bei der Musikdatenbank.'));
    }, 10_000);
    w[cb] = (data: T) => {
      cleanup();
      resolve(data);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error('Musikdatenbank nicht erreichbar.'));
    };
    signal?.addEventListener('abort', onAbort);
    script.src = `${url}&callback=${cb}`;
    document.head.appendChild(script);
  });
}

async function itunesSearch(term: string, signal?: AbortSignal): Promise<ItunesTrack[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=10&country=DE`;
  itunesCalls.push(Date.now());
  if (itunesMode === 'fetch') {
    try {
      const res = await fetch(url, { signal });
      if (res.status === 403 || res.status === 429) itunesBlockedUntil = Date.now() + 60_000;
      if (!res.ok) throw new Error(`iTunes ${res.status}`);
      const data = (await res.json()) as { results?: ItunesTrack[] };
      return data.results ?? [];
    } catch (e) {
      if (signal?.aborted) throw e;
      // A TypeError in the browser usually means CORS → switch to JSONP for this session.
      if (Platform.OS === 'web' && e instanceof TypeError) itunesMode = 'jsonp';
      else throw e;
    }
  }
  const data = await jsonp<{ results?: ItunesTrack[] }>(url, signal);
  return data.results ?? [];
}

async function verifyWithItunes(q: SongQuery, signal?: AbortSignal): Promise<VerifiedTrack | null> {
  const results = await itunesSearch(`${q.artist} ${q.title}`, signal);
  const hit = results.find(
    (r) => r.trackName && r.artistName && titlesMatch(q.title, r.trackName) && artistsMatch(q.artist, r.artistName),
  );
  if (!hit?.trackName || !hit.artistName) return null;
  const year = hit.releaseDate ? Number(hit.releaseDate.slice(0, 4)) : undefined;
  return {
    title: displayTitle(hit.trackName),
    artist: hit.artistName,
    album: hit.collectionName,
    year: year && Number.isFinite(year) ? year : undefined,
    genre: hit.primaryGenreName,
    // 100px is the documented size; the same URL pattern serves larger sizes.
    artworkUrl: hit.artworkUrl100?.replace('100x100bb', '300x300bb'),
    source: 'itunes',
  };
}

// ---------------------------------------------------------------------------
// MusicBrainz (max. 1 request per second, see their API rules)
// ---------------------------------------------------------------------------

interface MbRecording {
  title?: string;
  'artist-credit'?: { name?: string; joinphrase?: string }[];
  'first-release-date'?: string;
  releases?: { title?: string; 'release-group'?: { id?: string } }[];
}

let mbQueue: Promise<unknown> = Promise.resolve();
let mbLast = 0;

function mbThrottled<T>(task: () => Promise<T>): Promise<T> {
  const run = mbQueue.then(async () => {
    const wait = mbLast + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    mbLast = Date.now();
    return task();
  });
  mbQueue = run.catch(() => {});
  return run;
}

const luceneEscape = (s: string) => s.replace(/([+\-!(){}[\]^"~*?:\\/]|&&|\|\|)/g, '\\$1');

async function verifyWithMusicBrainz(q: SongQuery, signal?: AbortSignal): Promise<VerifiedTrack | null> {
  const query = `recording:"${luceneEscape(q.title)}" AND artist:"${luceneEscape(q.artist)}"`;
  const url = `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(query)}&fmt=json&limit=8`;
  const data = await mbThrottled(async () => {
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
    return (await res.json()) as { recordings?: MbRecording[] };
  });
  for (const r of data.recordings ?? []) {
    const artist = (r['artist-credit'] ?? []).map((c) => `${c.name ?? ''}${c.joinphrase ?? ''}`).join('').trim();
    if (!r.title || !artist || !titlesMatch(q.title, r.title) || !artistsMatch(q.artist, artist)) continue;
    const release = r.releases?.[0];
    const rgId = release?.['release-group']?.id;
    const year = r['first-release-date'] ? Number(r['first-release-date'].slice(0, 4)) : undefined;
    return {
      title: displayTitle(r.title),
      artist,
      album: release?.title,
      year: year && Number.isFinite(year) ? year : undefined,
      artworkUrl: rgId ? `https://coverartarchive.org/release-group/${rgId}/front-250` : undefined,
      source: 'musicbrainz',
    };
  }
  return null;
}

// ---------------------------------------------------------------------------

/**
 * found = confirmed · not_found = a database answered and doesn't know the song ·
 * unchecked = no database could be asked (offline, rate limit) – says nothing about the song.
 */
export type VerifyResult =
  | { status: 'found'; track: VerifiedTrack }
  | { status: 'not_found' }
  | { status: 'unchecked' };

export interface VerifyOptions {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

async function verifyOne(q: SongQuery, signal?: AbortSignal): Promise<VerifyResult> {
  let answered = false;
  if (itunesAvailable()) {
    try {
      const t = await verifyWithItunes(q, signal);
      if (t) return { status: 'found', track: t };
      answered = true;
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  try {
    const t = await verifyWithMusicBrainz(q, signal);
    if (t) return { status: 'found', track: t };
    answered = true;
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  return answered ? { status: 'not_found' } : { status: 'unchecked' };
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

/**
 * Verifies all queries (iTunes 2 at a time within its rate limit, MusicBrainz as backup).
 * Songs that could not be checked at all are retried once after a short pause.
 * Result array has the same order as the input.
 */
export async function verifySongs(queries: SongQuery[], { signal, onProgress }: VerifyOptions = {}) {
  const results: VerifyResult[] = new Array(queries.length).fill({ status: 'unchecked' });
  let done = 0;
  let next = 0;

  async function worker() {
    while (next < queries.length) {
      const i = next++;
      results[i] = await verifyOne(queries[i], signal);
      onProgress?.(++done, queries.length);
    }
  }
  await Promise.all([worker(), worker()]);

  const retry = results.flatMap((r, i) => (r.status === 'unchecked' ? [i] : []));
  if (retry.length) {
    await sleep(2500, signal);
    for (const i of retry) results[i] = await verifyOne(queries[i], signal);
  }
  return results;
}
