import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { ErrorBanner, PrimaryButton } from "../../components/common";
import { apiFetch, formatINR, type Booking } from "../../lib/api";
import type { ExploreStackParamList } from "../../navigation/types";
import { cardStyle, colors, inputStyle, radii, spacing, typography } from "../../theme";

type Props = NativeStackScreenProps<ExploreStackParamList, "ServiceDetail">;

const TIME_SLOTS = ["09:00-11:00", "11:00-13:00", "14:00-16:00", "16:00-18:00"] as const;

function formatDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export default function ServiceDetailScreen({ navigation, route }: Props) {
  const { service } = route.params;
  const insets = useSafeAreaInsets();
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const days = useMemo(() => {
    const result: Array<{ key: string; weekday: string; day: string }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      result.push({
        key: formatDateKey(d),
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
        day: String(d.getDate()),
      });
    }
    return result;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() => formatDateKey(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<string>(TIME_SLOTS[0]);

  const onConfirm = async () => {
    setError(null);
    if (address.trim().length < 5) {
      setError("Please enter a complete service address (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch<{ booking: Booking }>("/bookings", {
        method: "POST",
        body: {
          serviceId: service.id,
          address: address.trim(),
          scheduledDate: selectedDate,
          timeSlot: selectedSlot,
          notes: notes.trim() ? notes.trim() : undefined,
        },
      });
      Alert.alert("Booking confirmed", "Your booking is pending. A provider will accept it shortly.", [
        {
          text: "View My Bookings",
          onPress: () => {
            const parent = navigation.getParent();
            if (parent) parent.navigate("Bookings" as never);
            else navigation.goBack();
          },
        },
        { text: "Done", style: "cancel", onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      // 409 duplicate-slot errors from the API are shown clearly in the banner below.
      setError(err instanceof Error ? err.message : "Failed to confirm booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryPillText}>{service.category}</Text>
              </View>
              <View style={styles.durationRow}>
                <Ionicons name="time-outline" size={14} color={colors.muted} />
                <Text style={styles.durationText}>{service.durationMins} min</Text>
              </View>
            </View>
            <Text style={typography.h2}>{service.name}</Text>
            <Text style={styles.description}>{service.description}</Text>
          </View>

          {error ? (
            <View style={styles.errorWrap}>
              <ErrorBanner message={error} />
            </View>
          ) : null}

          <Text style={[typography.label, styles.sectionLabel]}>Service Address</Text>
          <TextInput
            style={[inputStyle, styles.addressInput]}
            value={address}
            onChangeText={setAddress}
            placeholder="Flat, street, area, city…"
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
          />

          <Text style={[typography.label, styles.sectionLabel]}>Select Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
            {days.map((day) => {
              const selected = selectedDate === day.key;
              return (
                <Pressable
                  key={day.key}
                  onPress={() => setSelectedDate(day.key)}
                  style={[styles.dayChip, selected ? styles.dayChipActive : null]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.dayWeekday, selected ? styles.dayTextActive : null]}>{day.weekday}</Text>
                  <Text style={[styles.dayNumber, selected ? styles.dayTextActive : null]}>{day.day}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[typography.label, styles.sectionLabel]}>Select Time Slot</Text>
          <View style={styles.slotsGrid}>
            {TIME_SLOTS.map((slot) => {
              const selected = selectedSlot === slot;
              return (
                <Pressable
                  key={slot}
                  onPress={() => setSelectedSlot(slot)}
                  style={[styles.slotChip, selected ? styles.slotChipActive : null]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.slotText, selected ? styles.slotTextActive : null]}>{slot}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[typography.label, styles.sectionLabel]}>Notes (optional)</Text>
          <TextInput
            style={[inputStyle, styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Anything the provider should know…"
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
          />
        </ScrollView>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.priceWrap}>
            <Text style={typography.caption}>Total</Text>
            <Text style={styles.price}>{formatINR(service.basePrice)}</Text>
          </View>
          <View style={styles.confirmButtonWrap}>
            <PrimaryButton title="Confirm Booking" onPress={onConfirm} loading={submitting} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  summaryCard: { ...cardStyle, padding: spacing.lg },
  summaryTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  categoryPill: { backgroundColor: colors.accent + "1A", borderRadius: radii.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 4 },
  categoryPillText: { fontSize: 11, fontWeight: "700", color: colors.accent },
  durationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  durationText: { fontSize: 12, fontWeight: "600", color: colors.muted },
  description: { ...typography.muted, marginTop: spacing.xs },
  errorWrap: { marginTop: spacing.lg },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  addressInput: { minHeight: 56 },
  notesInput: { minHeight: 64 },
  daysRow: { gap: spacing.sm, paddingVertical: 2 },
  dayChip: {
    width: 56,
    alignItems: "center",
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    paddingVertical: spacing.md,
  },
  dayChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayWeekday: { fontSize: 11, fontWeight: "600", color: colors.muted },
  dayNumber: { fontSize: 17, fontWeight: "800", color: colors.ink, marginTop: 2 },
  dayTextActive: { color: colors.white },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  slotChip: {
    width: "48%",
    alignItems: "center",
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingVertical: 14,
  },
  slotChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  slotText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  slotTextActive: { color: colors.white },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    backgroundColor: colors.card,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  priceWrap: { gap: 2 },
  price: { fontSize: 18, fontWeight: "800", color: colors.ink },
  confirmButtonWrap: { flex: 1 },
});
