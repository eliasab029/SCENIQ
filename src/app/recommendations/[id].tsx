import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { SongCard } from '@/components/music/SongCard';
import { AppText, Button, Card, EmptyState, Screen, ScreenHeader } from '@/components/ui';
import { useSettings } from '@/data/settings';
import { AnalysisError, formatUsd, getClaudeModel } from '@/features/analysis/claude';
import { analysisRepository, useAnalysis, type AnalysisRecord } from '@/features/analysis/repository';
import { recommendSongs, type RecommendProgress, type SeriesContext } from '@/features/music/recommend';
import type { RecommendationSet } from '@/features/music/types';
import { profileRepository, useFavorites, useFeedback } from '@/features/profile/repository';
import { usageRepository } from '@/features/usage/repository';
import { haptics } from '@/lib/haptics';
import { colors, motion, radii, spacing } from '@/theme';

type RunState =
  | { state: 'idle' }
  | { state: 'running'; progress: RecommendProgress }
  | { state: 'error'; message: string; kind: AnalysisError['kind'] | 'db' };

export default function RecommendationsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useAnalysis(id);

  if (record === undefined) return <Screen>{null}</Screen>;
  if (record === null)
    return (
      <Screen>
        <ScreenHeader title="Songs" />
        <EmptyState icon="search" title="Analyse nicht gefunden" actionLabel="Zum Verlauf" onAction={() => router.replace('/history')} />
      </Screen>
    );
  return <Recommendations key={record.id} record={record} />;
}

/** "Artist – Title" of songs recently shown for any photo, newest first; plus the story series context. */
async function historyContext(record: AnalysisRecord): Promise<{ recentlyShown: string[]; series?: SeriesContext }> {
  const records = await analysisRepository.list();
  const recentlyShown = records
    .flatMap((r) => r.recommendations?.songs.map((s) => `${s.artist} – ${s.title}`) ?? [])
    .slice(0, 40);
  if (!record.series) return { recentlyShown };
  const others = records
    .filter((r) => r.series?.id === record.series!.id && r.id !== record.id)
    .sort((a, b) => a.series!.index - b.series!.index)
    .map((r) => ({
      index: r.series!.index,
      summary: r.analysis.content.summary,
      songs: r.recommendations?.songs.map((s) => `${s.artist} – ${s.title}`) ?? [],
    }));
  return { recentlyShown, series: { index: record.series.index, count: record.series.count, others } };
}

function Recommendations({ record }: { record: AnalysisRecord }) {
  const { settings, loaded } = useSettings();
  const { byKey } = useFeedback();
  const { keys: favoriteKeys } = useFavorites();
  const [run, setRun] = useState<RunState>({ state: 'idle' });
  const [attempt, setAttempt] = useState(record.recommendations ? 0 : 1);
  const set = record.recommendations;
  const model = getClaudeModel(settings.claudeModel);

  useEffect(() => {
    if (!loaded || attempt === 0 || !settings.claudeApiKey) return;
    const controller = new AbortController();
    (async () => {
      setRun({ state: 'running', progress: { round: 1, phase: 'asking', suggested: 0, confirmed: 0 } });
      try {
        const [profile, feedback, { recentlyShown, series }] = await Promise.all([
          profileRepository.getProfile(),
          profileRepository.listFeedback(),
          historyContext(record),
        ]);
        if (controller.signal.aborted) return;
        const result = await recommendSongs(
          {
            apiKey: settings.claudeApiKey,
            model: settings.claudeModel,
            record,
            profile,
            feedback,
            recentlyShown,
            series,
            onUsage: (usage) => usageRepository.log(record.id, 'songs', usage).catch(() => {}),
          },
          (progress) => !controller.signal.aborted && setRun({ state: 'running', progress }),
          controller.signal,
        );
        // Re-read so edits made meanwhile aren't overwritten.
        const fresh = (await analysisRepository.get(record.id)) ?? record;
        await analysisRepository.save({ ...fresh, recommendations: result });
        haptics.success();
        setRun({ state: 'idle' });
      } catch (e) {
        if (controller.signal.aborted) return;
        haptics.error();
        if (e instanceof AnalysisError) {
          if (e.kind === 'aborted') return;
          setRun({ state: 'error', message: e.message, kind: e.kind });
        } else {
          setRun({ state: 'error', message: e instanceof Error ? e.message : String(e), kind: 'db' });
        }
      }
    })();
    return () => controller.abort();
    // record is intentionally read once per attempt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, attempt, settings.claudeApiKey, settings.claudeModel]);

  const running = run.state === 'running';
  const noKey = loaded && !settings.claudeApiKey;

  return (
    <Screen
      footer={
        running ? null : noKey ? (
          <Button label="API-Key einrichten" icon="key" size="lg" fullWidth onPress={() => router.push('/settings')} />
        ) : run.state === 'error' || set ? (
          <View style={styles.footer}>
            <Button
              label={run.state === 'error' ? 'Erneut versuchen' : 'Neue Vorschläge'}
              icon="refresh-cw"
              variant={run.state === 'error' ? 'primary' : 'secondary'}
              size="lg"
              fullWidth
              onPress={() => setAttempt((a) => a + 1)}
            />
            <AppText variant="caption" tone="tertiary" align="center">
              Claude {model.label} · kostet erneut etwa so viel wie eine Analyse
            </AppText>
          </View>
        ) : null
      }>
      <ScreenHeader title="Songs" homeButton />

      <View style={styles.hero}>
        <Image source={{ uri: record.thumbnail }} style={styles.thumb} contentFit="cover" />
        <View style={styles.flex}>
          <AppText variant="title">Songs für dein Foto</AppText>
          <AppText variant="callout" tone="secondary" numberOfLines={2}>
            {record.analysis.content.summary}
          </AppText>
        </View>
      </View>

      {running ? (
        <Progress progress={run.progress} />
      ) : run.state === 'error' ? (
        <View style={styles.errorBox}>
          <Feather name="alert-circle" size={20} color={colors.danger} />
          <AppText variant="body" tone="secondary" style={styles.flex}>
            {run.message}
          </AppText>
        </View>
      ) : null}

      {!running && set ? (
        set.songs.length === 0 ? (
          <EmptyState
            icon="music"
            title="Keine bestätigten Songs"
            message="Keiner der Vorschläge wurde in einer Musikdatenbank gefunden. Probier es mit „Neue Vorschläge“ noch einmal."
          />
        ) : (
          <>
            <CaptionEntry record={record} />
            <View style={styles.list}>
              {set.songs.map((song, i) => (
                <Animated.View key={song.key} entering={FadeInDown.duration(motion.slow).delay(i * motion.stagger)}>
                  <SongCard song={song} index={i} feedback={byKey.get(song.key)} favorite={favoriteKeys.has(song.key)} />
                </Animated.View>
              ))}
            </View>
            <AppText variant="caption" tone="tertiary" align="center">
              Ausgewählt von Claude, jeder Song in einer Musikdatenbank bestätigt · Kosten ca.{' '}
              {formatUsd(set.usage.costUsd)}
              {set.rounds && set.rounds > 1 ? ` (${set.rounds} Anfragen)` : ''}
            </AppText>
            <DroppedList set={set} />
            <AppText variant="caption" tone="tertiary" align="center">
              Dein Feedback fließt in die nächsten Vorschläge ein.
            </AppText>
          </>
        )
      ) : null}
    </Screen>
  );
}

/** Next step after the songs: caption suggestions for the story. */
function CaptionEntry({ record }: { record: AnalysisRecord }) {
  const has = !!record.captions;
  return (
    <Card
      onPress={() => router.push({ pathname: '/captions/[id]', params: { id: record.id } })}
      accessibilityLabel={has ? 'Bildunterschriften ansehen' : 'Bildunterschrift finden'}
      style={styles.captionEntry}>
      <View style={styles.captionIcon}>
        <Feather name="type" size={18} color={colors.accent} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyMedium">{has ? 'Deine Bildunterschriften' : 'Noch eine Bildunterschrift?'}</AppText>
        <AppText variant="caption" tone="tertiary">
          {has ? `${record.captions!.captions.length} Vorschläge mit Farbe, Schrift und Position` : '5 Vorschläge mit Farbe, Schrift und Position'}
        </AppText>
      </View>
      <Feather name="chevron-right" size={18} color={colors.textTertiary} />
    </Card>
  );
}

function DroppedList({ set }: { set: RecommendationSet }) {
  const [open, setOpen] = useState(false);
  const dropped = set.dropped ?? [];
  if (!set.droppedCount && !set.uncheckedCount) return null;
  const parts = [
    set.droppedCount
      ? `${set.droppedCount} ${set.droppedCount === 1 ? 'Vorschlag' : 'Vorschläge'} nicht in der Musikdatenbank gefunden${
          set.rounds && set.rounds > 1 ? ' und durch andere ersetzt' : ''
        }`
      : null,
    set.uncheckedCount ? `${set.uncheckedCount} konnten gerade nicht geprüft werden` : null,
  ].filter(Boolean);
  return (
    <View style={styles.dropped}>
      <AppText variant="caption" tone="tertiary" align="center">
        {parts.join(' · ')}
      </AppText>
      {dropped.length ? (
        <Button
          label={open ? 'Aussortierte ausblenden' : 'Aussortierte anzeigen'}
          variant="ghost"
          onPress={() => setOpen((o) => !o)}
        />
      ) : null}
      {open
        ? dropped.map((d) => (
            <AppText key={`${d.artist}-${d.title}`} variant="caption" tone="secondary" align="center">
              {d.artist} – {d.title}
              {d.reason === 'unchecked' ? ' (nicht geprüft)' : ''}
            </AppText>
          ))
        : null}
    </View>
  );
}

function Progress({ progress }: { progress: RecommendProgress }) {
  const refill = progress.round > 1;
  const { phase, suggested, confirmed } = progress;
  const title = refill
    ? 'Claude sucht Ersatz …'
    : phase === 'asking'
      ? suggested
        ? 'Claude schlägt Songs vor …'
        : 'Claude sucht passende Songs …'
      : 'Letzte Songs werden geprüft …';
  const counts = suggested || confirmed ? `${suggested} vorgeschlagen · ${Math.min(confirmed, 10)} von 10 bestätigt` : null;
  return (
    <View style={styles.progress}>
      <ActivityIndicator color={colors.accent} />
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      {counts ? (
        <AppText variant="bodyMedium" tone="accent" align="center">
          {counts}
        </AppText>
      ) : null}
      <AppText variant="callout" tone="tertiary" align="center">
        {refill
          ? 'Einige Vorschläge gab es nicht in der Musikdatenbank – Claude schlägt die nächstbesten vor.'
          : 'Jeder Vorschlag wird sofort in einer Musikdatenbank nachgeschlagen, während Claude noch schreibt.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { gap: spacing.sm },
  hero: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  thumb: {
    width: 76,
    height: 96,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  list: { gap: spacing.md },
  captionEntry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  captionIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropped: { gap: spacing.xs, alignItems: 'center' },
  progress: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.huge },
  errorBox: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSoft,
  },
});
