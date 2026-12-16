import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");

export const TOKEN_STORAGE_KEY = "auth_token";
export const USER_STORAGE_KEY = "auth_user";

export type Role = "CUSTOMER" | "PROVIDER" | "ADMIN";
export type ProviderStatus = "PENDING" | "APPROVED" | "SUSPENDED";
export type BookingStatus = "PENDING" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  providerStatus: ProviderStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: "CUSTOMER" | "PROVIDER";
}

export interface Service {
  id: string;
  name: string;
  category: string;
  description: string;
  basePrice: number;
  durationMins: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingPerson {
  id: string;
  name: string;
  email?: string;
  phone: string | null;
}

export interface BookingReview {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  customerId: string;
  providerId: string | null;
  serviceId: string;
  address: string;
  scheduledDate: string;
  timeSlot: string;
  status: BookingStatus;
  priceSnapshot: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  service?: Service;
  customer?: BookingPerson;
  provider?: BookingPerson | null;
  review?: BookingReview | null;
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Explicit bearer token; when omitted the stored token is used. */
  token?: string | null;
}

function errorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data) {
    const value = (data as { error?: unknown }).error;
    if (typeof value === "string" && value.length > 0) return value;
  }
  return fallback;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { token: tokenOption, body, ...init } = options;
  const token = tokenOption !== undefined ? tokenOption : await AsyncStorage.getItem(TOKEN_STORAGE_KEY);

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path.startsWith("/") ? path : `/${path}`}`, {
      ...init,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Unable to reach the server. Please check your connection and that the backend is running.");
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(errorMessage(data, `Request failed (${response.status}). Please try again.`));
  }
  return data as T;
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}
