import type { AnalysisUsage } from '@/features/analysis/claude';

/**
 * Story captions: five text suggestions for the photo, each with a concrete styling
 * recommendation (colour, font style, size, position) for the Instagram story editor.
 */

export type CaptionApproach = 'minimal' | 'poetic' | 'personal' | 'playful' | 'music';

export const CAPTION_APPROACHES: Record<CaptionApproach, { label: string; hint: string }> = {
  minimal: { label: 'Minimal', hint: 'Ort, Datum oder ein einziges Wort' },
  poetic: { label: 'Poetisch', hint: 'Tiefgründig, mit Bild im Kopf' },
  personal: { label: 'Persönlich', hint: 'Der Moment in eigenen Worten' },
  playful: { label: 'Locker & witzig', hint: 'Mit einem Augenzwinkern' },
  music: { label: 'Mit Musikbezug', hint: 'Greift den Song oder den Sound auf' },
};
export const CAPTION_APPROACH_IDS = Object.keys(CAPTION_APPROACHES) as CaptionApproach[];

export type CaptionFont = 'serif' | 'sans' | 'typewriter' | 'bold' | 'script';
export const CAPTION_FONTS: Record<CaptionFont, string> = {
  serif: 'Elegant mit Serifen',
  sans: 'Schlicht & modern',
  typewriter: 'Schreibmaschine',
  bold: 'Fett & kräftig',
  script: 'Kursiv / handschriftlich',
};

export type CaptionSize = 'small' | 'medium' | 'large';
export const CAPTION_SIZES: Record<CaptionSize, string> = {
  small: 'Klein (dezent)',
  medium: 'Mittel',
  large: 'Groß (Blickfang)',
};

export type CaptionPosition =
  | 'top_left'
  | 'top_center'
  | 'top_right'
  | 'center_left'
  | 'center'
  | 'center_right'
  | 'bottom_left'
  | 'bottom_center'
  | 'bottom_right';
export const CAPTION_POSITIONS: Record<CaptionPosition, string> = {
  top_left: 'Oben links',
  top_center: 'Oben mittig',
  top_right: 'Oben rechts',
  center_left: 'Mitte links',
  center: 'Mitte',
  center_right: 'Mitte rechts',
  bottom_left: 'Unten links',
  bottom_center: 'Unten mittig',
  bottom_right: 'Unten rechts',
};

export type CaptionLanguage = 'any' | 'de' | 'en';
export const CAPTION_LANGUAGES: Record<CaptionLanguage, string> = {
  any: 'Egal',
  de: 'Deutsch',
  en: 'Englisch',
};

export interface Caption {
  approach: CaptionApproach;
  text: string;
  color: { name: string; hex: string };
  font: CaptionFont;
  size: CaptionSize;
  position: CaptionPosition;
  /** Why this placement / colour works on this photo */
  tip: string;
}

export interface CaptionSet {
  createdAt: string;
  /** Song the captions were written for (key from the recommendations), null = none */
  songKey: string | null;
  songLabel: string | null;
  keywords: string;
  language: CaptionLanguage;
  captions: Caption[];
  usage: AnalysisUsage;
}
