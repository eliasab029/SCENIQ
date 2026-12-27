/**
 * SYMPIC Design Tokens
 *
 * Single source of truth for every visual value in the app.
 * Components never hard-code colors, spacing or font sizes – they import from here.
 */

export const colors = {
  // Surfaces – warm black to graphite (from deepest to most elevated)
  background: '#0F0E0D',
  surface: '#181614',
  surfaceRaised: '#211E1B',
  surfacePressed: '#2B2723',

  // Lines – barely there, warm
  border: 'rgba(242,232,218,0.07)',
  borderStrong: 'rgba(242,232,218,0.13)',

  // Text – off-white and warm greys
  text: '#F3EEE7',
  textSecondary: '#B0A89E',
  textTertiary: '#7A736B',
  textOnAccent: '#1B1815',

  // Accent – the light peach-sand end of the icon's ribbon, used for actions and selection
  accent: '#EBD5C3',
  accentPressed: '#DAC0AC',
  accentSoft: 'rgba(235,213,195,0.10)',
  /** Very soft warm light behind hero elements (no neon glow) */
  accentGlow: 'rgba(235,213,195,0.07)',

  // Second accent – the icon's rosé, for small highlights (approach labels, favourite)
  rose: '#C99A8C',
  roseSoft: 'rgba(201,154,140,0.14)',

  // Status – muted, in the same warm family
  success: '#A9C2A3',
  successSoft: 'rgba(169,194,163,0.13)',
  warning: '#DDBF85',
  warningSoft: 'rgba(221,191,133,0.13)',
  danger: '#DE8E80',
  dangerSoft: 'rgba(222,142,128,0.12)',

  // Overlays
  scrim: 'rgba(15,14,13,0.72)',
  transparent: 'transparent',
} as const;

/** Gradients – only as a faint tonal shift, never as colour effect. */
export const gradients = {
  hero: ['#221F1B', '#181614'] as const,
  accent: ['#EBD5C3', '#EBD5C3'] as const,
  fadeBottom: ['rgba(15,14,13,0)', 'rgba(15,14,13,0.95)'] as const,
};

/** 4-pt spacing scale. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  /** Default horizontal screen gutter */
  gutter: 20,
} as const;

/** Rounded, but not soft: crisp corners that echo the angular icon. */
export const radii = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

/** Font family names – must match the keys loaded in src/app/_layout.tsx */
export const fonts = {
  display: 'InstrumentSerif_400Regular',
  displayItalic: 'InstrumentSerif_400Regular_Italic',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/**
 * Type scale. Display styles use the editorial serif,
 * everything functional uses Inter.
 */
export const typography = {
  hero: { fontFamily: fonts.display, fontSize: 46, lineHeight: 50, letterSpacing: -0.6 },
  display: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.4 },
  title: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, letterSpacing: -0.1 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, letterSpacing: -0.1 },
  callout: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.8 },
  /** SYMPIC wordmark */
  wordmark: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 18, letterSpacing: 5 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Soft, low-contrast depth. Android uses elevation, iOS/web use shadow*. */
export const shadows = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  /** Formerly a coloured glow – now a quiet, neutral lift. */
  glow: {
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
} as const;

/** Motion: durations (ms) and spring configs shared by all animations. */
export const motion = {
  fast: 150,
  base: 250,
  slow: 420,
  /** Stagger delay between list items entering */
  stagger: 60,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  pressScale: 0.97,
} as const;

export const layout = {
  /** Height of the floating tab bar (without safe-area inset) */
  tabBarHeight: 64,
  /** Max width for content on tablets / web */
  maxContentWidth: 560,
} as const;
