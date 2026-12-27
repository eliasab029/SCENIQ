import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, ScreenHeader } from '@/components/ui';
import { BackupError, createBackup, readBackup, restoreBackup, type BackupSummary } from '@/features/backup/backup';
import { confirmAction, showMessage } from '@/lib/confirm';
import { canShareFile, downloadFile, filesSupported, pickTextFile, reloadApp, shareFile } from '@/lib/files';
import { haptics } from '@/lib/haptics';
import { colors, radii, spacing } from '@/theme';

function describe(s: BackupSummary): string {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return [
    n(s.analyses, 'Analyse', 'Analysen'),
    n(s.favorites, 'Favorit', 'Favoriten'),
    n(s.feedback, 'Feedback', 'Feedbacks'),
    s.profile ? 'Musikprofil' : 'kein Musikprofil',
  ].join(' · ');
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export default function BackupScreen() {
  const [busy, setBusy] = useState<'create' | 'restore' | null>(null);
  const [ready, setReady] = useState<{ file: File; summary: BackupSummary } | null>(null);

  const create = async () => {
    setBusy('create');
    try {
      setReady(await createBackup());
      haptics.success();
    } catch {
      showMessage('Sicherung fehlgeschlagen', 'Die Daten konnten nicht gelesen werden. Bitte versuche es erneut.');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!ready) return;
    if (canShareFile(ready.file)) {
      try {
        await shareFile(ready.file);
        return;
      } catch {
        // fall through to the download
      }
    }
    downloadFile(ready.file);
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const text = await pickTextFile('application/json,.json');
      if (!text) return;
      const { data, summary } = readBackup(text);
      const date = summary.exportedAt ? new Date(summary.exportedAt).toLocaleString('de-DE') : 'unbekannt';
      const ok = await confirmAction(
        'Sicherung einlesen?',
        `Erstellt: ${date}\n${describe(summary)}\n\nDie Einträge werden zu deinen jetzigen Daten hinzugefügt; gleiche Einträge werden durch die Sicherung ersetzt. Nichts wird gelöscht.`,
        'Einlesen',
      );
      if (!ok) return;
      await restoreBackup(data);
      haptics.success();
      showMessage('Sicherung eingelesen', 'Die App lädt jetzt neu, damit alles angezeigt wird.');
      reloadApp();
    } catch (e) {
      haptics.error();
      showMessage('Einlesen fehlgeschlagen', e instanceof BackupError ? e.message : 'Die Datei konnte nicht gelesen werden.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Sicherung" />

      <View style={styles.intro}>
        <AppText variant="display">Deine Daten sichern</AppText>
        <AppText variant="body" tone="secondary">
          SYMPIC speichert alles nur in diesem Browser. Wenn du die Browserdaten löschst oder das Handy wechselst, ist es
          weg – außer du hast eine Sicherung.
        </AppText>
      </View>

      {!filesSupported ? (
        <Card>
          <AppText variant="body" tone="secondary">
            Die Sicherung gibt es bisher nur in der Web-App.
          </AppText>
        </Card>
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.head}>
              <View style={styles.icon}>
                <Feather name="download" size={18} color={colors.accent} />
              </View>
              <View style={styles.flex}>
                <AppText variant="heading">Sicherung erstellen</AppText>
                <AppText variant="callout" tone="secondary">
                  Analysen mit Fotos, Favoriten, Feedback, Musikprofil und Kostenprotokoll als eine Datei. Dein API-Key ist
                  aus Sicherheitsgründen nicht enthalten.
                </AppText>
              </View>
            </View>
            {ready ? (
              <>
                <AppText variant="callout" tone="accent">
                  Fertig: {describe(ready.summary)} · {formatSize(ready.file.size)}
                </AppText>
                <Button
                  label={canShareFile(ready.file) ? 'Sicherung speichern' : 'Sicherung herunterladen'}
                  icon="save"
                  fullWidth
                  onPress={save}
                />
                <AppText variant="caption" tone="tertiary">
                  Auf dem iPhone: „In Dateien sichern“ wählen, z. B. in iCloud Drive.
                </AppText>
              </>
            ) : (
              <Button label="Sicherung erstellen" icon="archive" fullWidth loading={busy === 'create'} onPress={create} />
            )}
          </Card>

          <Card style={styles.card}>
            <View style={styles.head}>
              <View style={styles.icon}>
                <Feather name="upload" size={18} color={colors.accent} />
              </View>
              <View style={styles.flex}>
                <AppText variant="heading">Sicherung einlesen</AppText>
                <AppText variant="callout" tone="secondary">
                  Holt die Daten aus einer SYMPIC-Sicherungsdatei zurück. Deine jetzigen Daten bleiben erhalten.
                </AppText>
              </View>
            </View>
            <Button
              label="Datei auswählen"
              icon="folder"
              variant="secondary"
              fullWidth
              loading={busy === 'restore'}
              onPress={restore}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  intro: { gap: spacing.sm },
  card: { gap: spacing.lg },
  head: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
