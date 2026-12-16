import { Ionicons } from "@expo/vector-icons";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProviderStatusPill } from "../../components/common";
import ProviderApprovalBanner from "../../components/ProviderApprovalBanner";
import { useAuth } from "../../context/AuthContext";
import type { ProviderTabParamList } from "../../navigation/types";
import { cardStyle, colors, radii, spacing, typography } from "../../theme";

type Props = BottomTabScreenProps<ProviderTabParamList, "Profile">;

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function ProviderProfileScreen(_props: Props) {
  const { user, logout, refreshUser } = useAuth();

  useFocusEffect(
    useCallback(() => {
      void refreshUser().catch(() => undefined);
    }, [refreshUser]),
  );

  if (!user) return null;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={typography.h2}>Profile</Text>
        <ProviderApprovalBanner />
        <View style={styles.bannerSpacer} />
        <View style={styles.card}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(user.name)}</Text>
          </View>
          <Text style={typography.h3}>{user.name}</Text>
          <View style={styles.statusPillWrap}>
            <ProviderStatusPill status={user.providerStatus} />
          </View>
          <View style={styles.details}>
            <DetailRow icon="mail-outline" label="Email" value={user.email} />
            <DetailRow icon="call-outline" label="Phone" value={user.phone ?? "Not provided"} />
            <DetailRow icon="briefcase-outline" label="Role" value="Provider" />
          </View>
        </View>
        <Pressable style={({ pressed }) => [styles.signOutButton, pressed ? styles.signOutPressed : null]} onPress={() => void logout()} accessibilityRole="button">
          <Ionicons name="log-out-outline" size={18} color={colors.errorText} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={18} color={colors.muted} />
      <View style={styles.detailTextWrap}>
        <Text style={typography.captionBold}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  bannerSpacer: { height: spacing.md },
  card: { ...cardStyle, alignItems: "center", padding: spacing.xxl },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  avatarText: { fontSize: 24, fontWeight: "800", color: colors.white },
  statusPillWrap: { marginTop: spacing.sm },
  details: { alignSelf: "stretch", marginTop: spacing.xl, gap: spacing.lg },
  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  detailTextWrap: { flex: 1 },
  detailValue: { fontSize: 14, fontWeight: "600", color: colors.ink, marginTop: 1 },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.xl,
    backgroundColor: colors.card,
    borderColor: colors.errorBorder,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingVertical: 14,
  },
  signOutPressed: { backgroundColor: colors.errorBg },
  signOutText: { fontSize: 15, fontWeight: "700", color: colors.errorText },
});
