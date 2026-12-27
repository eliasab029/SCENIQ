import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { AppText, Button, PressableScale, Screen, ScreenHeader } from '@/components/ui';
import { draftImages, draftStore, MAX_SERIES_PHOTOS, useAnalysisDraft } from '@/features/analysis/draft';
import { showMessage } from '@/lib/confirm';
import { haptics } from '@/lib/haptics';
import { colors, layout, motion, radii, spacing } from '@/theme';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.9,
  allowsEditing: false,
};
/** Gallery: up to 5 photos at once – more than one becomes a story series. */
const LIBRARY_OPTIONS: ImagePicker.ImagePickerOptions = {
  ...PICKER_OPTIONS,
  allowsMultipleSelection: true,
  selectionLimit: MAX_SERIES_PHOTOS,
  orderedSelection: true,
};

export default function UploadScreen() {
  const draft = useAnalysisDraft();
  const { image } = draft;
  const images = draftImages(draft);
  const [busy, setBusy] = useState<'library' | 'camera' | null>(null);
  const { width, height } = useWindowDimensions();

  const handleResult = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets?.length) return;
    draftStore.setImages(result.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height })));
    haptics.success();
  };

  const pickFromLibrary = async () => {
    setBusy('library');
    try {
      handleResult(await ImagePicker.launchImageLibraryAsync(LIBRARY_OPTIONS));
    } catch {
      showMessage('Galerie nicht verfügbar', 'Das Foto konnte nicht geladen werden. Bitte versuche es erneut.');
    } finally {
      setBusy(null);
    }
  };

  const takePhoto = async () => {
    setBusy('camera');
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Kamerazugriff benötigt',
          'Erlaube SYMPIC den Zugriff auf die Kamera, um direkt ein Foto aufzunehmen.',
          [
            { text: 'Abbrechen', style: 'cancel' },
            ...(permission.canAskAgain ? [] : [{ text: 'Einstellungen', onPress: () => Linking.openSettings() }]),
          ],
        );
        return;
      }
      handleResult(await ImagePicker.launchCameraAsync(PICKER_OPTIONS));
    } catch {
      showMessage('Kamera nicht verfügbar', 'Auf diesem Gerät kann gerade kein Foto aufgenommen werden.');
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    draftStore.reset();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Preview size: keep aspect ratio, never taller than ~58% of the screen.
  const maxW = Math.min(width, layout.maxContentWidth) - spacing.gutter * 2;
  const maxH = height * 0.58;
  const ratio = image ? image.width / Math.max(image.height, 1) : 4 / 5;
  let previewW = maxW;
  let previewH = previewW / ratio;
  if (previewH > maxH) {
    previewH = maxH;
    previewW = previewH * ratio;
  }

  return (
    <Screen
      footer={
        image ? (
          <Button
            label={images.length > 1 ? `Weiter mit ${images.length} Fotos` : 'Weiter'}
            size="lg"
            icon="arrow-right"
            fullWidth
            onPress={() => router.push('/effect')}
          />
        ) : null
      }>
      <ScreenHeader title="Neues Foto" leading="close" onLeadingPress={close} />

      {!image ? (
        <Animated.View entering={FadeInDown.duration(motion.slow)} style={styles.emptyWrap}>
          <PressableScale
            onPress={pickFromLibrary}
            scaleTo={0.985}
            accessibilityLabel="Foto aus der Galerie wählen"
            style={[styles.dropZone, { height: maxH }]}>
            <View style={styles.dropIcon}>
              <Feather name="image" size={28} color={colors.text} />
            </View>
            <AppText variant="title" align="center">
              Welches Foto wird deine Story?
            </AppText>
            <AppText variant="callout" tone="secondary" align="center" style={styles.dropHint}>
              JPG, PNG oder HEIC. Bis zu {MAX_SERIES_PHOTOS} Fotos auf einmal für eine Story-Reihe. Zur Analyse geht eine
              verkleinerte Kopie an Claude.
            </AppText>
          </PressableScale>

          <View style={styles.actions}>
            <Button
              label="Galerie"
              icon="grid"
              variant="secondary"
              size="lg"
              loading={busy === 'library'}
              disabled={busy !== null}
              onPress={pickFromLibrary}
              style={styles.flex}
            />
            <Button
              label="Kamera"
              icon="camera"
              variant="secondary"
              size="lg"
              loading={busy === 'camera'}
              disabled={busy !== null}
              onPress={takePhoto}
              style={styles.flex}
            />
          </View>
        </Animated.View>
      ) : images.length > 1 ? (
        <Animated.View entering={FadeIn.duration(motion.slow)} style={styles.previewWrap}>
          <View style={styles.grid}>
            {images.map((img, i) => (
              <View key={img.uri + i} style={[styles.gridItem, { width: (maxW - spacing.sm * 2) / 3 }]}>
                <Image source={{ uri: img.uri }} style={styles.gridImage} contentFit="cover" accessibilityLabel={`Foto ${i + 1}`} />
                <View style={styles.gridBadge}>
                  <AppText variant="caption" tone="onAccent">
                    {i + 1}
                  </AppText>
                </View>
                <PressableScale
                  onPress={() => draftStore.setImages(images.filter((_, j) => j !== i))}
                  accessibilityLabel={`Foto ${i + 1} entfernen`}
                  hitSlop={6}
                  style={styles.gridRemove}>
                  <Feather name="x" size={14} color={colors.text} />
                </PressableScale>
              </View>
            ))}
          </View>
          <AppText variant="callout" tone="secondary" align="center">
            Story-Reihe mit {images.length} Fotos – jedes wird einzeln analysiert, die Songs werden aufeinander abgestimmt.
          </AppText>
          <View style={styles.actions}>
            <Button
              label="Fotos tauschen"
              icon="refresh-cw"
              variant="secondary"
              disabled={busy !== null}
              onPress={pickFromLibrary}
              style={styles.flex}
            />
          </View>
        </Animated.View>
      ) : (
        <Animated.View key={image.uri} entering={FadeIn.duration(motion.slow)} style={styles.previewWrap}>
          <Image
            source={{ uri: image.uri }}
            style={[styles.preview, { width: previewW, height: previewH }]}
            contentFit="cover"
            transition={motion.base}
            accessibilityLabel="Ausgewähltes Foto"
          />
          <View style={styles.actions}>
            <Button
              label="Foto tauschen"
              icon="refresh-cw"
              variant="secondary"
              disabled={busy !== null}
              onPress={pickFromLibrary}
              style={styles.flex}
            />
            <Button
              label="Kamera"
              icon="camera"
              variant="secondary"
              disabled={busy !== null}
              onPress={takePhoto}
              style={styles.flex}
            />
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { gap: spacing.lg },
  dropZone: {
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  dropIcon: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  dropHint: { maxWidth: 280 },
  previewWrap: { alignItems: 'center', gap: spacing.lg },
  preview: { borderRadius: radii.xl, backgroundColor: colors.surface },
  actions: { flexDirection: 'row', gap: spacing.md, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignSelf: 'stretch' },
  gridItem: { aspectRatio: 4 / 5 },
  gridImage: { width: '100%', height: '100%', borderRadius: radii.md, backgroundColor: colors.surface },
  gridBadge: {
    position: 'absolute',
    left: spacing.xs + 2,
    top: spacing.xs + 2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: radii.xs,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridRemove: {
    position: 'absolute',
    right: spacing.xs + 2,
    top: spacing.xs + 2,
    width: 26,
    height: 26,
    borderRadius: radii.sm,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
