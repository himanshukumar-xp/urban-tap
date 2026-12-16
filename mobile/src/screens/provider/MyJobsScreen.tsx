import { Ionicons } from "@expo/vector-icons";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState, ErrorBanner, PrimaryButton, Stars, StatusPill } from "../../components/common";
import ProviderApprovalBanner from "../../components/ProviderApprovalBanner";
import { apiFetch, formatINR, type Booking } from "../../lib/api";
import type { ProviderTabParamList } from "../../navigation/types";
import { cardStyle, colors, radii, spacing, typography } from "../../theme";

type Props = BottomTabScreenProps<ProviderTabParamList, "MyJobs">;

export default function MyJobsScreen(_props: Props) {
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ bookings: Booking[] }>("/bookings/provider");
      setJobs(data.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your jobs.");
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

  const advanceStatus = async (booking: Booking, status: "IN_PROGRESS" | "COMPLETED") => {
    setBusyId(booking.id);
    setError(null);
    try {
      await apiFetch(`/bookings/${booking.id}/status`, { method: "PATCH", body: { status } });
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update job status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={typography.h2}>My Jobs</Text>
        <Text style={styles.subtitle}>Jobs assigned to you.</Text>
      </View>

      <ProviderApprovalBanner />

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner message={error} />
          <Pressable onPress={() => void load()} style={styles.retryButton}>
            <Text style={styles.retryText}>Tap to retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <EmptyState icon="hammer-outline" title="No jobs yet" message="Accepted jobs will appear here. Check Available Jobs to get started." />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <Text style={styles.serviceName}>{item.service?.name ?? "Service"}</Text>
                <StatusPill status={item.status} />
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>{item.scheduledDate} · {item.timeSlot}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="person-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>
                  {item.customer ? `${item.customer.name}${item.customer.phone ? ` · ${item.customer.phone}` : ""}` : "Customer"}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text style={styles.metaText}>{item.address}</Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.price}>{formatINR(item.priceSnapshot)}</Text>
              </View>

              {item.status === "ACCEPTED" ? (
                <View style={styles.actionGap}>
                  <PrimaryButton title="Start Job" onPress={() => void advanceStatus(item, "IN_PROGRESS")} loading={busyId === item.id} disabled={busyId !== null && busyId !== item.id} />
                </View>
              ) : null}
              {item.status === "IN_PROGRESS" ? (
                <View style={styles.actionGap}>
                  <PrimaryButton title="Mark Completed" onPress={() => void advanceStatus(item, "COMPLETED")} loading={busyId === item.id} disabled={busyId !== null && busyId !== item.id} />
                </View>
              ) : null}
              {item.status === "COMPLETED" && item.review ? (
                <View style={styles.reviewBox}>
                  <Stars value={item.review.rating} size={18} />
                  <Text style={styles.reviewComment}>“{item.review.comment}”</Text>
                </View>
              ) : null}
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
  errorWrap: { marginHorizontal: spacing.xl, marginTop: spacing.md, gap: spacing.sm },
  retryButton: { alignSelf: "flex-start" },
  retryText: { fontSize: 13, fontWeight: "700", color: colors.accent },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  separator: { height: spacing.md },
  card: { ...cardStyle, padding: spacing.lg },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, marginBottom: spacing.sm },
  serviceName: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  metaText: { flex: 1, fontSize: 13, color: colors.muted },
  priceRow: { marginTop: spacing.sm },
  price: { fontSize: 15, fontWeight: "800", color: colors.ink },
  actionGap: { marginTop: spacing.md },
  reviewBox: { marginTop: spacing.md, backgroundColor: colors.bg, borderRadius: radii.md, padding: spacing.md, gap: spacing.sm },
  reviewComment: { fontSize: 13, color: colors.muted, fontStyle: "italic" },
});
