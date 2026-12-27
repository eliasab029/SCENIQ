import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, EmptyState, PressableScale, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useSettings } from '@/data/settings';
import { formatUsd, modelDisplayName } from '@/features/analysis/claude';
import { useAnalyses, type AnalysisRecord } from '@/features/analysis/repository';
import { usageRepository, useUsage, type UsageGroup } from '@/features/usage/repository';
import { confirmAction } from '@/lib/confirm';
import { colors, radii, spacing } from '@/theme';

const parseUsd = (text: string) => {
  const n = Number(text.replace(/[^\d,.]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export default function UsageScreen() {
  const { settings, update } = useSettings();
  const { totalUsd, groups, loading } = useUsage();
  const { records } = useAnalyses();
  const [budgetText, setBudgetText] = useState(
    settings.creditBudgetUsd ? String(settings.creditBudgetUsd).replace('.', ',') : '',
  );
  const budget = settings.creditBudgetUsd;
  const left = budget !== null ? Math.max(budget - totalUsd, 0) : null;
  const byId = new Map(records.map((r) => [r.id, r]));

  const reset = async () => {
    const ok = await confirmAction(
      'Zähler zurücksetzen?',
      'Das Kostenprotokoll wird geleert und der Zähler beginnt bei 0 – z. B. nachdem du neues Guthaben aufgeladen hast. Analysen und Songs bleiben.',
      'Zurücksetzen',
    );
    if (ok) await usageRepository.clear();
  };

  return (
    <Screen>
      <ScreenHeader title="Verbrauch" />

      <Card style={styles.summary}>
        <AppText variant="overline" tone="tertiary" uppercase>
          Von SYMPIC verbraucht
        </AppText>
        <AppText variant="display">ca. {formatUsd(totalUsd)}</AppText>
        {budget !== null && left !== null ? (
          <>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.min((totalUsd / budget) * 100, 100)}%` }]} />
            </View>
            <AppText variant="callout" tone="secondary">
              von {formatUsd(budget)} aufgeladen · noch ca. {formatUsd(left)} übrig
            </AppText>
          </>
        ) : null}
        <AppText variant="caption" tone="tertiary">
          Geschätzt aus den Token-Zahlen, die Claude zurückmeldet, und den Listenpreisen. Dein genaues Guthaben steht bei
          Anthropic – dort zählt auch, was du mit dem Key außerhalb von SYMPIC machst.
        </AppText>
        <Button
          label="Guthaben bei Anthropic ansehen"
          icon="external-link"
          variant="secondary"
          fullWidth
          onPress={() => Linking.openURL('https://platform.claude.com/').catch(() => {})}
        />
      </Card>

      <Card style={styles.summary}>
        <TextField
          label="Aufgeladenes Guthaben in $ (optional)"
          hint="Dann zeigt SYMPIC, wie viel ungefähr noch übrig ist."
          placeholder="z. B. 5"
          value={budgetText}
          onChangeText={setBudgetText}
          keyboardType="decimal-pad"
          onSubmitEditing={() => update({ creditBudgetUsd: parseUsd(budgetText) })}
        />
        <Button
          label="Speichern"
          variant="secondary"
          disabled={parseUsd(budgetText) === budget}
          onPress={() => update({ creditBudgetUsd: parseUsd(budgetText) })}
        />
      </Card>

      <AppText variant="heading">Protokoll pro Foto</AppText>
      {loading ? null : groups.length === 0 ? (
        <EmptyState icon="bar-chart-2" title="Noch keine Kosten" message="Nach der ersten Analyse steht hier, was jedes Foto gekostet hat." />
      ) : (
        <View style={styles.list}>
          {groups.map((g) => (
            <UsageRow key={g.analysisId} group={g} record={byId.get(g.analysisId)} />
          ))}
          <Button label="Zähler zurücksetzen" icon="rotate-ccw" variant="ghost" onPress={reset} />
        </View>
      )}
    </Screen>
  );
}

function UsageRow({ group, record }: { group: UsageGroup; record?: AnalysisRecord }) {
  const analyses = group.entries.filter((e) => e.kind === 'analysis');
  const songs = group.entries.filter((e) => e.kind === 'songs');
  const captions = group.entries.filter((e) => e.kind === 'captions');
  const sum = (list: typeof group.entries) => list.reduce((s, e) => s + (e.costUsd ?? 0), 0);
  const date = new Date(group.createdAt).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const models = [...new Set(group.entries.map((e) => modelDisplayName(e.model)))].join(', ');
  const lines = [
    analyses.length ? `Bildanalyse${analyses.length > 1 ? ` ×${analyses.length}` : ''}: ${formatUsd(sum(analyses))}` : null,
    songs.length ? `Songsuche${songs.length > 1 ? ` (${songs.length} Anfragen)` : ''}: ${formatUsd(sum(songs))}` : null,
    captions.length
      ? `Bildunterschrift${captions.length > 1 ? ` (${captions.length} Anfragen)` : ''}: ${formatUsd(sum(captions))}`
      : null,
  ].filter(Boolean);

  const content = (
    <>
      {record ? (
        <Image source={{ uri: record.thumbnail }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <Feather name="image" size={18} color={colors.textTertiary} />
        </View>
      )}
      <View style={styles.flex}>
        <AppText variant="bodyMedium" numberOfLines={1}>
          {record ? record.analysis.content.summary : 'Analyse gelöscht'}
        </AppText>
        <AppText variant="caption" tone="tertiary">
          {date} · {models}
        </AppText>
        {lines.map((l) => (
          <AppText key={l} variant="caption" tone="secondary">
            {l}
          </AppText>
        ))}
      </View>
      <AppText variant="bodyMedium">{formatUsd(group.costUsd)}</AppText>
    </>
  );

  return record ? (
    <PressableScale
      onPress={() => router.push({ pathname: '/analysis/[id]', params: { id: record.id } })}
      accessibilityLabel={`Analyse vom ${date} öffnen`}
      scaleTo={0.985}
      style={styles.row}>
      {content}
    </PressableScale>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  summary: { gap: spacing.md },
  bar: { height: 6, borderRadius: 2, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.accent },
  list: { gap: spacing.sm },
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
  thumb: { width: 44, height: 56, borderRadius: radii.sm, backgroundColor: colors.surfaceRaised },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
});
