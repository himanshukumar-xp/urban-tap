import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner, PrimaryButton } from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import type { AuthStackParamList } from "../../navigation/types";
import { colors, inputStyle, radii, spacing, typography } from "../../theme";

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const onSignIn = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      // RootNavigator switches stacks automatically once a user is set.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoBox}>
              <Ionicons name="construct" size={26} color={colors.white} />
            </View>
            <Text style={typography.h1}>Urban Tap</Text>
            <Text style={styles.subtitle}>Home services, on demand.</Text>
          </View>

          {error ? (
            <View style={styles.errorWrap}>
              <ErrorBanner message={error} />
            </View>
          ) : null}

          <Text style={typography.label}>Email</Text>
          <TextInput
            style={[inputStyle, styles.input]}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
          />

          <Text style={[typography.label, styles.labelGap]}>Password</Text>
          <TextInput
            style={[inputStyle, styles.input]}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor={colors.muted}
            secureTextEntry
            textContentType="password"
          />

          <View style={styles.buttonGap}>
            <PrimaryButton title="Sign In" onPress={onSignIn} loading={loading} />
          </View>

          <View style={styles.demoBox}>
            <Pressable style={styles.demoHeader} onPress={() => setDemoOpen((v) => !v)} accessibilityRole="button">
              <Text style={styles.demoTitle}>Demo Accounts</Text>
              <Ionicons name={demoOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
            </Pressable>
            {demoOpen ? (
              <View style={styles.demoBody}>
                <DemoRow
                  label="Customer"
                  email="customer@urbanmvp.com"
                  onFill={() => fillDemo("customer@urbanmvp.com", "Customer@123")}
                />
                <DemoRow
                  label="Provider 1"
                  email="provider1@urbanmvp.com"
                  onFill={() => fillDemo("provider1@urbanmvp.com", "Provider@123")}
                />
              </View>
            ) : null}
          </View>

          <Pressable style={styles.registerLink} onPress={() => navigation.navigate("Register")}>
            <Text style={styles.registerText}>
              New to Urban Tap? <Text style={styles.registerAccent}>Create an account</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DemoRow({ label, email, onFill }: { label: string; email: string; onFill: () => void }) {
  return (
    <View style={styles.demoRow}>
      <View style={styles.demoRowText}>
        <Text style={styles.demoLabel}>{label}</Text>
        <Text style={styles.demoEmail}>{email}</Text>
      </View>
      <Pressable style={styles.fillButton} onPress={onFill} accessibilityRole="button">
        <Text style={styles.fillButtonText}>Fill</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxxl, paddingBottom: spacing.xxl },
  header: { alignItems: "center", marginBottom: spacing.xxl },
  logoBox: {
    backgroundColor: colors.accent,
    borderRadius: radii.card,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  subtitle: { ...typography.muted, marginTop: spacing.xs },
  errorWrap: { marginBottom: spacing.lg },
  input: { marginTop: spacing.sm },
  labelGap: { marginTop: spacing.lg },
  buttonGap: { marginTop: spacing.xl },
  demoBox: {
    marginTop: spacing.xl,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
  },
  demoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  demoTitle: { fontSize: 14, fontWeight: "700", color: colors.ink },
  demoBody: { borderTopColor: colors.border, borderTopWidth: 1, padding: spacing.lg, gap: spacing.md },
  demoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  demoRowText: { flex: 1 },
  demoLabel: { fontSize: 13, fontWeight: "600", color: colors.ink },
  demoEmail: { fontSize: 12, color: colors.muted },
  fillButton: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.bg,
  },
  fillButtonText: { fontSize: 13, fontWeight: "600", color: colors.accent },
  registerLink: { alignItems: "center", marginTop: spacing.xl, paddingVertical: spacing.sm },
  registerText: { fontSize: 14, color: colors.muted },
  registerAccent: { color: colors.accent, fontWeight: "700" },
});
