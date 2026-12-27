import { StyleSheet, View } from 'react-native';

import { Cover } from '@/components/music/SongCard';
import { AppText, EmptyState, IconButton, PressableScale, Screen } from '@/components/ui';
import { openSpotify } from '@/features/music/openSpotify';
import { profileRepository, useFavorites } from '@/features/profile/repository';
import { colors, radii, spacing } from '@/theme';

export default function FavoritesScreen() {
  const { favorites, loading } = useFavorites();

  return (
    <Screen withTabBar>
      <AppText variant="display">Favoriten</AppText>
      {loading ? null : favorites.length === 0 ? (
        <EmptyState
          icon="heart"
          title="Noch keine Favoriten"
          message="Markiere Songs in deinen Empfehlungen mit dem Herz, um sie hier zu sammeln."
        />
      ) : (
        <View style={styles.list}>
          {favorites.map(({ id, song }) => (
            <View key={id} style={styles.row}>
              <PressableScale
                onPress={() => openSpotify(song)}
                accessibilityLabel={`${song.title} von ${song.artist} in Spotify öffnen`}
                scaleTo={0.985}
                style={styles.main}>
                <Cover url={song.artworkUrl} size={52} />
                <View style={styles.text}>
                  <AppText variant="bodyMedium" numberOfLines={1}>
                    {song.title}
                  </AppText>
                  <AppText variant="callout" tone="secondary" numberOfLines={1}>
                    {song.artist}
                  </AppText>
                  <AppText variant="caption" tone="accent">
                    In Spotify öffnen
                  </AppText>
                </View>
              </PressableScale>
              <IconButton
                icon="x"
                accessibilityLabel={`${song.title} aus Favoriten entfernen`}
                onPress={() => profileRepository.toggleFavorite(song).catch(() => {})}
              />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
