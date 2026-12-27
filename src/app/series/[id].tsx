import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText, EmptyState, PressableScale, Screen, ScreenHeader } from '@/components/ui';
import { useSeries, type AnalysisRecord } from '@/features/analysis/repository';
import { colors, motion, radii, spacing } from '@/theme';

/** Overview of a story series: all photos analysed together, each leading to its songs and captions. */
export default function SeriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const records = useSeries(id);

  if (records === undefined) return <Screen>{null}</Screen>;
  if (!records.length)
    return (
      <Screen>
        <ScreenHeader title="Story-Reihe" homeButton />
        <EmptyState icon="search" title="Story-Reihe nicht gefunden" actionLabel="Zum Verlauf" onAction={() => router.replace('/history')} />
      </Screen>
    );

  const withSongs = records.filter((r) => r.recommendations?.songs.length).length;

  return (
    <Screen>
      <ScreenHeader title="Story-Reihe" homeButton />

      <View style={styles.intro}>
        <AppText variant="display">
          {records.length} Fotos, eine Story
        </AppText>
        <AppText variant="body" tone="secondary">
          Öffne die Fotos der Reihe nach und lass dir Songs vorschlagen – SYMPIC kennt die anderen Fotos und stimmt die
          Songs aufeinander ab.
        </AppText>
        <AppText variant="caption" tone="tertiary">
          Songs gefunden für {withSongs} von {records.length}
        </AppText>
      </View>

      <View style={styles.list}>
        {records.map((r, i) => (
          <Animated.View key={r.id} entering={FadeInDown.duration(motion.slow).delay(i * motion.stagger)}>
            <SeriesRow record={r} />
          </Animated.View>
        ))}
      </View>
    </Screen>
  );
}

function SeriesRow({ record }: { record: AnalysisRecord }) {
  const n = (record.series?.index ?? 0) + 1;
  const songs = record.recommendations?.songs ?? [];
  const status = [
    songs.length ? `${songs.length} Songs` : 'Noch keine Songs',
    record.captions ? 'Bildunterschriften' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/analysis/[id]', params: { id: record.id } })}
      accessibilityLabel={`Foto ${n}: ${record.analysis.content.summary}`}
      scaleTo={0.985}
      style={styles.row}>
      <View>
        <Image source={{ uri: record.thumbnail }} style={styles.thumb} contentFit="cover" />
        <View style={styles.badge}>
          <AppText variant="caption" tone="onAccent">
            {n}
          </AppText>
        </View>
      </View>
      <View style={styles.text}>
        <AppText variant="bodyMedium" numberOfLines={2}>
          {record.analysis.content.summary}
        </AppText>
        <AppText variant="caption" tone={songs.length ? 'accent' : 'tertiary'} numberOfLines={1}>
          {status}
        </AppText>
        {songs[0] ? (
          <AppText variant="caption" tone="tertiary" numberOfLines={1}>
            Platz 1: {songs[0].title} – {songs[0].artist}
          </AppText>
        ) : null}
      </View>
      <Feather name="chevron-right" size={18} color={colors.textTertiary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm },
  list: { gap: spacing.md },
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
  thumb: { width: 64, height: 80, borderRadius: radii.md, backgroundColor: colors.surfaceRaised },
  badge: {
    position: 'absolute',
    left: 4,
    top: 4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: radii.xs,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs + 1 },
});
