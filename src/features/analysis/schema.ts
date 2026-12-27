import { MOOD_TAG_IDS, isMoodTag } from '@/features/music/vocabulary';

import type {
  Brightness,
  ColorTemperature,
  ImageAnalysis,
  NamedColor,
  Saturation,
  Tempo,
  Vocals,
} from './types';

/**
 * JSON schema sent to Claude as structured output format.
 * Keep it to plain JSON Schema (no min/max keywords) – ranges are described in text and
 * enforced afterwards by `normalizeAnalysis`.
 */
const str = (description: string) => ({ type: 'string', description }) as const;
const strList = (description: string) => ({ type: 'array', items: { type: 'string' }, description }) as const;
const obj = (properties: Record<string, unknown>) =>
  ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false }) as const;

export const ANALYSIS_JSON_SCHEMA = obj({
  content: obj({
    summary: str('1–2 Sätze: Was zeigt das Foto?'),
    sceneType: str('Art des Fotos, z. B. Selfie, Porträt, Gruppenfoto, Landschaft, Stadt, Essen, Party, Sport, Tier, Objekt'),
    setting: str('Ort/Umgebung, z. B. "Strand bei Sonnenuntergang", "Café in der Stadt"'),
    timeOfDay: str('Tageszeit, oder "unklar"'),
    weather: str('Wetter/Jahreszeit, soweit erkennbar, sonst "unklar"'),
    activity: str('Was passiert oder wird gemacht, sonst "nichts Besonderes"'),
    people: obj({
      count: { type: 'integer', description: 'Anzahl sichtbarer Personen (0, wenn keine)' },
      description: str('Haltung, Ausdruck, Kleidung/Style der Personen – ohne Aussehen zu bewerten; leer, wenn keine'),
    }),
    subjects: strList('3–8 wichtige sichtbare Motive/Objekte'),
  }),
  visual: obj({
    dominantColors: {
      type: 'array',
      description: '3–5 dominante Farben, wichtigste zuerst',
      items: obj({ name: str('Deutscher Farbname'), hex: str('Hex-Farbe im Format #RRGGBB') }),
    },
    colorTemperature: { type: 'string', enum: ['warm', 'neutral', 'cool'] },
    brightness: { type: 'string', enum: ['dark', 'balanced', 'bright'] },
    saturation: { type: 'string', enum: ['muted', 'natural', 'vivid'] },
    lighting: str('Licht: Quelle, Richtung, Härte, Stimmung'),
    composition: str('Bildaufbau/Perspektive, z. B. "nah, von unten, viel Himmel"'),
    aesthetics: strList('2–5 Stil-/Ästhetik-Begriffe, z. B. "Film-Look", "clean", "Y2K", "Old Money"'),
    eraVibe: str('Welche Zeit das Bild ausstrahlt, z. B. "90er-Analogfoto", "modern", "zeitlos"'),
  }),
  mood: obj({
    atmosphere: strList('2–5 Begriffe für die Atmosphäre'),
    emotions: strList('2–5 Gefühle, die das Bild beim Betrachter auslöst'),
    energy: { type: 'number', description: 'Energie von 0.0 (sehr ruhig) bis 1.0 (sehr energiegeladen)' },
    valence: { type: 'number', description: 'Grundstimmung von 0.0 (dunkel/traurig) bis 1.0 (hell/fröhlich)' },
    storyFeeling: str('1–2 Sätze: Welche kleine Geschichte oder welches Gefühl erzählt das Bild als Story?'),
  }),
  music: obj({
    genres: strList('3–6 passende Genres/Subgenres, passendste zuerst'),
    tempo: { type: 'string', enum: ['slow', 'mid', 'fast'] },
    bpmMin: { type: 'integer', description: 'Untere Grenze des passenden Tempos in BPM (60–200)' },
    bpmMax: { type: 'integer', description: 'Obere Grenze des passenden Tempos in BPM (60–200)' },
    instrumentation: strList('2–5 passende Klänge/Instrumente, z. B. "warme Synths", "akustische Gitarre"'),
    vocals: { type: 'string', enum: ['instrumental', 'vocals', 'either'] },
    eras: strList('1–3 passende Musik-Jahrzehnte oder Epochen, z. B. "80er", "2010er", "aktuell"'),
    contrastIdeas: strList('1–3 bewusste Kontrast-Ideen, die überraschend gut wirken könnten'),
    reasoning: str('2–3 Sätze: Warum passt diese musikalische Richtung zum Bild?'),
    effectNote: str('Wie die gewünschte Wirkung mit diesem Bild erreicht wird; leer, wenn keine Wirkung gewählt'),
  }),
  tags: {
    type: 'array',
    description: '4–10 Schlagwörter aus der festen Liste, die am besten passen',
    items: { type: 'string', enum: MOOD_TAG_IDS },
  },
  uncertainties: strList('Was auf dem Bild nicht sicher erkennbar war; leer, wenn alles klar ist'),
});

// ---------------------------------------------------------------------------
// Normalization: never trust model output blindly (ranges, lengths, enums).
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

const asObj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const asStr = (v: unknown, fallback = '', max = 400): string =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback;
const asList = (v: unknown, max = 8, len = 60): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean))]
        .map((x) => x.slice(0, len))
        .slice(0, max)
    : [];
const asEnum = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const HEX = /^#[0-9a-f]{6}$/i;

function asColors(v: unknown): NamedColor[] {
  if (!Array.isArray(v)) return [];
  return v
    .map(asObj)
    .map((c) => ({ name: asStr(c.name, 'Farbe', 40), hex: asStr(c.hex, '', 7) }))
    .filter((c) => HEX.test(c.hex))
    .slice(0, 6);
}

/** Turns raw (schema-shaped) JSON into a safe ImageAnalysis. */
export function normalizeAnalysis(raw: unknown, model: string): ImageAnalysis {
  const r = asObj(raw);
  const content = asObj(r.content);
  const people = asObj(content.people);
  const visual = asObj(r.visual);
  const mood = asObj(r.mood);
  const music = asObj(r.music);

  let bpmMin = Math.round(clamp(music.bpmMin, 50, 220, 80));
  let bpmMax = Math.round(clamp(music.bpmMax, 50, 220, 120));
  if (bpmMin > bpmMax) [bpmMin, bpmMax] = [bpmMax, bpmMin];

  return {
    schemaVersion: 2,
    source: 'cloud',
    model,
    content: {
      summary: asStr(content.summary, 'Keine Beschreibung erhalten.', 600),
      sceneType: asStr(content.sceneType, 'unklar', 60),
      setting: asStr(content.setting, 'unklar', 120),
      timeOfDay: asStr(content.timeOfDay, 'unklar', 60),
      weather: asStr(content.weather, 'unklar', 80),
      activity: asStr(content.activity, '', 160),
      people: {
        count: Math.round(clamp(people.count, 0, 99, 0)),
        description: asStr(people.description, '', 300),
      },
      subjects: asList(content.subjects, 10),
    },
    visual: {
      dominantColors: asColors(visual.dominantColors),
      colorTemperature: asEnum<ColorTemperature>(visual.colorTemperature, ['warm', 'neutral', 'cool'], 'neutral'),
      brightness: asEnum<Brightness>(visual.brightness, ['dark', 'balanced', 'bright'], 'balanced'),
      saturation: asEnum<Saturation>(visual.saturation, ['muted', 'natural', 'vivid'], 'natural'),
      lighting: asStr(visual.lighting, 'unklar', 240),
      composition: asStr(visual.composition, '', 240),
      aesthetics: asList(visual.aesthetics, 6),
      eraVibe: asStr(visual.eraVibe, '', 80),
    },
    mood: {
      atmosphere: asList(mood.atmosphere, 6),
      emotions: asList(mood.emotions, 6),
      energy: clamp(mood.energy, 0, 1, 0.5),
      valence: clamp(mood.valence, 0, 1, 0.5),
      storyFeeling: asStr(mood.storyFeeling, '', 400),
    },
    music: {
      genres: asList(music.genres, 8),
      tempo: asEnum<Tempo>(music.tempo, ['slow', 'mid', 'fast'], 'mid'),
      bpmMin,
      bpmMax,
      instrumentation: asList(music.instrumentation, 6, 80),
      vocals: asEnum<Vocals>(music.vocals, ['instrumental', 'vocals', 'either'], 'either'),
      eras: asList(music.eras, 4),
      contrastIdeas: asList(music.contrastIdeas, 4, 200),
      reasoning: asStr(music.reasoning, '', 600),
      effectNote: asStr(music.effectNote, '', 400),
    },
    tags: [...new Set(Array.isArray(r.tags) ? r.tags.filter(isMoodTag) : [])].slice(0, 12),
    uncertainties: asList(r.uncertainties, 5, 200),
  };
}
