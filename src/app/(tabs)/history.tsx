import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AnalysisRow } from '@/components/analysis/AnalysisRow';
import { AppText, EmptyState, Screen } from '@/components/ui';
import { useAnalyses } from '@/features/analysis/repository';
import { spacing } from '@/theme';

export default function HistoryScreen() {
  const { records, loading } = useAnalyses();

  return (
    <Screen withTabBar>
      <AppText variant="display">Verlauf</AppText>
      {loading ? null : records.length === 0 ? (
        <EmptyState
          icon="clock"
          title="Noch keine Analysen"
          message="Jede Analyse wird hier gespeichert – mit Foto, Stimmung und musikalischer Richtung."
          actionLabel="Erstes Foto analysieren"
          onAction={() => router.push('/upload')}
        />
      ) : (
        <View style={styles.list}>
          {records.map((r) => (
            <AnalysisRow key={r.id} record={r} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
