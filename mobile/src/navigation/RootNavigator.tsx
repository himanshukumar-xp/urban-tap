import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import ExploreScreen from "../screens/customer/ExploreScreen";
import MyBookingsScreen from "../screens/customer/MyBookingsScreen";
import ProfileScreen from "../screens/customer/ProfileScreen";
import ServiceDetailScreen from "../screens/customer/ServiceDetailScreen";
import AvailableJobsScreen from "../screens/provider/AvailableJobsScreen";
import MyJobsScreen from "../screens/provider/MyJobsScreen";
import ProviderProfileScreen from "../screens/provider/ProviderProfileScreen";
import { colors, radii, spacing, typography } from "../theme";
import type { AuthStackParamList, CustomerTabParamList, ExploreStackParamList, ProviderTabParamList } from "./types";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const ExploreStack = createNativeStackNavigator<ExploreStackParamList>();
const CustomerTabs = createBottomTabNavigator<CustomerTabParamList>();
const ProviderTabs = createBottomTabNavigator<ProviderTabParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
}

function ExploreNavigator() {
  return (
    <ExploreStack.Navigator screenOptions={{ headerShown: false }}>
      <ExploreStack.Screen name="Explore" component={ExploreScreen} />
      <ExploreStack.Screen
        name="ServiceDetail"
        component={ServiceDetailScreen}
        options={{
          headerShown: true,
          title: "Book a Service",
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
        }}
      />
    </ExploreStack.Navigator>
  );
}

const tabBarStyle = {
  backgroundColor: colors.card,
  borderTopColor: colors.border,
  height: 64,
  paddingBottom: 8,
  paddingTop: 8,
};

function CustomerNavigator() {
  return (
    <CustomerTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle,
      }}
    >
      <CustomerTabs.Screen
        name="Explore"
        component={ExploreNavigator}
        options={{
          tabBarLabel: "Explore",
          tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" size={size} color={color} />,
        }}
      />
      <CustomerTabs.Screen
        name="Bookings"
        component={MyBookingsScreen}
        options={{
          tabBarLabel: "Bookings",
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size} color={color} />,
        }}
      />
      <CustomerTabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </CustomerTabs.Navigator>
  );
}

function ProviderNavigator() {
  return (
    <ProviderTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle,
      }}
    >
      <ProviderTabs.Screen
        name="Available"
        component={AvailableJobsScreen}
        options={{
          tabBarLabel: "Available",
          tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" size={size} color={color} />,
        }}
      />
      <ProviderTabs.Screen
        name="MyJobs"
        component={MyJobsScreen}
        options={{
          tabBarLabel: "My Jobs",
          tabBarIcon: ({ color, size }) => <Ionicons name="hammer-outline" size={size} color={color} />,
        }}
      />
      <ProviderTabs.Screen
        name="Profile"
        component={ProviderProfileScreen}
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </ProviderTabs.Navigator>
  );
}

function LoadingScreen() {
  return (
    <View style={styles.loadingWrap}>
      <View style={styles.logoBox}>
        <Ionicons name="construct" size={26} color={colors.white} />
      </View>
      <Text style={typography.h3}>Urban Tap</Text>
      <ActivityIndicator size="large" color={colors.accent} style={styles.spinner} />
    </View>
  );
}

function AdminFallback() {
  const { logout } = useAuth();
  return (
    <SafeAreaView style={styles.fallbackWrap}>
      <View style={styles.logoBox}>
        <Ionicons name="construct" size={26} color={colors.white} />
      </View>
      <Text style={typography.h2}>Admin account</Text>
      <Text style={styles.fallbackText}>
        Admins manage Urban Tap from the web admin panel. Please sign out and use a customer or provider account in the mobile app.
      </Text>
      <Pressable style={styles.signOutButton} onPress={() => void logout()} accessibilityRole="button">
        <Text style={typography.button}>Sign Out</Text>
      </Pressable>
    </SafeAreaView>
  );
}

export default function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;

  return (
    <NavigationContainer>
      {!user ? (
        <AuthNavigator />
      ) : user.role === "CUSTOMER" ? (
        <CustomerNavigator />
      ) : user.role === "PROVIDER" ? (
        <ProviderNavigator />
      ) : (
        <AdminFallback />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl },
  logoBox: { backgroundColor: colors.accent, borderRadius: radii.card, padding: spacing.lg, marginBottom: spacing.lg },
  spinner: { marginTop: spacing.xl },
  fallbackWrap: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xxl },
  fallbackText: { ...typography.muted, textAlign: "center", marginTop: spacing.md },
  signOutButton: {
    marginTop: spacing.xxl,
    backgroundColor: colors.ink,
    borderRadius: radii.button,
    paddingVertical: 14,
    paddingHorizontal: spacing.xxl,
  },
});
