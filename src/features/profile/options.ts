import type { DiscoveryPreference, PopularityPreference, SongLanguage } from './types';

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
  { id: 'niche', label: 'Geheimtipps', hint: 'Lieber unbekanntere Perlen' },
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
