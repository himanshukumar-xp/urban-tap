import { Ionicons } from "@expo/vector-icons";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState, ErrorBanner, OutlinedButton, PrimaryButton, Stars, StatusPill } from "../../components/common";
import { apiFetch, formatINR, type Booking } from "../../lib/api";
import type { CustomerTabParamList } from "../../navigation/types";
import { cardStyle, colors, inputStyle, radii, spacing, typography } from "../../theme";

type Props = BottomTabScreenProps<CustomerTabParamList, "Bookings">;

export default function MyBookingsScreen(_props: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ bookings: Booking[] }>("/bookings/my");
      setBookings(data.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings.");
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

  const onCancel = (booking: Booking) => {
    Alert.alert("Cancel booking?", "This pending booking will be cancelled and the slot released.", [
      { text: "Keep Booking", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await apiFetch(`/bookings/${booking.id}/cancel`, { method: "PATCH" });
              await load(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed to cancel booking.");
            }
          })();
        },
      },
    ]);
  };

  const openReview = (booking: Booking) => {
    setReviewTarget(booking);
    setRating(0);
    setComment("");
    setReviewError(null);
  };

  const submitReview = async () => {
    if (!reviewTarget) return;
    if (rating < 1) {
      setReviewError("Please tap a star rating first.");
      return;
    }
    if (comment.trim().length < 2) {
      setReviewError("Please add a short comment (at least 2 characters).");
      return;
    }
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      await apiFetch(`/bookings/${reviewTarget.id}/review`, {
        method: "POST",
        body: { rating, comment: comment.trim() },
      });
      setReviewTarget(null);
      await load(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={typography.h2}>My Bookings</Text>
        <Text style={styles.subtitle}>Track and manage your appointments.</Text>
      </View>

      {error ? (
        <View style={styles.errorWrap}>
          <ErrorBanner message={error} />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <EmptyState icon="calendar-outline" title="No bookings yet" message="Explore services and book your first appointment." />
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
                <Text style={styles.metaText}>{item.provider ? item.provider.name : "Provider not assigned yet"}</Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.price}>{formatINR(item.priceSnapshot)}</Text>
              </View>

              {item.status === "PENDING" ? (
                <View style={styles.actionGap}>
                  <OutlinedButton title="Cancel Booking" danger onPress={() => onCancel(item)} />
                </View>
              ) : null}

              {item.status === "COMPLETED" && !item.review ? (
                <View style={styles.actionGap}>
                  <PrimaryButton title="Rate Service" onPress={() => openReview(item)} />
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

      <Modal visible={reviewTarget !== null} transparent animationType="fade" onRequestClose={() => setReviewTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={typography.h3}>Rate Service</Text>
            <Text style={styles.modalSubtitle}>{reviewTarget?.service?.name ?? "Your booking"}</Text>
            {reviewError ? (
              <View style={styles.modalError}>
                <ErrorBanner message={reviewError} />
              </View>
            ) : null}
            <View style={styles.starsWrap}>
              <Stars value={rating} onPress={setRating} size={34} />
            </View>
            <Text style={[typography.label, styles.commentLabel]}>Your Review</Text>
            <TextInput
              style={[inputStyle, styles.commentInput]}
              value={comment}
              onChangeText={setComment}
              placeholder="How was the service?"
              placeholderTextColor={colors.muted}
              multiline
              textAlignVertical="top"
              maxLength={500}
            />
            <View style={styles.modalActions}>
              <View style={styles.modalButton}>
                <OutlinedButton title="Cancel" onPress={() => setReviewTarget(null)} disabled={reviewSubmitting} />
              </View>
              <View style={styles.modalButton}>
                <PrimaryButton title="Submit Review" onPress={submitReview} loading={reviewSubmitting} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  subtitle: { ...typography.muted, marginTop: spacing.xs },
  errorWrap: { marginHorizontal: spacing.xl, marginTop: spacing.md },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  separator: { height: spacing.md },
  card: { ...cardStyle, padding: spacing.lg },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, marginBottom: spacing.sm },
  serviceName: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  metaText: { fontSize: 13, color: colors.muted },
  priceRow: { marginTop: spacing.sm },
  price: { fontSize: 15, fontWeight: "800", color: colors.ink },
  actionGap: { marginTop: spacing.md },
  reviewBox: { marginTop: spacing.md, backgroundColor: colors.bg, borderRadius: radii.md, padding: spacing.md, gap: spacing.sm },
  reviewComment: { fontSize: 13, color: colors.muted, fontStyle: "italic" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", paddingHorizontal: spacing.xl },
  modalCard: { backgroundColor: colors.card, borderRadius: radii.card, padding: spacing.xl },
  modalSubtitle: { ...typography.muted, marginTop: spacing.xs },
  modalError: { marginTop: spacing.md },
  starsWrap: { alignItems: "center", marginVertical: spacing.lg },
  commentLabel: { marginBottom: spacing.sm },
  commentInput: { minHeight: 84 },
  modalActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xl },
  modalButton: { flex: 1 },
});
