import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, IconButton } from '@/components/ui';
import { photoRepository } from '@/features/analysis/photos';
import { prepareStoryPhoto } from '@/features/analysis/prepareImage';
import { renderStoryImage } from '@/features/captions/storyImage';
import type { Caption } from '@/features/captions/types';
import { haptics } from '@/lib/haptics';
import { colors, layout, radii, spacing } from '@/theme';

type State =
  | { s: 'loading' }
  | { s: 'needPhoto' }
  | { s: 'ready'; url: string; file: File }
  | { s: 'error'; message: string };

const FILE_NAME = 'sympic-story.jpg';

/** Finished story picture (photo + caption) to save or share – web only. */
export function StoryImageSheet({ analysisId, caption, onClose }: { analysisId: string; caption: Caption; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<State>({ s: 'loading' });
  const urlRef = useRef<string | null>(null);

  const make = async (photoUri: string) => {
    setState({ s: 'loading' });
    try {
      const blob = await renderStoryImage(photoUri, caption);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setState({ s: 'ready', url, file: new File([blob], FILE_NAME, { type: 'image/jpeg' }) });
    } catch (e) {
      setState({ s: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  useEffect(() => {
    let cancelled = false;
    photoRepository
      .get(analysisId)
      .then((p) => {
        if (cancelled) return;
        if (p) make(p.uri);
        else setState({ s: 'needPhoto' });
      })
      .catch(() => !cancelled && setState({ s: 'needPhoto' }));
    return () => {
      cancelled = true;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisId]);

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      const asset = result.canceled ? null : result.assets?.[0];
      if (!asset) return;
      setState({ s: 'loading' });
      const uri = await prepareStoryPhoto({ uri: asset.uri, width: asset.width, height: asset.height });
      await photoRepository.put(analysisId, uri).catch(() => {});
      await make(uri);
    } catch {
      setState({ s: 'error', message: 'Das Foto konnte nicht geladen werden. Bitte versuche es erneut.' });
    }
  };

  const canShare =
    state.s === 'ready' && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [state.file] });

  const share = async () => {
    if (state.s !== 'ready') return;
    try {
      await navigator.share({ files: [state.file] });
      haptics.success();
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') download();
    }
  };

  const download = () => {
    if (state.s !== 'ready') return;
    const a = document.createElement('a');
    a.href = state.url;
    a.download = FILE_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
    haptics.success();
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.head}>
            <AppText variant="heading">Story-Bild</AppText>
            <IconButton icon="x" accessibilityLabel="Story-Bild schließen" onPress={onClose} />
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {state.s === 'loading' ? (
              <View style={styles.center}>
                <ActivityIndicator color={colors.accent} />
                <AppText variant="callout" tone="tertiary">
                  Bild wird erstellt …
                </AppText>
              </View>
            ) : state.s === 'needPhoto' ? (
              <View style={styles.center}>
                <Feather name="image" size={28} color={colors.textTertiary} />
                <AppText variant="body" tone="secondary" align="center">
                  Für ein scharfes Story-Bild brauche ich dieses Foto noch einmal – bei älteren Analysen ist nur ein kleines
                  Vorschaubild gespeichert. Ab jetzt merkt sich SYMPIC das Foto automatisch.
                </AppText>
                <Button label="Foto auswählen" icon="image" onPress={pickPhoto} />
              </View>
            ) : state.s === 'error' ? (
              <View style={styles.center}>
                <Feather name="alert-circle" size={24} color={colors.danger} />
                <AppText variant="body" tone="secondary" align="center">
                  {state.message}
                </AppText>
                <Button label="Anderes Foto wählen" icon="image" variant="secondary" onPress={pickPhoto} />
              </View>
            ) : (
              <>
                <Image
                  source={{ uri: state.url }}
                  style={styles.image}
                  contentFit="contain"
                  accessibilityLabel={`Story-Bild mit „${caption.text}“`}
                />
                <View style={styles.actions}>
                  {canShare ? <Button label="Speichern oder teilen" icon="share" size="lg" fullWidth onPress={share} /> : null}
                  <Button
                    label="Bild herunterladen"
                    icon="download"
                    size="lg"
                    variant={canShare ? 'secondary' : 'primary'}
                    fullWidth
                    onPress={download}
                  />
                </View>
                <AppText variant="caption" tone="tertiary" align="center">
                  {canShare
                    ? 'Auf dem iPhone: „Speichern oder teilen“ → „Bild sichern“.'
                    : 'Auf dem Handy kannst du das Bild auch gedrückt halten und sichern.'}{' '}
                  Dann in Instagram das Bild als Story wählen und den Song mit dem Musik-Sticker hinzufügen.
                </AppText>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center' },
  sheet: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  body: { gap: spacing.lg, paddingBottom: spacing.lg },
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.huge },
  image: {
    width: '100%',
    aspectRatio: 9 / 16,
    maxHeight: 560,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  actions: { gap: spacing.sm },
});
