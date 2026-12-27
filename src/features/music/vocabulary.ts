/**
 * Fixed mood/scene vocabulary – the bridge between the image analysis and the song database.
 *
 * Claude may only return tags from this list (enforced by the JSON schema), and every song in the
 * catalog (Phase 5) is tagged with the same ids. Ids are stable and stored – only change labels.
 */
export const MOOD_TAGS = {
  calm: 'ruhig',
  peaceful: 'friedlich',
  chill: 'chillig',
  cozy: 'gemütlich',
  dreamy: 'verträumt',
  reflective: 'nachdenklich',
  melancholic: 'melancholisch',
  nostalgic: 'nostalgisch',
  romantic: 'romantisch',
  sensual: 'sinnlich',
  lighthearted: 'unbeschwert',
  playful: 'verspielt',
  sunny: 'sonnig',
  summery: 'sommerlich',
  wintry: 'winterlich',
  rainy: 'regnerisch',
  golden_hour: 'Goldene Stunde',
  night: 'nächtlich',
  energetic: 'energetisch',
  euphoric: 'euphorisch',
  party: 'Party',
  festive: 'festlich',
  intense: 'intensiv',
  confident: 'selbstbewusst',
  rebellious: 'rebellisch',
  adventurous: 'abenteuerlich',
  mysterious: 'geheimnisvoll',
  dark: 'düster',
  cinematic: 'filmisch',
  elegant: 'elegant',
  luxurious: 'luxuriös',
  minimal: 'minimalistisch',
  vintage: 'vintage',
  futuristic: 'futuristisch',
  raw: 'roh',
  gritty: 'rau',
  urban: 'urban',
  nature: 'Natur',
  travel: 'Reise',
  friends: 'Freunde',
  sporty: 'sportlich',
  warm_tones: 'warme Töne',
  cool_tones: 'kühle Töne',
} as const;

export type MoodTag = keyof typeof MOOD_TAGS;

export const MOOD_TAG_IDS = Object.keys(MOOD_TAGS) as MoodTag[];

export function isMoodTag(value: unknown): value is MoodTag {
  return typeof value === 'string' && value in MOOD_TAGS;
}

export function moodTagLabel(tag: MoodTag): string {
  return MOOD_TAGS[tag];
}
