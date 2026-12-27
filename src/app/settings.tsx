import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ListRow,
  PressableScale,
  Screen,
  ScreenHeader,
  SectionHeader,
  StatusPill,
  TextField,
} from '@/components/ui';
import { useSettings } from '@/data/settings';
import { getStoreStatus, store, type StoreStatus } from '@/data/store';
import { AnalysisError, CLAUDE_MODELS, formatUsd, verifyApiKey } from '@/features/analysis/claude';
import { analysisRepository, useAnalyses } from '@/features/analysis/repository';
import { profileRepository, useFeedback, useProfile } from '@/features/profile/repository';
import { useUsage } from '@/features/usage/repository';
import { confirmAction } from '@/lib/confirm';
import { haptics } from '@/lib/haptics';
import { detectMobileOS, isInstalledWebApp } from '@/lib/pwa';
import { colors, spacing } from '@/theme';

export default function SettingsScreen() {
  const [storage, setStorage] = useState<StoreStatus | null>(null);
  const showInstallHint = Platform.OS === 'web' && !isInstalledWebApp();
  const { records } = useAnalyses();
  const usage = useUsage();
  const { profile } = useProfile();
  const feedback = useFeedback();

  const resetProfile = async () => {
    const ok = await confirmAction(
      'Musikprofil zurücksetzen?',
      'Dein Musikprofil und alles, was SYMPIC aus deinem Feedback gelernt hat, werden gelöscht. Favoriten und Analysen bleiben.',
      'Zurücksetzen',
    );
    if (ok) await profileRepository.resetProfile();
  };

  const clearAnalyses = async () => {
    const ok = await confirmAction(
      'Alle Analysen löschen?',
      `${records.length} gespeicherte Analysen werden von diesem Gerät gelöscht. Das kann nicht rückgängig gemacht werden.`,
      'Löschen',
    );
    if (ok) await analysisRepository.clear();
  };

  useEffect(() => {
    getStoreStatus(store).then(setStorage);
  }, []);

  return (
    <Screen>
      <ScreenHeader title="Einstellungen" />

      {showInstallHint ? <InstallHint /> : null}

      {/* ---------- Bild-KI ---------- */}
      <View style={styles.section}>
        <SectionHeader title="Bild-KI · Claude" />
        <ApiKeyCard />
        <ModelPicker />
        <Card padded={false}>
          <ListRow
            icon="bar-chart-2"
            title="Verbrauch & Kostenprotokoll"
            subtitle={
              usage.loading
                ? '…'
                : `Bisher ca. ${formatUsd(usage.totalUsd)} · ${usage.groups.length} ${usage.groups.length === 1 ? 'Foto' : 'Fotos'}`
            }
            onPress={() => router.push('/usage')}
          />
        </Card>
      </View>

      {/* ---------- Lokale Daten ---------- */}
      <View style={styles.section}>
        <SectionHeader title="Lokale Daten" />
        <Card padded={false}>
          <ListRow
            icon="database"
            title="Lokaler Speicher"
            subtitle={describeStorage(storage)}
            trailing={<StoragePill storage={storage} />}
          />
          <View style={styles.divider} />
          <ListRow
            icon="archive"
            title="Sicherung"
            subtitle="Daten als Datei sichern oder zurückholen"
            onPress={() => router.push('/backup')}
          />
          <View style={styles.divider} />
          <ListRow
            icon="rotate-ccw"
            title="Musikprofil zurücksetzen"
            subtitle={profile || feedback.entries.length ? 'Profil und gelerntes Feedback löschen' : 'Noch kein Profil'}
            destructive
            onPress={profile || feedback.entries.length ? resetProfile : undefined}
          />
          <View style={styles.divider} />
          <ListRow
            icon="trash-2"
            title="Alle Analysen löschen"
            subtitle={records.length ? `${records.length} gespeichert` : 'Keine gespeichert'}
            destructive
            onPress={records.length ? clearAnalyses : undefined}
          />
        </Card>
      </View>

      {/* ---------- Über ---------- */}
      <View style={styles.section}>
        <SectionHeader title="Über" />
        <Card padded={false}>
          <ListRow
            icon="info"
            title="SYMPIC"
            trailing={
              <AppText variant="callout" tone="tertiary">
                Version {Constants.expoConfig?.version ?? '–'}
              </AppText>
            }
          />
          <View style={styles.divider} />
          <ListRow
            icon="shield"
            title="Datenschutz"
            subtitle="Fotos, Analysen, Profil und API-Key werden nur auf deinem Gerät gespeichert. Zur Analyse geht eine verkleinerte Kopie des Fotos an Anthropic (Claude)."
          />
        </Card>
      </View>
    </Screen>
  );
}

type KeyCheck =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ok' }
  | { state: 'error'; message: string };

function maskKey(key: string): string {
  return key.length > 14 ? `${key.slice(0, 7)}…${key.slice(-4)}` : '••••••••';
}

function ApiKeyCard() {
  const { settings, update } = useSettings();
  const [draft, setDraft] = useState('');
  const [check, setCheck] = useState<KeyCheck>({ state: 'idle' });
  const hasKey = settings.claudeApiKey.length > 0;

  const runCheck = async (key: string) => {
    setCheck({ state: 'checking' });
    try {
      await verifyApiKey(key, settings.claudeModel);
      setCheck({ state: 'ok' });
      return true;
    } catch (e) {
      setCheck({ state: 'error', message: e instanceof AnalysisError ? e.message : String(e) });
      return false;
    }
  };

  const save = async () => {
    const key = draft.trim();
    if (!key) return;
    if (await runCheck(key)) {
      update({ claudeApiKey: key });
      setDraft('');
      haptics.success();
    } else {
      haptics.error();
    }
  };

  const remove = async () => {
    const ok = await confirmAction(
      'API-Key entfernen?',
      'Der Key wird von diesem Gerät gelöscht. Bei Anthropic bleibt er gültig – dort kannst du ihn bei Bedarf sperren.',
      'Entfernen',
    );
    if (!ok) return;
    update({ claudeApiKey: '' });
    setCheck({ state: 'idle' });
  };

  const pill =
    check.state === 'checking' ? (
      <StatusPill status="checking" label="Prüfe …" />
    ) : check.state === 'error' ? (
      <StatusPill status="offline" label="Fehler" />
    ) : hasKey ? (
      <StatusPill status="online" label={check.state === 'ok' ? 'Funktioniert' : 'Eingerichtet'} />
    ) : (
      <StatusPill status="idle" label="Kein Key" />
    );

  return (
    <Card style={styles.cardGap}>
      <View style={styles.rowBetween}>
        <AppText variant="heading">API-Key</AppText>
        {pill}
      </View>

      {hasKey ? (
        <>
          <AppText variant="body" style={styles.mono}>
            {maskKey(settings.claudeApiKey)}
          </AppText>
          <AppText variant="callout" tone="secondary">
            Der Key ist nur auf diesem Gerät gespeichert. Jede Analyse kostet je nach Modell ein paar Cent von deinem
            Guthaben bei Anthropic.
          </AppText>
          <View style={styles.buttonRow}>
            <Button
              label="Prüfen"
              icon="check"
              variant="secondary"
              loading={check.state === 'checking'}
              onPress={() => runCheck(settings.claudeApiKey)}
              style={styles.flex}
            />
            <Button label="Entfernen" icon="trash-2" variant="danger" onPress={remove} style={styles.flex} />
          </View>
        </>
      ) : (
        <>
          <AppText variant="callout" tone="secondary">
            Für die Bildanalyse brauchst du einen eigenen Key von Anthropic, dem Anbieter von Claude:
          </AppText>
          <View style={styles.steps}>
            {[
              'Auf platform.claude.com ein Konto anlegen.',
              'Unter „Billing“ ein Guthaben aufladen (z. B. 5\u00a0$). Mehr kann nicht abgebucht werden.',
              'Unter „API Keys“ einen neuen Key erstellen und kopieren.',
              'Hier einfügen und speichern.',
            ].map((step, i) => (
              <View key={step} style={styles.step}>
                <AppText variant="callout" tone="accent" style={styles.stepNo}>
                  {i + 1}
                </AppText>
                <AppText variant="callout" tone="secondary" style={styles.flex}>
                  {step}
                </AppText>
              </View>
            ))}
          </View>
          <Button
            label="platform.claude.com öffnen"
            icon="external-link"
            variant="secondary"
            onPress={() => Linking.openURL('https://platform.claude.com/')}
          />
          <TextField
            label="API-Key"
            placeholder="sk-ant-…"
            value={draft}
            onChangeText={setDraft}
            secureTextEntry
            autoComplete="off"
            textContentType="password"
            onSubmitEditing={save}
            returnKeyType="done"
            hint="Wird nur auf diesem Gerät gespeichert – nie im Code oder bei GitHub."
          />
          <Button
            label="Speichern & prüfen"
            icon="key"
            loading={check.state === 'checking'}
            disabled={!draft.trim()}
            onPress={save}
          />
        </>
      )}

      {check.state === 'error' ? (
        <AppText variant="callout" tone="danger">
          {check.message}
        </AppText>
      ) : null}
    </Card>
  );
}

function ModelPicker() {
  const { settings, update } = useSettings();
  return (
    <Card padded={false}>
      {CLAUDE_MODELS.map((m, i) => {
        const selected = settings.claudeModel === m.id;
        return (
          <View key={m.id}>
            {i > 0 ? <View style={styles.dividerFull} /> : null}
            <PressableScale
              onPress={() => {
                haptics.select();
                update({ claudeModel: m.id });
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${m.label}, ${m.tagline}, ${m.costHint}`}
              scaleTo={0.99}
              style={styles.modelRow}>
              <View style={styles.flex}>
                <AppText variant="bodyMedium">Claude {m.label}</AppText>
                <AppText variant="caption" tone="tertiary">
                  {m.tagline} · {m.costHint}
                </AppText>
              </View>
              <Feather
                name={selected ? 'check-circle' : 'circle'}
                size={20}
                color={selected ? colors.accent : colors.textTertiary}
              />
            </PressableScale>
          </View>
        );
      })}
    </Card>
  );
}

function InstallHint() {
  const os = detectMobileOS();
  const steps =
    os === 'ios'
      ? 'In Safari unten auf „Teilen“ tippen und dann „Zum Home-Bildschirm“ wählen.'
      : os === 'android'
        ? 'In Chrome oben rechts auf ⋮ tippen und dann „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.'
        : 'Öffne diese Seite auf deinem Handy und füge sie über das Browser-Menü zum Home-Bildschirm hinzu.';

  return (
    <Card style={[styles.cardGap, styles.installCard]}>
      <AppText variant="heading">Als App auf den Home-Bildschirm</AppText>
      <AppText variant="callout" tone="secondary">
        {steps} Dann startet SYMPIC im Vollbild wie eine normale App, und deine Daten bleiben zuverlässiger
        gespeichert.
      </AppText>
    </Card>
  );
}

function describeStorage(s: StoreStatus | null): string {
  if (!s) return 'Wird geprüft …';
  if (s.state === 'error') return s.message;
  const { engine, persistent } = s.info;
  if (persistent === true) return `${engine} · dauerhaft gesichert`;
  if (persistent === false) return `${engine} · Browser darf bei Platzmangel löschen`;
  return engine;
}

function StoragePill({ storage }: { storage: StoreStatus | null }) {
  if (!storage) return <StatusPill status="checking" label="Prüfe …" />;
  if (storage.state === 'ready') return <StatusPill status="online" label="Bereit" />;
  return <StatusPill status="offline" label="Fehler" />;
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  cardGap: { gap: spacing.md },
  installCard: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 62 },
  dividerFull: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  steps: { gap: spacing.sm },
  step: { flexDirection: 'row', gap: spacing.md },
  stepNo: { width: 16 },
  modelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
});
