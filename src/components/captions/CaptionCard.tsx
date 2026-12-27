import { Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Button } from "@/components/ui";
import {
  CAPTION_APPROACHES,
  CAPTION_FONTS,
  CAPTION_POSITIONS,
  CAPTION_SIZES,
  type Caption,
} from "@/features/captions/types";
import { storyImageSupported } from "@/features/captions/storyImage";
import { haptics } from "@/lib/haptics";
import { colors, radii, spacing } from "@/theme";

import { StoryImageSheet } from "./StoryImageSheet";
import { StoryPreview } from "./StoryPreview";

export function CaptionCard({
  caption,
  index,
  thumbnail,
  analysisId,
}: {
  caption: Caption;
  index: number;
  thumbnail: string;
  analysisId: string;
}) {
  const approach = CAPTION_APPROACHES[caption.approach];
  const [storyOpen, setStoryOpen] = useState(false);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 2200);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      const ok = await Clipboard.setStringAsync(caption.text);
      if (ok === false) throw new Error("denied");
      haptics.success();
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <View style={styles.card}>
      <AppText variant="overline" tone="rose" uppercase>
        {String(index + 1).padStart(2, "0")} · {approach.label}
      </AppText>

      <View style={styles.row}>
        <StoryPreview uri={thumbnail} caption={caption} width={136} />
        <View style={styles.details}>
          <AppText variant="title" selectable>
            „{caption.text}“
          </AppText>
          <Detail icon="droplet" label="Farbe">
            <View style={styles.colorRow}>
              <View
                style={[styles.swatch, { backgroundColor: caption.color.hex }]}
              />
              <AppText variant="callout" style={styles.flex}>
                {caption.color.name}{" "}
                <AppText variant="caption" tone="tertiary">
                  {caption.color.hex}
                </AppText>
              </AppText>
            </View>
          </Detail>
          <Detail icon="type" label="Schrift">
            <AppText variant="callout">
              {CAPTION_FONTS[caption.font]} · {CAPTION_SIZES[caption.size]}
            </AppText>
          </Detail>
          <Detail icon="move" label="Position">
            <AppText variant="callout">
              {CAPTION_POSITIONS[caption.position]}
            </AppText>
          </Detail>
        </View>
      </View>

      {caption.tip ? (
        <AppText variant="body" tone="secondary">
          {caption.tip}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        {storyImageSupported ? (
          <Button
            label="Als Story-Bild"
            icon="image"
            onPress={() => setStoryOpen(true)}
          />
        ) : null}
        <Button
          label={
            copied === "ok"
              ? "Kopiert"
              : copied === "failed"
                ? "Kopieren nicht möglich – Text gedrückt halten"
                : "Text kopieren"
          }
          icon={copied === "ok" ? "check" : "copy"}
          variant="secondary"
          onPress={copy}
          accessibilityHint={`Kopiert „${caption.text}“ in die Zwischenablage`}
        />
      </View>
      {storyOpen ? (
        <StoryImageSheet
          analysisId={analysisId}
          caption={caption}
          onClose={() => setStoryOpen(false)}
        />
      ) : null}
    </View>
  );
}

function Detail({
  icon,
  label,
  children,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.detail}>
      <View style={styles.detailHead}>
        <Feather name={icon} size={12} color={colors.textTertiary} />
        <AppText variant="caption" tone="tertiary">
          {label}
        </AppText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  actions: { gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.lg, alignItems: "flex-start" },
  details: { flex: 1, gap: spacing.md },
  detail: { gap: 2 },
  detailHead: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  colorRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  swatch: {
    width: 16,
    height: 16,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
});
