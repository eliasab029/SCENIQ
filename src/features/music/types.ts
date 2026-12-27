import type { AnalysisUsage } from '@/features/analysis/claude';

/**
 * Song recommendations (Phase 5).
 *
 * Claude suggests songs from everything it knows; SYMPIC then looks every suggestion up in a public
 * music database (iTunes Search, MusicBrainz as backup). Only songs found there are shown, with the
 * title, artist, year and cover from the database – so no invented songs reach the user.
 */

/** The five recommendation approaches. */
export type Approach = 'perfect' | 'aesthetic' | 'emotional' | 'unexpected' | 'hidden_gem';

export const APPROACHES: Record<Approach, { label: string; hint: string }> = {
  perfect: { label: 'Perfekter Match', hint: 'Passt zu Bild, Wirkung und Geschmack' },
  aesthetic: { label: 'Ästhetischer Match', hint: 'Passt zum Look des Fotos' },
  emotional: { label: 'Emotionaler Match', hint: 'Passt zum Gefühl des Moments' },
  unexpected: { label: 'Unerwarteter Match', hint: 'Bewusster Kontrast, der trotzdem funktioniert' },
  hidden_gem: { label: 'Geheimtipp', hint: 'Weniger bekannt, aber genau dein Ding' },
};

export const APPROACH_IDS = Object.keys(APPROACHES) as Approach[];

/** Which part of the song to use in the story (Instagram lets you pick the excerpt). */
export type SongSection = 'intro' | 'verse' | 'pre_chorus' | 'chorus' | 'bridge' | 'drop' | 'outro';
export const SONG_SECTIONS: Record<SongSection, string> = {
  intro: 'Intro',
  verse: 'Strophe',
  pre_chorus: 'Vor dem Refrain',
  chorus: 'Refrain',
  bridge: 'Bridge',
  drop: 'Drop',
  outro: 'Outro',
};
export const SONG_SECTION_IDS = Object.keys(SONG_SECTIONS) as SongSection[];

export type VerificationSource = 'itunes' | 'deezer' | 'musicbrainz';

export interface RecommendedSong {
  /** Stable key from artist + title, used for feedback and favorites */
  key: string;
  /** From the music database */
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  artworkUrl?: string;
  /** Where the song was confirmed */
  source: VerificationSource;
  /** Claude's part */
  approach: Approach;
  reason: string;
  /** Suggested excerpt for the story (added 27.12.; older sets lack it) */
  section?: SongSection;
  sectionNote?: string;
}

export interface RecommendationSet {
  createdAt: string;
  songs: RecommendedSong[];
  /** Suggestions not found in any music database (dropped and replaced where possible) */
  droppedCount: number;
  /** What was dropped, so the user can see it (added 27.12.; older sets lack it) */
  dropped?: { title: string; artist: string; reason: 'not_found' | 'unchecked' }[];
  /** Suggestions the databases could not be asked about (offline / rate limit) */
  uncheckedCount?: number;
  /** Number of Claude requests (1 + refills) */
  rounds?: number;
  /** Suggestions dropped because of the user's feedback or duplicates */
  filteredCount: number;
  usage: AnalysisUsage;
}

function normalizeForKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/['’‘`´]/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/\b(feat|ft|featuring)\b.*$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** "artist__title" – the same song from different searches gets the same key. */
export function songKey(artist: string, title: string): string {
  const mainArtist = artist.split(/,|&| x | feat\.| ft\./i)[0] ?? artist;
  return `${normalizeForKey(mainArtist)}__${normalizeForKey(title)}`;
}

export { normalizeForKey };

/** Builds a Spotify search link – works without login, no API key, no Premium. */
export function spotifySearchUrl(song: { title: string; artist: string }): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`;
}
