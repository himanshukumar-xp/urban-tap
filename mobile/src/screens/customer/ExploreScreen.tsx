import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState, ErrorBanner } from "../../components/common";
import { apiFetch, formatINR, type Service } from "../../lib/api";
import type { ExploreStackParamList } from "../../navigation/types";
import { cardStyle, colors, inputStyle, radii, shadowStyle, spacing, typography } from "../../theme";

type Props = NativeStackScreenProps<ExploreStackParamList, "Explore">;

const CATEGORIES = ["All", "Home Cleaning", "Plumbing", "Electrician", "AC Repair"];

export default function ExploreScreen({ navigation }: Props) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (category !== "All") params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const query = params.toString();
      const data = await apiFetch<{ services: Service[]; categories: string[] }>(`/services${query ? `?${query}` : ""}`);
      setServices(data.services);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load services.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, search]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void load();
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [load]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={typography.h2}>Explore services</Text>
        <Text style={styles.subtitle}>What does your home need today?</Text>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search services…"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {CATEGORIES.map((item) => {
            const selected = category === item;
            return (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[styles.chip, selected ? styles.chipActive : null]}
                accessibilityRole="button"
              >
                <Text style={[styles.chipText, selected ? styles.chipTextActive : null]}>{item}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
          data={services}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} colors={[colors.accent]} />}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="No services found"
              message="Try a different search term or category."
            />
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
              onPress={() => navigation.navigate("ServiceDetail", { service: item })}
              accessibilityRole="button"
            >
              <View style={styles.cardTopRow}>
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryPillText}>{item.category}</Text>
                </View>
                <View style={styles.durationRow}>
                  <Ionicons name="time-outline" size={14} color={colors.muted} />
                  <Text style={styles.durationText}>{item.durationMins} min</Text>
                </View>
              </View>
              <Text style={typography.h3}>{item.name}</Text>
              <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
              <View style={styles.cardBottomRow}>
                <Text style={styles.price}>{formatINR(item.basePrice)}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </View>
            </Pressable>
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
  searchWrap: {
    ...inputStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 2 },
  chipsRow: { gap: spacing.sm, paddingVertical: spacing.md },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 1,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  chipTextActive: { color: colors.white },
  errorWrap: { marginHorizontal: spacing.xl, marginBottom: spacing.md, gap: spacing.sm },
  retryButton: { alignSelf: "flex-start" },
  retryText: { fontSize: 13, fontWeight: "700", color: colors.accent },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  separator: { height: spacing.md },
  card: { ...cardStyle, ...shadowStyle, padding: spacing.lg },
  cardPressed: { opacity: 0.85 },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  categoryPill: {
    backgroundColor: colors.accent + "1A",
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  categoryPillText: { fontSize: 11, fontWeight: "700", color: colors.accent },
  durationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  durationText: { fontSize: 12, fontWeight: "600", color: colors.muted },
  description: { ...typography.muted, fontSize: 13, marginTop: 4 },
  cardBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  price: { fontSize: 16, fontWeight: "800", color: colors.ink },
});
