import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CaptionCard } from '@/components/captions/CaptionCard';
import { AppText, Button, Card, Chip, EmptyState, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useSettings } from '@/data/settings';
import { AnalysisError, formatUsd, getClaudeModel } from '@/features/analysis/claude';
import { analysisRepository, useAnalysis, type AnalysisRecord } from '@/features/analysis/repository';
import { generateCaptions } from '@/features/captions/generate';
import { CAPTION_LANGUAGES, type CaptionLanguage } from '@/features/captions/types';
import { CAPTION_TONE_OPTIONS } from '@/features/profile/options';
import { profileRepository, useFavorites, useProfile } from '@/features/profile/repository';
import { usageRepository } from '@/features/usage/repository';
import { haptics } from '@/lib/haptics';
import { colors, motion, radii, spacing } from '@/theme';

type RunState = { state: 'idle' } | { state: 'running' } | { state: 'error'; message: string };

export default function CaptionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useAnalysis(id);

  if (record === undefined) return <Screen>{null}</Screen>;
  if (record === null)
    return (
      <Screen>
        <ScreenHeader title="Bildunterschrift" />
        <EmptyState icon="search" title="Analyse nicht gefunden" actionLabel="Zum Verlauf" onAction={() => router.replace('/history')} />
      </Screen>
    );
  return <Captions key={record.id} record={record} />;
}

const NO_SONG = '__none';

function Captions({ record }: { record: AnalysisRecord }) {
  const { settings, loaded } = useSettings();
  const { keys: favoriteKeys } = useFavorites();
  const { profile } = useProfile();
  const hasStyle = !!profile?.age || !!profile?.captionTones?.length;
  const songs = record.recommendations?.songs ?? [];
  const set = record.captions;

  const [songKey, setSongKey] = useState<string>(() => {
    if (set) return set.songKey && songs.some((s) => s.key === set.songKey) ? set.songKey : NO_SONG;
    return songs.find((s) => favoriteKeys.has(s.key))?.key ?? songs[0]?.key ?? NO_SONG;
  });
  const [keywords, setKeywords] = useState(set?.keywords ?? '');
  const [language, setLanguage] = useState<CaptionLanguage>(set?.language ?? 'any');
  const [run, setRun] = useState<RunState>({ state: 'idle' });
  const controller = useRef<AbortController | null>(null);
  const model = getClaudeModel(settings.claudeModel);

  useEffect(() => () => controller.current?.abort(), []);

  const start = async () => {
    if (!settings.claudeApiKey) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setRun({ state: 'running' });
    try {
      const result = await generateCaptions(
        {
          apiKey: settings.claudeApiKey,
          model: settings.claudeModel,
          record,
          song: songs.find((s) => s.key === songKey) ?? null,
          keywords,
          language,
          profile: await profileRepository.getProfile(),
          onUsage: (usage) => usageRepository.log(record.id, 'captions', usage).catch(() => {}),
        },
        c.signal,
      );
      const fresh = (await analysisRepository.get(record.id)) ?? record;
      await analysisRepository.save({ ...fresh, captions: result });
      if (c.signal.aborted) return;
      haptics.success();
      setRun({ state: 'idle' });
    } catch (e) {
      if (c.signal.aborted || (e instanceof AnalysisError && e.kind === 'aborted')) return;
      haptics.error();
      setRun({ state: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const running = run.state === 'running';
  const noKey = loaded && !settings.claudeApiKey;

  return (
    <Screen
      footer={
        running ? null : noKey ? (
          <Button label="API-Key einrichten" icon="key" size="lg" fullWidth onPress={() => router.push('/settings')} />
        ) : (
          <View style={styles.footer}>
            <Button
              label={set ? 'Neue Vorschläge' : '5 Vorschläge erstellen'}
              icon={set ? 'refresh-cw' : 'edit-3'}
              variant={set ? 'secondary' : 'primary'}
              size="lg"
              fullWidth
              onPress={start}
            />
            <AppText variant="caption" tone="tertiary" align="center">
              Claude {model.label} · eine Anfrage, meist günstiger als eine Analyse
            </AppText>
          </View>
        )
      }>
      <ScreenHeader title="Bildunterschrift" homeButton />

      <View style={styles.hero}>
        <Image source={{ uri: record.thumbnail }} style={styles.thumb} contentFit="cover" />
        <View style={styles.flex}>
          <AppText variant="title">Text für deine Story</AppText>
          <AppText variant="callout" tone="secondary">
            Fünf Ansätze – jeweils mit Farbe, Schrift, Größe und Position.
          </AppText>
        </View>
      </View>

      <View style={styles.options}>
        {songs.length ? (
          <View style={styles.group}>
            <AppText variant="callout" tone="secondary">
              Zu welchem Song?
            </AppText>
            <View style={styles.chips}>
              {songs.map((s) => (
                <Chip
                  key={s.key}
                  label={`${s.title} – ${s.artist}`.slice(0, 48)}
                  selected={songKey === s.key}
                  onPress={() => setSongKey(s.key)}
                />
              ))}
              <Chip label="Ohne Song" selected={songKey === NO_SONG} onPress={() => setSongKey(NO_SONG)} />
            </View>
          </View>
        ) : null}

        <TextField
          label="Was soll rein? (optional)"
          placeholder="z. B. Berlin, Sommer 26, mit Lena"
          value={keywords}
          onChangeText={setKeywords}
          autoCapitalize="sentences"
          maxLength={200}
          hint="Ort, Datum, Namen oder ein Gedanke – Claude erfindet nichts dazu."
        />

        <Card
          onPress={() => router.push('/taste-profile')}
          accessibilityLabel="Alter und Stil im Profil angeben"
          style={styles.styleRow}>
          <Feather name="user" size={16} color={colors.accent} />
          <View style={styles.flex}>
            <AppText variant="callout">{hasStyle ? 'Dein Stil' : 'Alter & Stil angeben'}</AppText>
            <AppText variant="caption" tone="tertiary" numberOfLines={2}>
              {hasStyle
                ? [profile?.age ? `${profile.age} Jahre` : null, ...(profile?.captionTones ?? []).map((t) => CAPTION_TONE_OPTIONS.find((o) => o.id === t)?.label)]
                    .filter(Boolean)
                    .join(' · ')
                : 'Damit die Texte so klingen, wie du schreibst – im Profil, Schritt 6.'}
            </AppText>
          </View>
          <Feather name="chevron-right" size={16} color={colors.textTertiary} />
        </Card>

        <View style={styles.group}>
          <AppText variant="callout" tone="secondary">
            Sprache
          </AppText>
          <View style={styles.chips}>
            {(Object.keys(CAPTION_LANGUAGES) as CaptionLanguage[]).map((l) => (
              <Chip key={l} label={CAPTION_LANGUAGES[l]} selected={language === l} onPress={() => setLanguage(l)} />
            ))}
          </View>
        </View>
      </View>

      {running ? (
        <View style={styles.progress}>
          <ActivityIndicator color={colors.accent} />
          <AppText variant="heading" align="center">
            Claude schreibt Bildunterschriften …
          </AppText>
          <AppText variant="callout" tone="tertiary" align="center">
            Dabei schaut Claude, wo auf dem Foto Platz für Text ist.
          </AppText>
        </View>
      ) : run.state === 'error' ? (
        <View style={styles.errorBox}>
          <Feather name="alert-circle" size={20} color={colors.danger} />
          <AppText variant="body" tone="secondary" style={styles.flex}>
            {run.message}
          </AppText>
        </View>
      ) : null}

      {!running && set ? (
        <>
          {set.songLabel ? (
            <AppText variant="caption" tone="tertiary">
              Passend zu: {set.songLabel}
            </AppText>
          ) : null}
          <View style={styles.list}>
            {set.captions.map((c, i) => (
              <Animated.View key={`${set.createdAt}-${c.approach}`} entering={FadeInDown.duration(motion.slow).delay(i * motion.stagger)}>
                <CaptionCard caption={c} index={i} thumbnail={record.thumbnail} analysisId={record.id} />
              </Animated.View>
            ))}
          </View>
          <AppText variant="caption" tone="tertiary" align="center">
            Geschrieben von Claude · Kosten ca. {formatUsd(set.usage.costUsd)} · Die Vorschau ist ungefähr – Instagram hat eigene
            Schriften.
          </AppText>
        </>
      ) : null}
    </Screen>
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
  options: { gap: spacing.xl },
  group: { gap: spacing.sm },
  styleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.md },
  progress: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
  errorBox: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSoft,
  },
});
