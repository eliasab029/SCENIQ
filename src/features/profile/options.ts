import type { CaptionTone, DiscoveryPreference, EmojiPreference, PopularityPreference, SongLanguage } from './types';

/** Genre chips for the profile editor. Labels are what Claude sees, so keep them clear. */
export const GENRE_OPTIONS = [
  'Pop',
  'Deutschrap',
  'Hip-Hop / Rap',
  'Trap',
  'R&B',
  'Soul',
  'Afrobeats',
  'Reggaeton / Latin',
  'Indie',
  'Alternative',
  'Rock',
  'Punk',
  'Metal',
  'Electronic',
  'House',
  'Techno',
  'Drum & Bass',
  'Lo-Fi',
  'Chillout / Ambient',
  'Jazz',
  'Funk / Disco',
  'Singer-Songwriter',
  'Deutschpop',
  'K-Pop',
  'Country',
  'Klassik / Filmmusik',
  'Schlager',
] as const;

export const DECADE_OPTIONS = ['60er', '70er', '80er', '90er', '2000er', '2010er', '2020er'] as const;

export const POPULARITY_OPTIONS: { id: PopularityPreference; label: string; hint: string }[] = [
  { id: 'mainstream', label: 'Bekannte Hits', hint: 'Songs, die jeder kennt' },
  { id: 'mixed', label: 'Gemischt', hint: 'Hits und ein paar Entdeckungen' },
  { id: 'niche', label: 'Niche', hint: 'Lieber unbekanntere Perlen' },
];

export const DISCOVERY_OPTIONS: { id: DiscoveryPreference; label: string; hint: string }[] = [
  { id: 'safe', label: 'Nah an meinem Geschmack', hint: 'Keine Experimente' },
  { id: 'balanced', label: 'Ausgewogen', hint: 'Meist passend, ab und zu Neues' },
  { id: 'adventurous', label: 'Überrasch mich ruhig', hint: 'Auch mal ganz andere Richtungen' },
];

export const LANGUAGE_OPTIONS: { id: SongLanguage; label: string }[] = [
  { id: 'de', label: 'Deutsch' },
  { id: 'en', label: 'Englisch' },
  { id: 'other', label: 'Andere Sprachen' },
];

/** Caption style chips – labels are what Claude sees. */
export const CAPTION_TONE_OPTIONS: { id: CaptionTone; label: string }[] = [
  { id: 'clean', label: 'Kurz & clean' },
  { id: 'cool', label: 'Cool & lässig' },
  { id: 'funny', label: 'Witzig' },
  { id: 'ironic', label: 'Trocken / ironisch' },
  { id: 'aesthetic', label: 'Ästhetisch' },
  { id: 'emotional', label: 'Gefühlvoll' },
];

export const EMOJI_OPTIONS: { id: EmojiPreference; label: string }[] = [
  { id: 'any', label: 'Egal' },
  { id: 'yes', label: 'Gern ein Emoji' },
  { id: 'no', label: 'Keine Emojis' },
];
