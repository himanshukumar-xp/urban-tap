import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner, PrimaryButton } from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import type { RegisterPayload } from "../../lib/api";
import type { AuthStackParamList } from "../../navigation/types";
import { colors, inputStyle, radii, spacing, typography } from "../../theme";

type Props = NativeStackScreenProps<AuthStackParamList, "Register">;

export default function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterPayload["role"]>("CUSTOMER");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onRegister = async () => {
    setError(null);
    if (name.trim().length < 2) return setError("Please enter your full name (at least 2 characters).");
    if (!email.trim().includes("@")) return setError("Please enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    setLoading(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() ? phone.trim() : undefined,
        role,
      });
      // RootNavigator switches stacks automatically once a user is set.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.backButton} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
            <Ionicons name="arrow-back" size={22} color={colors.ink} />
          </Pressable>
          <Text style={typography.h1}>Create account</Text>
          <Text style={styles.subtitle}>Book trusted home services in minutes.</Text>

          {error ? (
            <View style={styles.errorWrap}>
              <ErrorBanner message={error} />
            </View>
          ) : null}

          <Text style={[typography.label, styles.labelGap]}>I am a</Text>
          <View style={styles.segmented}>
            <Pressable
              style={[styles.segment, role === "CUSTOMER" ? styles.segmentActive : null]}
              onPress={() => setRole("CUSTOMER")}
              accessibilityRole="button"
            >
              <Text style={[styles.segmentText, role === "CUSTOMER" ? styles.segmentTextActive : null]}>Customer</Text>
            </Pressable>
            <Pressable
              style={[styles.segment, role === "PROVIDER" ? styles.segmentActive : null]}
              onPress={() => setRole("PROVIDER")}
              accessibilityRole="button"
            >
              <Text style={[styles.segmentText, role === "PROVIDER" ? styles.segmentTextActive : null]}>Provider</Text>
            </Pressable>
          </View>

          <Text style={[typography.label, styles.labelGap]}>Full Name</Text>
          <TextInput style={[inputStyle, styles.input]} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.muted} autoCapitalize="words" />

          <Text style={[typography.label, styles.labelGap]}>Email</Text>
          <TextInput style={[inputStyle, styles.input]} value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" />

          <Text style={[typography.label, styles.labelGap]}>Phone (optional)</Text>
          <TextInput style={[inputStyle, styles.input]} value={phone} onChangeText={setPhone} placeholder="98765 43210" placeholderTextColor={colors.muted} keyboardType="phone-pad" textContentType="telephoneNumber" />

          <Text style={[typography.label, styles.labelGap]}>Password</Text>
          <TextInput style={[inputStyle, styles.input]} value={password} onChangeText={setPassword} placeholder="At least 6 characters" placeholderTextColor={colors.muted} secureTextEntry textContentType="newPassword" />

          <View style={styles.buttonGap}>
            <PrimaryButton title="Create Account" onPress={onRegister} loading={loading} />
          </View>

          <Pressable style={styles.loginLink} onPress={() => navigation.goBack()}>
            <Text style={typography.muted}>
              Already have an account? <Text style={styles.loginAccent}>Sign In</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  backButton: { alignSelf: "flex-start", padding: spacing.sm, marginLeft: -spacing.sm, marginBottom: spacing.md },
  subtitle: { ...typography.muted, marginTop: spacing.xs },
  errorWrap: { marginTop: spacing.lg },
  labelGap: { marginTop: spacing.xl },
  input: { marginTop: spacing.sm },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    padding: 4,
    marginTop: spacing.sm,
    gap: 4,
  },
  segment: { flex: 1, alignItems: "center", borderRadius: radii.sm + 2, paddingVertical: 10 },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  segmentTextActive: { color: colors.white },
  buttonGap: { marginTop: spacing.xxl },
  loginLink: { alignItems: "center", marginTop: spacing.xl, paddingVertical: spacing.sm },
  loginAccent: { color: colors.accent, fontWeight: "700" },
});
