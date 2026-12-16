import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import { colors, radii, spacing } from "../theme";

export default function ProviderApprovalBanner() {
  const { user } = useAuth();
  if (!user || user.providerStatus === "APPROVED") return null;

  const suspended = user.providerStatus === "SUSPENDED";
  const message = suspended
    ? "Your provider account has been suspended. Please contact Urban Tap support for help."
    : "Your provider account is pending approval. You will be able to accept jobs once an admin approves your account.";

  return (
    <View style={styles.banner}>
      <Ionicons name={suspended ? "alert-circle-outline" : "time-outline"} size={20} color={colors.warningText} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  text: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.warningText },
});
