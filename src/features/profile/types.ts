/**
 * Personal music profile (Phase 3). Stored locally in the document store (`profile`, id "me").
 * It is sent – together with the feedback history – to Claude with every song request,
 * so the same photo leads to different songs for different people.
 */
export type PopularityPreference = 'mainstream' | 'mixed' | 'niche';
export type DiscoveryPreference = 'safe' | 'balanced' | 'adventurous';
export type SongLanguage = 'de' | 'en' | 'other';
/** How the person likes their story captions (added 27.12.) */
export type CaptionTone = 'clean' | 'cool' | 'funny' | 'ironic' | 'aesthetic' | 'emotional';
export type EmojiPreference = 'any' | 'yes' | 'no';

export interface MusicProfile {
  schemaVersion: 2;
  favoriteGenres: string[];
  dislikedGenres: string[];
  favoriteArtists: string[];
  popularity: PopularityPreference;
  discovery: DiscoveryPreference;
  /** Empty = all decades fine */
  decades: string[];
  /** Empty = language doesn't matter */
  languages: SongLanguage[];
  /** Optional free text, e.g. "keine Schlager, gern Sachen mit Saxophon" */
  notes: string;
  /** Optional, used so captions sound like the person (added 27.12.; older profiles lack it) */
  age?: number | null;
  captionTones?: CaptionTone[];
  captionEmojis?: EmojiPreference;
  updatedAt: string;
}

export type FeedbackKind = 'like' | 'dislike' | 'more' | 'not_my_style';

export const FEEDBACK_LABELS: Record<FeedbackKind, string> = {
  like: 'Gefällt mir',
  dislike: 'Gefällt mir nicht',
  more: 'Mehr davon',
  not_my_style: 'Nicht mein Stil',
};

export interface FeedbackEntry {
  /** songKey() of the song */
  id: string;
  title: string;
  artist: string;
  genre?: string;
  kind: FeedbackKind;
  createdAt: string;
}
