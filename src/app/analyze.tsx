import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText, Button, Screen, ScreenHeader } from '@/components/ui';
import { useSettings } from '@/data/settings';
import { AnalysisError, analyzeWithClaude, getClaudeModel } from '@/features/analysis/claude';
import { draftImages, draftStore, useAnalysisDraft } from '@/features/analysis/draft';
import { prepareImage } from '@/features/analysis/prepareImage';
import { photoRepository } from '@/features/analysis/photos';
import { analysisRepository, newAnalysisId } from '@/features/analysis/repository';
import { usageRepository } from '@/features/usage/repository';
import { haptics } from '@/lib/haptics';
import { colors, motion, radii, spacing } from '@/theme';

type Phase =
  | { step: 'preparing' }
  | { step: 'analyzing' }
  | { step: 'saving' }
  | { step: 'done' }
  | { step: 'error'; message: string; kind: AnalysisError['kind'] };

const STEP_TEXT: Record<'preparing' | 'analyzing' | 'saving' | 'done', string> = {
  preparing: 'Foto wird vorbereitet …',
  analyzing: 'Claude schaut sich dein Foto genau an …',
  saving: 'Analyse wird gespeichert …',
  done: 'Fertig!',
};

/** Upload and effect screens are done: "back" from the result goes straight to the menu. */
function openResult(seriesId: string, done: string[], count: number) {
  router.dismissAll();
  if (count > 1) router.push({ pathname: '/series/[id]', params: { id: seriesId } });
  else router.push({ pathname: '/analysis/[id]', params: { id: done[0] } });
  draftStore.reset();
}

export default function AnalyzeScreen() {
  const draft = useAnalysisDraft();
  const { settings, loaded } = useSettings();
  const [phase, setPhase] = useState<Phase>({ step: 'preparing' });
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState(0);
  // A story series keeps one id; finished photos are not analysed (or paid) again on "retry".
  const series = useRef<{ id: string; done: string[] }>({ id: newAnalysisId(), done: [] });

  const image = draft.image;
  const apiKey = settings.claudeApiKey;
  const images = draftImages(draft);
  const count = images.length;

  const [doneCount, setDoneCount] = useState(0);

  const finish = () => {
    setPhase({ step: 'done' });
    openResult(series.current.id, series.current.done, count);
  };

  useEffect(() => {
    if (!loaded || !image || !apiKey) return;
    const controller = new AbortController();
    (async () => {
      try {
        const list = draftImages(draftStore.get());
        const { effect, context } = draftStore.get();
        for (let i = series.current.done.length; i < list.length; i++) {
          setCurrent(i);
          setPhase({ step: 'preparing' });
          const prepared = await prepareImage(list[i]);
          // Checked before the paid request: a screen that was left (or a dev double-mount) never pays.
          if (controller.signal.aborted) return;

          setPhase({ step: 'analyzing' });
          const id = newAnalysisId();
          const result = await analyzeWithClaude(
            {
              apiKey,
              model: settings.claudeModel,
              imageBase64: prepared.base64,
              mediaType: 'image/jpeg',
              effect,
              context,
            },
            controller.signal,
            // Every billed request goes into the cost log – also one whose result is unusable.
            (usage) => usageRepository.log(id, 'analysis', usage).catch(() => {}),
          );

          setPhase({ step: 'saving' });
          await analysisRepository.save({
            id,
            createdAt: new Date().toISOString(),
            thumbnail: prepared.thumbnail,
            aspect: prepared.width / Math.max(prepared.height, 1),
            effect,
            context: context.trim(),
            analysis: result.analysis,
            edited: false,
            usage: result.usage,
            ...(list.length > 1 ? { series: { id: series.current.id, index: i, count: list.length } } : {}),
          });
          // Sharp copy for the story image – optional, the analysis works without it.
          await photoRepository.put(id, prepared.story).catch(() => {});
          series.current.done.push(id);
          setDoneCount(series.current.done.length);
        }
        haptics.success();
        setPhase({ step: 'done' });
        openResult(series.current.id, series.current.done, list.length);
      } catch (e) {
        if (controller.signal.aborted) return;
        const err =
          e instanceof AnalysisError
            ? e
            : new AnalysisError(e instanceof Error ? e.message : 'Unbekannter Fehler.', 'other');
        if (err.kind === 'aborted') return;
        haptics.error();
        setPhase({ step: 'error', message: err.message, kind: err.kind });
      }
    })();

    return () => controller.abort();
  }, [loaded, image, apiKey, settings.claudeModel, attempt]);

  if (phase.step === 'done') return <Screen>{null}</Screen>;
  if (!image) return <Redirect href="/upload" />;
  if (loaded && !apiKey) return <Redirect href="/settings" />;

  const failed = phase.step === 'error';

  return (
    <Screen
      footer={
        failed ? (
          <View style={styles.footer}>
            {phase.kind === 'key' || phase.kind === 'credit' ? (
              <Button label="Einstellungen öffnen" size="lg" icon="settings" fullWidth onPress={() => router.push('/settings')} />
            ) : null}
            {count > 1 && doneCount > 0 ? (
              <Button
                label={`Mit ${doneCount} fertigen ${doneCount === 1 ? 'Foto' : 'Fotos'} weiter`}
                size="lg"
                icon="arrow-right"
                variant="secondary"
                fullWidth
                onPress={finish}
              />
            ) : null}
            <Button
              label="Erneut versuchen"
              size="lg"
              icon="refresh-cw"
              variant={phase.kind === 'key' || phase.kind === 'credit' ? 'secondary' : 'primary'}
              fullWidth
              onPress={() => setAttempt((a) => a + 1)}
            />
          </View>
        ) : null
      }>
      <ScreenHeader title="Analyse" />

      <Animated.View entering={FadeIn.duration(motion.slow)} style={styles.center}>
        <View style={styles.imageWrap}>
          <Image source={{ uri: (images[current] ?? image).uri }} style={styles.image} contentFit="cover" />
          {!failed ? <ScanLine /> : null}
        </View>

        {failed ? (
          <Animated.View entering={FadeInDown.duration(motion.base)} style={styles.textBlock}>
            <View style={styles.errorIcon}>
              <Feather name="alert-circle" size={22} color={colors.danger} />
            </View>
            <AppText variant="title" align="center">
              {count > 1 ? `Analyse von Foto ${current + 1} fehlgeschlagen` : 'Analyse fehlgeschlagen'}
            </AppText>
            <AppText variant="body" tone="secondary" align="center">
              {phase.message}
            </AppText>
          </Animated.View>
        ) : (
          <View style={styles.textBlock}>
            <AppText key={phase.step} variant="title" align="center">
              {STEP_TEXT[phase.step]}
            </AppText>
            <AppText variant="callout" tone="tertiary" align="center">
              {count > 1 ? `Foto ${current + 1} von ${count} · ` : ''}Claude {getClaudeModel(settings.claudeModel).label} · dauert
              meist 10–30 Sekunden{count > 1 ? ' pro Foto' : ''}
            </AppText>
          </View>
        )}
      </Animated.View>
    </Screen>
  );
}

/** Soft light bar moving over the photo while Claude works. */
function ScanLine() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: 1800 }), -1, true));
  }, [progress]);
  const style = useAnimatedStyle(() => ({ top: `${progress.get() * 92}%` }));
  return <Animated.View pointerEvents="none" style={[styles.scan, style]} />;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.xxl, marginTop: spacing.lg },
  imageWrap: {
    width: 220,
    height: 290,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  image: { width: '100%', height: '100%' },
  scan: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.accent,
    opacity: 0.7,
  },
  textBlock: { gap: spacing.sm, alignItems: 'center', maxWidth: 360 },
  errorIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  footer: { gap: spacing.md },
});
