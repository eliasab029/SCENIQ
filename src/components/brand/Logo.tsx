import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { colors, typography } from '@/theme';

/**
 * The SYMPIC mark: an angular "S" whose upper curl is a small rosé square (picture)
 * and whose lower curl steps down into three bars (sound). Same artwork as the app icon
 * (source: assets/images/sympic-icon.svg).
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <Image
      source={require('../../../assets/images/logo-mark.png')}
      style={[styles.mark, { width: size, height: size, borderRadius: size * 0.225 }]}
      contentFit="cover"
      accessibilityIgnoresInvertColors
    />
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="SYMPIC">
      <LogoMark size={size} />
      <AppText style={[typography.wordmark, styles.wordmark, { fontSize: Math.round(size * 0.44) }]}>SYMPIC</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wordmark: { color: colors.text },
});
