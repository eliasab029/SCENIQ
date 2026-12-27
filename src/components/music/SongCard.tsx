import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, IconButton, PressableScale } from '@/components/ui';
import { openSpotify } from '@/features/music/openSpotify';
import { APPROACHES, SONG_SECTIONS, type RecommendedSong } from '@/features/music/types';
import { profileRepository } from '@/features/profile/repository';
import { FEEDBACK_LABELS, type FeedbackKind } from '@/features/profile/types';
import { haptics } from '@/lib/haptics';
import { colors, radii, spacing } from '@/theme';

const FEEDBACK_ICONS: Record<FeedbackKind, keyof typeof Feather.glyphMap> = {
  like: 'thumbs-up',
  dislike: 'thumbs-down',
  more: 'plus-circle',
  not_my_style: 'slash',
};
const FEEDBACK_ORDER: FeedbackKind[] = ['like', 'more', 'dislike', 'not_my_style'];

export function Cover({ url, size }: { url?: string; size: number }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed)
    return (
      <View style={[styles.cover, styles.coverEmpty, { width: size, height: size }]}>
        <Feather name="music" size={size * 0.36} color={colors.textTertiary} />
      </View>
    );
  return (
    <Image
      source={{ uri: url }}
      style={[styles.cover, { width: size, height: size }]}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
      accessibilityLabel="Cover"
    />
  );
}

export function SongCard({
  song,
  feedback,
  favorite,
  index,
}: {
  song: RecommendedSong;
  feedback?: FeedbackKind;
  favorite: boolean;
  index: number;
}) {
  const approach = APPROACHES[song.approach];
  const meta = [song.year, song.genre].filter(Boolean).join(' · ');

  const giveFeedback = (kind: FeedbackKind) => {
    haptics.select();
    profileRepository.setFeedback(song, feedback === kind ? null : kind).catch(() => {});
  };

  return (
    <View style={[styles.card, feedback === 'dislike' || feedback === 'not_my_style' ? styles.cardMuted : null]}>
      <View style={styles.head}>
        <AppText variant="overline" tone="rose" uppercase numberOfLines={1} style={styles.flexText}>
          {String(index + 1).padStart(2, '0')} · {approach.label}
        </AppText>
        <IconButton
          icon="heart"
          size={36}
          accessibilityLabel={favorite ? `${song.title} aus Favoriten entfernen` : `${song.title} zu Favoriten`}
          onPress={() => {
            haptics.tap();
            profileRepository.toggleFavorite(song).catch(() => {});
          }}
          color={favorite ? colors.rose : colors.textSecondary}
          style={favorite ? styles.heartOn : undefined}
        />
      </View>

      <View style={styles.top}>
        <Cover url={song.artworkUrl} size={88} />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={2}>
            {song.title}
          </AppText>
          <AppText variant="bodyMedium" tone="secondary" numberOfLines={1}>
            {song.artist}
          </AppText>
          {meta ? (
            <AppText variant="caption" tone="tertiary" numberOfLines={1}>
              {meta}
            </AppText>
          ) : null}
        </View>
      </View>

      <AppText variant="body" tone="secondary">
        {song.reason}
      </AppText>

      {song.section ? (
        <View style={styles.section} accessibilityLabel={`Stelle für die Story: ${SONG_SECTIONS[song.section]}`}>
          <Feather name="scissors" size={14} color={colors.rose} style={styles.sectionIcon} />
          <AppText variant="callout" tone="secondary" style={styles.flexText}>
            <AppText variant="callout">Stelle für die Story: {SONG_SECTIONS[song.section]}</AppText>
            {song.sectionNote ? ` – ${song.sectionNote}` : ''}
          </AppText>
        </View>
      ) : null}

      <PressableScale
        onPress={() => openSpotify(song)}
        accessibilityLabel={`${song.title} in Spotify suchen`}
        scaleTo={0.98}
        style={styles.spotify}>
        <Feather name="arrow-up-right" size={16} color={colors.textOnAccent} />
        <AppText variant="callout" tone="onAccent">
          In Spotify öffnen
        </AppText>
      </PressableScale>

      <View style={styles.feedbackRow}>
        {FEEDBACK_ORDER.map((kind) => {
          const on = feedback === kind;
          const negative = kind === 'dislike' || kind === 'not_my_style';
          const tint = on ? (negative ? colors.danger : colors.accent) : colors.textTertiary;
          return (
            <PressableScale
              key={kind}
              onPress={() => giveFeedback(kind)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${FEEDBACK_LABELS[kind]}: ${song.title}`}
              style={[styles.fb, on && { borderColor: tint, backgroundColor: negative ? colors.dangerSoft : colors.accentSoft }]}>
              <Feather name={FEEDBACK_ICONS[kind]} size={15} color={tint} />
              <AppText variant="caption" style={{ color: on ? tint : colors.textSecondary }} numberOfLines={1}>
                {FEEDBACK_LABELS[kind]}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  card: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardMuted: { opacity: 0.55 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: -spacing.sm },
  flexText: { flex: 1 },
  top: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  cover: {
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  coverEmpty: { alignItems: 'center', justifyContent: 'center' },
  section: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.roseSoft,
  },
  sectionIcon: { marginTop: 2 },
  heartOn: { backgroundColor: colors.roseSoft, borderColor: colors.rose },
  spotify: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
  },
  feedbackRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fb: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
