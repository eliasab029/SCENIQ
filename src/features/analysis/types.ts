import type { MoodTag } from '@/features/music/vocabulary';

/**
 * Structured result of an image analysis.
 *
 * The analyzer must return exactly this shape (enforced via JSON schema, then normalized in
 * schema.ts). The recommender (Phase 5) only ever reads this – never raw model text.
 * Free-text fields are German, enums and tags are stable English ids.
 */

/** Where an analysis came from. Shown in the UI so we never pretend rule-based output is AI. */
export type AnalysisSource = 'cloud' | 'demo';

export type Tempo = 'slow' | 'mid' | 'fast';
export type ColorTemperature = 'warm' | 'neutral' | 'cool';
export type Brightness = 'dark' | 'balanced' | 'bright';
export type Saturation = 'muted' | 'natural' | 'vivid';
export type Vocals = 'instrumental' | 'vocals' | 'either';

export interface NamedColor {
  /** German color name, e.g. "Sandbeige" */
  name: string;
  /** #RRGGBB */
  hex: string;
}

export interface ImageAnalysis {
  schemaVersion: 2;
  source: AnalysisSource;
  /** Model that actually produced the analysis, e.g. "claude-opus-5-6" */
  model?: string;

  /** What is visible and in which situation */
  content: {
    summary: string;
    sceneType: string;
    setting: string;
    timeOfDay: string;
    weather: string;
    activity: string;
    people: { count: number; description: string };
    subjects: string[];
  };

  /** Colors, light, composition, visual aesthetic */
  visual: {
    dominantColors: NamedColor[];
    colorTemperature: ColorTemperature;
    brightness: Brightness;
    saturation: Saturation;
    lighting: string;
    composition: string;
    aesthetics: string[];
    /** Which era the picture feels like, e.g. "2000er-Digicam", "zeitlos" */
    eraVibe: string;
  };

  /** Atmosphere and emotional effect */
  mood: {
    atmosphere: string[];
    emotions: string[];
    /** 0 = very calm … 1 = very energetic */
    energy: number;
    /** 0 = dark / sad … 1 = bright / happy */
    valence: number;
    /** The little story the picture tells, in one or two sentences */
    storyFeeling: string;
  };

  /** Musical interpretation – genres and sound, never concrete songs */
  music: {
    genres: string[];
    tempo: Tempo;
    bpmMin: number;
    bpmMax: number;
    instrumentation: string[];
    vocals: Vocals;
    eras: string[];
    /** Deliberate counter-ideas, e.g. "energetic track against a calm image" */
    contrastIdeas: string[];
    /** Why this musical direction fits the picture */
    reasoning: string;
    /** How the desired story effect can be achieved with this picture (empty if none chosen) */
    effectNote: string;
  };

  /** Normalized vocabulary tags – the bridge to the song database */
  tags: MoodTag[];

  /** Things the model could not tell for sure */
  uncertainties: string[];
}

export const LABELS = {
  tempo: { slow: 'langsam', mid: 'mittel', fast: 'schnell' } satisfies Record<Tempo, string>,
  colorTemperature: { warm: 'warm', neutral: 'neutral', cool: 'kühl' } satisfies Record<ColorTemperature, string>,
  brightness: { dark: 'dunkel', balanced: 'ausgewogen', bright: 'hell' } satisfies Record<Brightness, string>,
  saturation: { muted: 'gedämpft', natural: 'natürlich', vivid: 'kräftig' } satisfies Record<Saturation, string>,
  vocals: { instrumental: 'eher instrumental', vocals: 'mit Gesang', either: 'beides passt' } satisfies Record<
    Vocals,
    string
  >,
};
