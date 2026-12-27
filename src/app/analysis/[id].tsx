import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import {
  AppText,
  Button,
  Card,
  EmptyState,
  IconButton,
  PressableScale,
  Screen,
  ScreenHeader,
  StatusPill,
  goHome,
} from "@/components/ui";
import { formatUsd, modelDisplayName } from "@/features/analysis/claude";
import {
  analysisRepository,
  useAnalysis,
  type AnalysisRecord,
} from "@/features/analysis/repository";
import { LABELS, type ImageAnalysis } from "@/features/analysis/types";
import { getEffect } from "@/features/effects/effects";
import { useProfile } from "@/features/profile/repository";
import { moodTagLabel, type MoodTag } from "@/features/music/vocabulary";
import { confirmAction } from "@/lib/confirm";
import { haptics } from "@/lib/haptics";
import { colors, motion, radii, spacing } from "@/theme";

export default function AnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useAnalysis(id);

  if (record === undefined) return <Screen>{null}</Screen>;
  if (record === null)
    return (
      <Screen>
        <ScreenHeader title="Analyse" />
        <EmptyState
          icon="search"
          title="Analyse nicht gefunden"
          message="Sie wurde gelöscht oder gehört zu einem anderen Gerät."
          actionLabel="Zum Verlauf"
          onAction={() => router.replace("/history")}
        />
      </Screen>
    );

  // Keyed so the edit state resets when another analysis is opened.
  return <AnalysisDetail key={record.id} record={record} />;
}

function AnalysisDetail({ record }: { record: AnalysisRecord }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ImageAnalysis>(record.analysis);
  const [saving, setSaving] = useState(false);
  const { profile, loading: profileLoading } = useProfile();
  const a = editing ? draft : record.analysis;
  const effect = getEffect(record.effect);

  const startEdit = () => {
    setDraft(record.analysis);
    setEditing(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await analysisRepository.save({
        ...record,
        analysis: draft,
        edited: true,
      });
      haptics.success();
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirmAction(
      "Analyse löschen?",
      "Die Analyse wird von diesem Gerät gelöscht.",
      "Löschen",
    );
    if (!ok) return;
    await analysisRepository.remove(record.id);
    if (router.canGoBack()) router.back();
    else router.replace("/history");
  };

  /** Removes one entry from a list field of the draft. */
  const drop = <S extends "content" | "visual" | "mood" | "music">(
    section: S,
    field: keyof ImageAnalysis[S],
    value: string,
  ) =>
    setDraft((d) => {
      const list = d[section][field] as unknown as string[];
      return {
        ...d,
        [section]: { ...d[section], [field]: list.filter((x) => x !== value) },
      };
    });

  const created = new Date(record.createdAt);

  const findSongs = () => {
    // First time without a profile: set it up first, then continue to the songs.
    if (!record.recommendations && !profile)
      router.push({ pathname: "/taste-profile", params: { next: record.id } });
    else
      router.push({
        pathname: "/recommendations/[id]",
        params: { id: record.id },
      });
  };

  return (
    <Screen
      footer={
        editing ? (
          <View style={styles.footerRow}>
            <Button
              label="Abbrechen"
              variant="secondary"
              size="lg"
              onPress={() => setEditing(false)}
              style={styles.flex}
            />
            <Button
              label="Speichern"
              icon="check"
              size="lg"
              loading={saving}
              onPress={save}
              style={styles.flex}
            />
          </View>
        ) : (
          <Button
            label={
              record.recommendations
                ? `${record.recommendations.songs.length} Songs ansehen`
                : "Songs finden"
            }
            size="lg"
            icon="music"
            fullWidth
            disabled={profileLoading}
            onPress={findSongs}
          />
        )
      }
    >
      <ScreenHeader
        title="Analyse"
        trailing={
          editing ? null : (
            <View style={styles.headerActions}>
              <IconButton
                icon="edit-2"
                accessibilityLabel="Analyse korrigieren"
                onPress={startEdit}
              />
              <IconButton
                icon="trash-2"
                accessibilityLabel="Analyse löschen"
                onPress={remove}
              />
              <IconButton
                icon="home"
                accessibilityLabel="Zum Start"
                onPress={goHome}
              />
            </View>
          )
        }
      />

      {editing ? (
        <Card style={styles.editHint}>
          <AppText variant="callout" tone="secondary">
            Tippe auf einen Begriff, um ihn zu entfernen, und auf die Balken, um
            Energie und Stimmung anzupassen.
          </AppText>
        </Card>
      ) : null}

      {/* ---------- Hero ---------- */}
      <Animated.View
        entering={FadeInDown.duration(motion.slow)}
        style={styles.hero}
      >
        <Image
          source={{ uri: record.thumbnail }}
          style={[
            styles.heroImage,
            { aspectRatio: Math.min(Math.max(record.aspect, 0.6), 1.4) },
          ]}
          contentFit="cover"
          accessibilityLabel="Analysiertes Foto"
        />
        <View style={styles.heroText}>
          <AppText variant="body">{a.content.summary}</AppText>
          <View style={styles.metaRow}>
            {effect ? (
              <StatusPill status="planned" label={effect.label} />
            ) : null}
            {record.edited ? (
              <StatusPill status="idle" label="Von dir korrigiert" />
            ) : null}
          </View>
          {record.context ? (
            <AppText variant="caption" tone="tertiary">
              Anlass: {record.context}
            </AppText>
          ) : null}
        </View>
      </Animated.View>

      {record.series ? (
        <Card
          // Back to the overview if we came from there, otherwise open it in place of this screen
          onPress={() =>
            router.dismissTo({
              pathname: "/series/[id]",
              params: { id: record.series!.id },
            })
          }
          accessibilityLabel="Zur Story-Reihe"
          style={styles.seriesRow}
        >
          <Feather name="layers" size={16} color={colors.accent} />
          <AppText variant="callout" style={styles.flex}>
            Story-Reihe · Foto {record.series.index + 1} von{" "}
            {record.series.count}
          </AppText>
          <AppText variant="caption" tone="tertiary">
            Alle Fotos
          </AppText>
          <Feather name="chevron-right" size={16} color={colors.textTertiary} />
        </Card>
      ) : null}

      {a.mood.storyFeeling ? (
        <AppText variant="display" style={styles.quote}>
          „{a.mood.storyFeeling}“
        </AppText>
      ) : null}

      {/* ---------- Stimmung ---------- */}
      <Section title="Stimmung & Wirkung" icon="heart">
        <Meter
          label="Energie"
          left="ruhig"
          right="energiegeladen"
          value={a.mood.energy}
          editable={editing}
          onChange={(v) =>
            setDraft((d) => ({ ...d, mood: { ...d.mood, energy: v } }))
          }
        />
        <Meter
          label="Grundstimmung"
          left="dunkel"
          right="fröhlich"
          value={a.mood.valence}
          editable={editing}
          onChange={(v) =>
            setDraft((d) => ({ ...d, mood: { ...d.mood, valence: v } }))
          }
        />
        <Field label="Atmosphäre">
          <Tags
            items={a.mood.atmosphere}
            editing={editing}
            onRemove={(v) => drop("mood", "atmosphere", v)}
          />
        </Field>
        <Field label="Gefühle beim Betrachten">
          <Tags
            items={a.mood.emotions}
            editing={editing}
            onRemove={(v) => drop("mood", "emotions", v)}
          />
        </Field>
      </Section>

      {/* ---------- Inhalt ---------- */}
      <Section title="Was zu sehen ist" icon="eye">
        <Facts
          rows={[
            ["Art", a.content.sceneType],
            ["Ort", a.content.setting],
            ["Tageszeit", a.content.timeOfDay],
            ["Wetter", a.content.weather],
            ["Situation", a.content.activity],
            [
              "Personen",
              a.content.people.count > 0
                ? `${a.content.people.count}${a.content.people.description ? ` · ${a.content.people.description}` : ""}`
                : "keine",
            ],
          ]}
        />
        <Field label="Motive">
          <Tags
            items={a.content.subjects}
            editing={editing}
            onRemove={(v) => drop("content", "subjects", v)}
          />
        </Field>
      </Section>

      {/* ---------- Visuell ---------- */}
      <Section title="Farben, Licht & Stil" icon="aperture">
        {a.visual.dominantColors.length ? (
          <View style={styles.swatches}>
            {a.visual.dominantColors.map((c) => (
              <View key={c.hex + c.name} style={styles.swatch}>
                <View style={[styles.swatchDot, { backgroundColor: c.hex }]} />
                <AppText
                  variant="caption"
                  tone="tertiary"
                  align="center"
                  numberOfLines={2}
                >
                  {c.name}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.metaRow}>
          <StatusPill
            status="idle"
            label={`Farbtemperatur: ${LABELS.colorTemperature[a.visual.colorTemperature]}`}
          />
          <StatusPill
            status="idle"
            label={`Helligkeit: ${LABELS.brightness[a.visual.brightness]}`}
          />
          <StatusPill
            status="idle"
            label={`Farben: ${LABELS.saturation[a.visual.saturation]}`}
          />
        </View>
        <Facts
          rows={[
            ["Licht", a.visual.lighting],
            ["Bildaufbau", a.visual.composition],
            ["Zeitgefühl", a.visual.eraVibe],
          ]}
        />
        <Field label="Ästhetik">
          <Tags
            items={a.visual.aesthetics}
            editing={editing}
            onRemove={(v) => drop("visual", "aesthetics", v)}
          />
        </Field>
      </Section>

      {/* ---------- Musik ---------- */}
      <Section title="Musikalische Richtung" icon="music">
        <Field label="Genres">
          <Tags
            items={a.music.genres}
            editing={editing}
            onRemove={(v) => drop("music", "genres", v)}
            accent
          />
        </Field>
        <Facts
          rows={[
            [
              "Tempo",
              `${LABELS.tempo[a.music.tempo]} · ${a.music.bpmMin}–${a.music.bpmMax} BPM`,
            ],
            ["Gesang", LABELS.vocals[a.music.vocals]],
            ["Epoche", a.music.eras.join(", ")],
          ]}
        />
        <Field label="Klang">
          <Tags
            items={a.music.instrumentation}
            editing={editing}
            onRemove={(v) => drop("music", "instrumentation", v)}
          />
        </Field>
        {a.music.reasoning ? (
          <Field label="Warum das passt">
            <AppText variant="body" tone="secondary">
              {a.music.reasoning}
            </AppText>
          </Field>
        ) : null}
        {a.music.effectNote ? (
          <Field
            label={effect ? `So wirkt es „${effect.label}“` : "Zur Wirkung"}
          >
            <AppText variant="body" tone="secondary">
              {a.music.effectNote}
            </AppText>
          </Field>
        ) : null}
        {a.music.contrastIdeas.length ? (
          <Field label="Mutige Kontraste">
            {a.music.contrastIdeas.map((idea) => (
              <Bullet
                key={idea}
                text={idea}
                editing={editing}
                onRemove={() => drop("music", "contrastIdeas", idea)}
              />
            ))}
          </Field>
        ) : null}
      </Section>

      {/* ---------- Schlagwörter ---------- */}
      <Section title="Schlagwörter für die Songsuche" icon="hash">
        <Tags
          items={a.tags}
          label={(t) => moodTagLabel(t as MoodTag)}
          editing={editing}
          onRemove={(v) =>
            setDraft((d) => ({ ...d, tags: d.tags.filter((t) => t !== v) }))
          }
        />
      </Section>

      {a.uncertainties.length ? (
        <Section title="Nicht sicher erkannt" icon="help-circle">
          {a.uncertainties.map((u) => (
            <Bullet key={u} text={u} />
          ))}
        </Section>
      ) : null}

      <AppText variant="caption" tone="tertiary" align="center">
        Analysiert von {modelDisplayName(record.usage.model)} am{" "}
        {created.toLocaleDateString("de-DE", { day: "numeric", month: "long" })}{" "}
        um{" "}
        {created.toLocaleTimeString("de-DE", {
          hour: "2-digit",
          minute: "2-digit",
        })}{" "}
        · Kosten ca. {formatUsd(record.usage.costUsd)}
      </AppText>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: keyof typeof Feather.glyphMap;
  children: ReactNode;
}) {
  return (
    <Animated.View entering={FadeInDown.duration(motion.slow)}>
      <Card style={styles.section}>
        <View style={styles.sectionTitle}>
          <Feather name={icon} size={16} color={colors.accent} />
          <AppText variant="heading">{title}</AppText>
        </View>
        {children}
      </Card>
    </Animated.View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText variant="overline" tone="tertiary" uppercase>
        {label}
      </AppText>
      {children}
    </View>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  const visible = rows.filter(([, v]) => v && v !== "unklar");
  if (!visible.length) return null;
  return (
    <View style={styles.facts}>
      {visible.map(([k, v]) => (
        <View key={k} style={styles.fact}>
          <AppText variant="callout" tone="tertiary" style={styles.factKey}>
            {k}
          </AppText>
          <AppText variant="callout" style={styles.flex}>
            {v}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Tags({
  items,
  editing,
  onRemove,
  label = (t) => t,
  accent,
}: {
  items: string[];
  editing: boolean;
  onRemove: (value: string) => void;
  label?: (value: string) => string;
  accent?: boolean;
}) {
  if (!items.length)
    return (
      <AppText variant="callout" tone="tertiary">
        –
      </AppText>
    );
  return (
    <View style={styles.tags}>
      {items.map((item) => (
        <PressableScale
          key={item}
          disabled={!editing}
          onPress={() => {
            haptics.select();
            onRemove(item);
          }}
          accessibilityRole={editing ? "button" : "text"}
          accessibilityLabel={
            editing ? `${label(item)} entfernen` : label(item)
          }
          style={[
            styles.tag,
            accent && styles.tagAccent,
            editing && styles.tagEditing,
          ]}
        >
          <AppText
            variant="callout"
            style={{ color: accent ? colors.text : colors.textSecondary }}
          >
            {label(item)}
          </AppText>
          {editing ? (
            <Feather name="x" size={13} color={colors.textTertiary} />
          ) : null}
        </PressableScale>
      ))}
    </View>
  );
}

function Bullet({
  text,
  editing,
  onRemove,
}: {
  text: string;
  editing?: boolean;
  onRemove?: () => void;
}) {
  return (
    <View style={styles.bullet}>
      <View style={styles.bulletDot} />
      <AppText variant="body" tone="secondary" style={styles.flex}>
        {text}
      </AppText>
      {editing && onRemove ? (
        <IconButton
          icon="x"
          size={28}
          accessibilityLabel="Entfernen"
          onPress={onRemove}
        />
      ) : null}
    </View>
  );
}

const STEPS = [0.1, 0.3, 0.5, 0.7, 0.9];

function Meter({
  label,
  left,
  right,
  value,
  editable,
  onChange,
}: {
  label: string;
  left: string;
  right: string;
  value: number;
  editable: boolean;
  onChange: (v: number) => void;
}) {
  const filled = Math.max(1, Math.round(value * 5));
  return (
    <View style={styles.field}>
      <View style={styles.meterHead}>
        <AppText variant="overline" tone="tertiary" uppercase>
          {label}
        </AppText>
        <AppText variant="caption" tone="tertiary">
          {Math.round(value * 100)} %
        </AppText>
      </View>
      <View style={styles.meter}>
        {STEPS.map((step, i) => (
          <PressableScale
            key={step}
            disabled={!editable}
            onPress={() => {
              haptics.select();
              onChange(step);
            }}
            accessibilityLabel={`${label} auf Stufe ${i + 1} von 5`}
            style={[
              styles.meterSeg,
              i < filled && styles.meterSegOn,
              editable && styles.meterSegEditable,
            ]}
          />
        ))}
      </View>
      <View style={styles.meterHead}>
        <AppText variant="caption" tone="tertiary">
          {left}
        </AppText>
        <AppText variant="caption" tone="tertiary">
          {right}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerRow: { flexDirection: "row", gap: spacing.md },
  headerActions: { flexDirection: "row", gap: spacing.sm },
  seriesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  editHint: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  hero: { flexDirection: "row", gap: spacing.lg, alignItems: "flex-start" },
  heroImage: {
    width: 136,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  heroText: { flex: 1, gap: spacing.sm },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  quote: { color: colors.text },
  section: { gap: spacing.lg },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  field: { gap: spacing.sm },
  facts: { gap: spacing.sm },
  fact: { flexDirection: "row", gap: spacing.md },
  factKey: { width: 84 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  tagAccent: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  tagEditing: { borderStyle: "dashed" },
  swatches: { flexDirection: "row", gap: spacing.md },
  swatch: { flex: 1, alignItems: "center", gap: spacing.xs },
  swatchDot: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  bullet: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  bulletDot: {
    width: 5,
    height: 5,
    backgroundColor: colors.rose,
    marginTop: 9,
  },
  meterHead: { flexDirection: "row", justifyContent: "space-between" },
  meter: { flexDirection: "row", gap: spacing.xs },
  meterSeg: {
    flex: 1,
    height: 8,
    borderRadius: 2,
    backgroundColor: colors.surfaceRaised,
  },
  meterSegOn: { backgroundColor: colors.accent },
  meterSegEditable: { height: 18, borderRadius: radii.xs },
});
