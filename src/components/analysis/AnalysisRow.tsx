import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, PressableScale } from '@/components/ui';
import type { AnalysisRecord } from '@/features/analysis/repository';
import { getEffect } from '@/features/effects/effects';
import { colors, radii, spacing } from '@/theme';

function formatDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `Heute, ${time}` : `${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}, ${time}`;
}

/** One saved analysis in the history / home list. */
export function AnalysisRow({ record }: { record: AnalysisRecord }) {
  const { analysis } = record;
  const effect = getEffect(record.effect);
  const mood = [...analysis.mood.atmosphere.slice(0, 2), ...analysis.music.genres.slice(0, 1)].join(' · ');

  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/analysis/[id]', params: { id: record.id } })}
      accessibilityLabel={`Analyse vom ${formatDate(record.createdAt)}: ${analysis.content.summary}`}
      scaleTo={0.985}
      style={styles.row}>
      <Image source={{ uri: record.thumbnail }} style={styles.thumb} contentFit="cover" />
      <View style={styles.text}>
        <AppText variant="bodyMedium" numberOfLines={2}>
          {analysis.content.summary}
        </AppText>
        {mood ? (
          <AppText variant="caption" tone="accent" numberOfLines={1}>
            {mood}
          </AppText>
        ) : null}
        <AppText variant="caption" tone="tertiary" numberOfLines={1}>
          {formatDate(record.createdAt)}
          {record.series ? ` · Reihe ${record.series.index + 1}/${record.series.count}` : ''}
          {effect ? ` · ${effect.label}` : ''}
        </AppText>
      </View>
      <Feather name="chevron-right" size={18} color={colors.textTertiary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  thumb: { width: 60, height: 76, borderRadius: radii.md, backgroundColor: colors.surfaceRaised },
  text: { flex: 1, gap: spacing.xxs + 1 },
});
