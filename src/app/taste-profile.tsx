import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, PressableScale, Screen, ScreenHeader, TextField } from '@/components/ui';
import {
  DECADE_OPTIONS,
  DISCOVERY_OPTIONS,
  GENRE_OPTIONS,
  LANGUAGE_OPTIONS,
  POPULARITY_OPTIONS,
} from '@/features/profile/options';
import { emptyProfile, profileRepository, useProfile } from '@/features/profile/repository';
import type { MusicProfile } from '@/features/profile/types';
import { haptics } from '@/lib/haptics';
import { colors, radii, spacing } from '@/theme';

/**
 * Music profile editor. Also used as the first-time setup: opened with `?next=<analysisId>`
 * from "Songs finden", it continues to the recommendations after saving.
 */
export default function TasteProfileScreen() {
  const { profile, loading } = useProfile();
  if (loading) return <Screen>{null}</Screen>;
  return <ProfileEditor key={profile?.updatedAt ?? 'new'} initial={profile} />;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

function ProfileEditor({ initial }: { initial: MusicProfile | null }) {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [p, setP] = useState<MusicProfile>(initial ?? emptyProfile());
  const [artistDraft, setArtistDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const isNew = !initial;

  const set = (patch: Partial<MusicProfile>) => setP((prev) => ({ ...prev, ...patch }));

  const toggleLiked = (g: string) => {
    haptics.select();
    setP((prev) => ({
      ...prev,
      favoriteGenres: toggle(prev.favoriteGenres, g),
      dislikedGenres: prev.dislikedGenres.filter((x) => x !== g),
    }));
  };
  const toggleDisliked = (g: string) => {
    haptics.select();
    setP((prev) => ({
      ...prev,
      dislikedGenres: toggle(prev.dislikedGenres, g),
      favoriteGenres: prev.favoriteGenres.filter((x) => x !== g),
    }));
  };

  const addArtists = () => {
    const names = artistDraft
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (!names.length) return;
    setP((prev) => ({ ...prev, favoriteArtists: [...new Set([...prev.favoriteArtists, ...names])].slice(0, 20) }));
    setArtistDraft('');
  };

  const save = async () => {
    setSaving(true);
    try {
      const pending = artistDraft.trim() ? artistDraft.split(',').map((a) => a.trim()).filter(Boolean) : [];
      await profileRepository.saveProfile({
        ...p,
        favoriteArtists: [...new Set([...p.favoriteArtists, ...pending])].slice(0, 20),
      });
      haptics.success();
      if (next) router.replace({ pathname: '/recommendations/[id]', params: { id: next } });
      else if (router.canGoBack()) router.back();
      else router.replace('/profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button
            label={next ? 'Speichern & Songs finden' : 'Profil speichern'}
            icon={next ? 'music' : 'check'}
            size="lg"
            fullWidth
            loading={saving}
            onPress={save}
          />
          {next && isNew ? (
            <Button
              label="Ohne Profil weiter"
              variant="ghost"
              fullWidth
              onPress={() => router.replace({ pathname: '/recommendations/[id]', params: { id: next } })}
            />
          ) : null}
        </View>
      }>
      <ScreenHeader title="Musikprofil" />

      <View style={styles.intro}>
        <AppText variant="display">{isNew ? 'Was hörst du gern?' : 'Dein Musikgeschmack'}</AppText>
        <AppText variant="body" tone="secondary">
          {isNew
            ? 'Dauert etwa eine Minute. Alles ist optional – je mehr du angibst, desto persönlicher werden die Songs.'
            : 'Ändere hier, was du magst. Dein Feedback zu Songs lernt SCENIQ zusätzlich automatisch.'}
        </AppText>
      </View>

      <Step n={1} title="Genres, die du magst">
        <View style={styles.chips}>
          {GENRE_OPTIONS.map((g) => (
            <Chip key={g} label={g} selected={p.favoriteGenres.includes(g)} onPress={() => toggleLiked(g)} />
          ))}
        </View>
      </Step>

      <Step n={2} title="Geht gar nicht" hint="Diese Genres schlägt SCENIQ nie vor.">
        <View style={styles.chips}>
          {GENRE_OPTIONS.map((g) => (
            <PressableScale
              key={g}
              onPress={() => toggleDisliked(g)}
              accessibilityRole="button"
              accessibilityState={{ selected: p.dislikedGenres.includes(g) }}
              accessibilityLabel={`${g} ausschließen`}
              style={[styles.noChip, p.dislikedGenres.includes(g) && styles.noChipOn]}>
              {p.dislikedGenres.includes(g) ? <Feather name="slash" size={13} color={colors.danger} /> : null}
              <AppText
                variant="callout"
                style={{ color: p.dislikedGenres.includes(g) ? colors.danger : colors.textSecondary }}>
                {g}
              </AppText>
            </PressableScale>
          ))}
        </View>
      </Step>

      <Step n={3} title="Lieblingskünstler" hint="Optional. Mehrere mit Komma trennen.">
        {p.favoriteArtists.length ? (
          <View style={styles.chips}>
            {p.favoriteArtists.map((a) => (
              <PressableScale
                key={a}
                onPress={() => set({ favoriteArtists: p.favoriteArtists.filter((x) => x !== a) })}
                accessibilityLabel={`${a} entfernen`}
                style={styles.artistChip}>
                <AppText variant="callout">{a}</AppText>
                <Feather name="x" size={13} color={colors.textTertiary} />
              </PressableScale>
            ))}
          </View>
        ) : null}
        <View style={styles.artistRow}>
          <View style={styles.flex}>
            <TextField
              label="Künstler"
              placeholder="z. B. Apache 207, SZA, Tame Impala"
              value={artistDraft}
              onChangeText={setArtistDraft}
              onSubmitEditing={addArtists}
              autoCapitalize="words"
              returnKeyType="done"
            />
          </View>
          <Button label="Hinzufügen" variant="secondary" onPress={addArtists} disabled={!artistDraft.trim()} />
        </View>
      </Step>

      <Step n={4} title="Bekannt oder Geheimtipp?">
        <Options options={POPULARITY_OPTIONS} value={p.popularity} onChange={(popularity) => set({ popularity })} />
        <AppText variant="overline" tone="tertiary" uppercase style={styles.subLabel}>
          Entdeckerlust
        </AppText>
        <Options options={DISCOVERY_OPTIONS} value={p.discovery} onChange={(discovery) => set({ discovery })} />
      </Step>

      <Step n={5} title="Jahrzehnte & Sprache" hint="Nichts ausgewählt = alles ist okay.">
        <View style={styles.chips}>
          {DECADE_OPTIONS.map((d) => (
            <Chip key={d} label={d} selected={p.decades.includes(d)} onPress={() => set({ decades: toggle(p.decades, d) })} />
          ))}
        </View>
        <View style={styles.chips}>
          {LANGUAGE_OPTIONS.map((l) => (
            <Chip
              key={l.id}
              label={l.label}
              selected={p.languages.includes(l.id)}
              onPress={() => set({ languages: toggle(p.languages, l.id) })}
            />
          ))}
        </View>
        <TextField
          label="Sonst noch was? (optional)"
          placeholder="z. B. gern Sachen mit Saxophon, keine Balladen"
          value={p.notes}
          onChangeText={(notes) => set({ notes: notes.slice(0, 300) })}
          autoCapitalize="sentences"
          autoCorrect
        />
      </Step>
    </Screen>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepHead}>
        <View style={styles.stepNo}>
          <AppText variant="caption" tone="accent">
            {n}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="heading">{title}</AppText>
          {hint ? (
            <AppText variant="caption" tone="tertiary">
              {hint}
            </AppText>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function Options<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; hint: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.options}>
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <PressableScale
            key={o.id}
            onPress={() => {
              haptics.select();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            scaleTo={0.985}
            style={[styles.option, selected && styles.optionOn]}>
            <View style={styles.flex}>
              <AppText variant="bodyMedium">{o.label}</AppText>
              <AppText variant="caption" tone="tertiary">
                {o.hint}
              </AppText>
            </View>
            <Feather
              name={selected ? 'check-circle' : 'circle'}
              size={18}
              color={selected ? colors.accent : colors.textTertiary}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { gap: spacing.xs },
  intro: { gap: spacing.sm },
  step: { gap: spacing.md },
  stepHead: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  stepNo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  noChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noChipOn: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  artistChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  artistRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  subLabel: { marginTop: spacing.sm },
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
});
