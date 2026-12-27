import { Image } from 'expo-image';
import { Platform, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import type { Caption, CaptionFont, CaptionPosition, CaptionSize } from '@/features/captions/types';
import { colors, fonts, radii } from '@/theme';

const FONT_STYLE: Record<CaptionFont, TextStyle> = {
  serif: { fontFamily: fonts.display },
  sans: { fontFamily: fonts.medium },
  typewriter: {
    fontFamily: Platform.select({ ios: 'Courier', android: 'monospace', default: '"Courier New", Courier, monospace' }),
  },
  bold: { fontFamily: fonts.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  script: { fontFamily: fonts.displayItalic },
};

/** Text height relative to the preview width */
const SIZE_FACTOR: Record<CaptionSize, number> = { small: 0.075, medium: 0.1, large: 0.14 };

function placement(position: CaptionPosition): { box: ViewStyle; align: TextStyle['textAlign'] } {
  const [v, h] = position === 'center' ? ['center', 'center'] : position.split('_');
  return {
    box: {
      justifyContent: v === 'top' ? 'flex-start' : v === 'bottom' ? 'flex-end' : 'center',
      alignItems: h === 'left' ? 'flex-start' : h === 'right' ? 'flex-end' : 'center',
    },
    align: h === 'left' ? 'left' : h === 'right' ? 'right' : 'center',
  };
}

/**
 * Approximate story preview: the photo in 9:16 with the caption where Claude suggests it.
 * Instagram's own fonts differ – this shows the idea, not a pixel-exact result.
 */
export function StoryPreview({ uri, caption, width }: { uri: string; caption: Caption; width: number }) {
  const { box, align } = placement(caption.position);
  const fontSize = Math.round(width * SIZE_FACTOR[caption.size]);
  return (
    <View
      style={[styles.frame, { width, height: Math.round((width * 16) / 9) }]}
      accessibilityLabel={`Vorschau: „${caption.text}“`}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[styles.safe, { paddingHorizontal: width * 0.07, paddingVertical: width * 0.2 }, box]}>
        <Text
          style={[
            FONT_STYLE[caption.font],
            styles.text,
            { color: caption.color.hex, fontSize, lineHeight: Math.round(fontSize * 1.2), textAlign: align },
          ]}>
          {caption.text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  safe: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  text: { maxWidth: '100%', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
});
