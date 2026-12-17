import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { colors, radii, spacing, typography } from "../theme";

type StatusPalette = { bg: string; text: string };

export function StatusPill({ status }: { status: string }) {
  const palette: StatusPalette =
    (colors.status as unknown as Record<string, StatusPalette>)[status] ?? { bg: colors.border, text: colors.muted };
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.pillText, { color: palette.text }]}>{status.replace("_", " ")}</Text>
    </View>
  );
}

export function ProviderStatusPill({ status }: { status: string | null }) {
  if (!status) return null;
  const palette: StatusPalette =
    (colors.providerStatus as unknown as Record<string, StatusPalette>)[status] ?? { bg: colors.border, text: colors.muted };
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text style={[styles.pillText, { color: palette.text }]}>{status}</Text>
    </View>
  );
}

export function Stars({
  value,
  onPress,
  size = 22,
}: {
  value: number;
  onPress?: (rating: number) => void;
  size?: number;
}) {
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        const icon = (
          <Ionicons
            name={filled ? "star" : "star-outline"}
            size={size}
            color={filled ? colors.star : colors.muted}
          />
        );
        return onPress ? (
          <Pressable key={star} onPress={() => onPress(star)} hitSlop={6} accessibilityLabel={`Rate ${star} stars`}>
            {icon}
          </Pressable>
        ) : (
          <View key={star}>{icon}</View>
        );
      })}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <Ionicons name="alert-circle-outline" size={18} color={colors.errorText} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function WarningBanner({ message }: { message: string }) {
  return (
    <View style={styles.warningBanner}>
      <Ionicons name="time-outline" size={18} color={colors.warningText} />
      <Text style={styles.warningText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ title, message, icon = "file-tray-outline" }: { title: string; message?: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name={icon} size={28} color={colors.muted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && !disabled && !loading ? styles.primaryButtonPressed : null,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <Text style={typography.button}>{title}</Text>
      )}
    </Pressable>
  );
}

export function OutlinedButton({
  title,
  onPress,
  disabled = false,
  danger = false,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.outlinedButton,
        danger ? styles.outlinedButtonDanger : null,
        pressed && !disabled ? styles.outlinedButtonPressed : null,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      <Text style={[typography.button, { color: danger ? colors.errorText : colors.ink }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  pillText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
  starsRow: { flexDirection: "row", gap: 4 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.errorBg,
    borderColor: colors.errorBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.errorText },
  warningBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  warningText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.warningText },
  emptyWrap: { alignItems: "center", paddingHorizontal: spacing.xxl, paddingVertical: spacing.xxxl },
  emptyIconWrap: {
    backgroundColor: colors.bg,
    borderRadius: radii.pill,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: colors.ink, textAlign: "center" },
  emptyMessage: { fontSize: 13, color: colors.muted, textAlign: "center", marginTop: spacing.xs },
  primaryButton: {
    backgroundColor: colors.ink,
    borderRadius: radii.button,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonPressed: { backgroundColor: colors.blackHover },
  outlinedButton: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  outlinedButtonDanger: { borderColor: colors.errorBorder },
  outlinedButtonPressed: { backgroundColor: colors.bg },
  buttonDisabled: { opacity: 0.55 },
});
