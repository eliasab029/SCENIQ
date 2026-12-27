import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { draftStore, useAnalysisDraft } from '@/features/analysis/draft';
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

export default function AnalyzeScreen() {
  const draft = useAnalysisDraft();
  const { settings, loaded } = useSettings();
  const [phase, setPhase] = useState<Phase>({ step: 'preparing' });
  const [attempt, setAttempt] = useState(0);

  const image = draft.image;
  const apiKey = settings.claudeApiKey;

  useEffect(() => {
    if (!loaded || !image || !apiKey) return;
    const controller = new AbortController();
    (async () => {
      try {
        setPhase({ step: 'preparing' });
        const prepared = await prepareImage(image);
        // Checked before the paid request: a screen that was left (or a dev double-mount) never pays.
        if (controller.signal.aborted) return;

        setPhase({ step: 'analyzing' });
        const { effect, context } = draftStore.get();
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
        });
        // Sharp copy for the story image – optional, the analysis works without it.
        await photoRepository.put(id, prepared.story).catch(() => {});
        haptics.success();
        setPhase({ step: 'done' });
        // Upload and effect screens are done: "back" from the result goes straight to the menu.
        router.dismissAll();
        router.push({ pathname: '/analysis/[id]', params: { id } });
        draftStore.reset();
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
          <Image source={{ uri: image.uri }} style={styles.image} contentFit="cover" />
          {!failed ? <ScanLine /> : null}
        </View>

        {failed ? (
          <Animated.View entering={FadeInDown.duration(motion.base)} style={styles.textBlock}>
            <View style={styles.errorIcon}>
              <Feather name="alert-circle" size={22} color={colors.danger} />
            </View>
            <AppText variant="title" align="center">
              Analyse fehlgeschlagen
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
              Claude {getClaudeModel(settings.claudeModel).label} · dauert meist 10–30 Sekunden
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
