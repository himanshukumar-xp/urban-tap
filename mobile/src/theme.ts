import type { TextStyle, ViewStyle } from "react-native";

export const colors = {
  bg: '#F7F7F8',
  card: '#FFFFFF',
  border: '#EBEBF0',
  ink: '#111111',
  muted: '#6E6E73',
  accent: '#5E4AE3',
  star: '#F59E0B',
  status: {
    PENDING: { bg: '#FEF3C7', text: '#92400E' },
    ACCEPTED: { bg: '#DBEAFE', text: '#1E40AF' },
    IN_PROGRESS: { bg: '#EDE9FE', text: '#5B21B6' },
    COMPLETED: { bg: '#D1FAE5', text: '#065F46' },
    CANCELLED: { bg: '#FEE2E2', text: '#991B1B' },
  },
  providerStatus: {
    APPROVED: { bg: '#D1FAE5', text: '#065F46' },
    PENDING: { bg: '#FEF3C7', text: '#92400E' },
    SUSPENDED: { bg: '#FEE2E2', text: '#991B1B' },
  },
  errorBg: '#FEF2F2',
  errorBorder: '#FECACA',
  errorText: '#B91C1C',
  successBg: '#ECFDF5',
  successText: '#065F46',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  warningText: '#92400E',
  white: '#FFFFFF',
  black: '#111111',
  blackHover: '#2A2A2E',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  button: 12,
  card: 16,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  h1: { fontSize: 24, fontWeight: "700", color: colors.ink },
  h2: { fontSize: 20, fontWeight: "700", color: colors.ink },
  h3: { fontSize: 16, fontWeight: "700", color: colors.ink },
  body: { fontSize: 14, color: colors.ink },
  bodyBold: { fontSize: 14, fontWeight: "600", color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  caption: { fontSize: 12, color: colors.muted },
  captionBold: { fontSize: 12, fontWeight: "600", color: colors.muted },
  label: { fontSize: 12, fontWeight: "600", color: colors.muted, textTransform: "uppercase" },
  button: { fontSize: 15, fontWeight: "600", color: colors.white },
} satisfies Record<string, TextStyle>;

export const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radii.card,
};

export const inputStyle: TextStyle = {
  backgroundColor: colors.card,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radii.md,
  paddingHorizontal: spacing.lg,
  paddingVertical: 12,
  fontSize: 15,
  color: colors.ink,
};

export const shadowStyle: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};
