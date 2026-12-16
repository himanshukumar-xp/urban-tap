import { Ionicons } from "@expo/vector-icons";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState, ErrorBanner, PrimaryButton } from "../../components/common";
import ProviderApprovalBanner from "../../components/ProviderApprovalBanner";
import { useAuth } from "../../context/AuthContext";
import { apiFetch, formatINR, type Booking } from "../../lib/api";
import type { ProviderTabParamList } from "../../navigation/types";
import { cardStyle, colors, radii, spacing, typography } from "../../theme";

type Props = BottomTabScreenProps<ProviderTabParamList, "Available">;

export default function AvailableJobsScreen(_props: Props) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ bookings: Booking[] }>("/bookings/available");
      setJobs(data.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load available jobs.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const acceptJob = async (booking: Booking) => {
    setAcceptingId(booking.id);
    setActionError(null);
    try {
      await apiFetch(`/bookings/${booking.id}/accept`, { method: "PATCH" });
      await load(true);
    } catch (err) {
      // 409 overlap / no-longer-available errors appear in the inline banner.
      setActionError(err instanceof Error ? err.message : "Failed to accept this job.");
    } finally {
      setAcceptingId(null);
    }
  };

  const notApproved = user?.providerStatus !== "APPROVED";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={typography.h2}>Available Jobs</Text>
        <Text style={styles.subtitle}>Open jobs looking for a provider.</Text>
      </View>

      <ProviderApprovalBanner />

      {actionError ? (
        <View style={styles.bannerWrap}>
          <ErrorBanner message={actionError} />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : error && notApproved ? (
        <EmptyState
          icon="briefcase-outline"
            title="Jobs will appear here once approved"
            message="Your account is not approved yet, so available jobs cannot be loaded."
        />
      ) : error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner message={error} />
          <Pressable onPress={() => void load()} style={styles.retryButton}>
            <Text style={styles.retryText}>Tap to retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <EmptyState icon="briefcase-outline" title="No jobs available" message="New booking requests will appear here. Pull to refresh." />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <Text style={styles.serviceName}>{item.service?.name ?? "Service"}</Text>
                <Text style={styles.price}>{formatINR(item.priceSnapshot)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>{item.scheduledDate} · {item.timeSlot}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>{item.address}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="person-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>
                  {item.customer ? `${item.customer.name}${item.customer.phone ? ` · ${item.customer.phone}` : ""}` : "Customer"}
                </Text>
              </View>
              <View style={styles.actionGap}>
                <PrimaryButton
                  title="Accept Job"
                  onPress={() => void acceptJob(item)}
                  loading={acceptingId === item.id}
                  disabled={acceptingId !== null && acceptingId !== item.id}
                />
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  subtitle: { ...typography.muted, marginTop: spacing.xs },
  bannerWrap: { marginHorizontal: spacing.xl, marginTop: spacing.md },
  errorWrap: { marginHorizontal: spacing.xl, marginTop: spacing.lg, gap: spacing.sm },
  retryButton: { alignSelf: "flex-start" },
  retryText: { fontSize: 13, fontWeight: "700", color: colors.accent },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  separator: { height: spacing.md },
  card: { ...cardStyle, padding: spacing.lg },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, marginBottom: spacing.sm },
  serviceName: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.ink },
  price: { fontSize: 16, fontWeight: "800", color: colors.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  metaText: { flex: 1, fontSize: 13, color: colors.muted },
  actionGap: { marginTop: spacing.md },
});
