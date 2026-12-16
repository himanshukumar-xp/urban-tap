const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");

const TOKEN_KEY = "admin_token";
const EMAIL_KEY = "admin_email";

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

export interface AdminProvider extends AuthUser {
  role: "PROVIDER";
  providerStatus: ProviderStatus | null;
  completedJobsCount: number;
  averageRating: number | null;
}

export interface BookingPerson {
  id: string;
  name: string;
  email?: string;
  phone: string | null;
  role?: Role;
  providerStatus?: ProviderStatus | null;
  createdAt?: string;
  updatedAt?: string;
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

export interface Metrics {
  totalUsers: number;
  totalCustomers: number;
  activeProviders: number;
  pendingProviders: number;
  bookingsByStatus: Record<BookingStatus, number>;
  totalRevenueCompleted: number;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function hasToken(): boolean {
  return getToken() !== null;
}

export function getAdminEmail(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(EMAIL_KEY) ?? "";
}

export function setAdminSession(token: string, email: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(EMAIL_KEY, email);
}

export function clearAdminSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(EMAIL_KEY);
}

function errorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data) {
    const value = (data as { error?: unknown }).error;
    if (typeof value === "string" && value.length > 0) return value;
  }
  return fallback;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path.startsWith("/") ? path : `/${path}`}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Unable to reach the server. Please check that the backend is running.");
  }

  const data: unknown = await response.json().catch(() => null);

  if (response.status === 401) {
    clearAdminSession();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
    throw new Error(errorMessage(data, "Your session has expired. Please sign in again."));
  }

  if (!response.ok) {
    throw new Error(errorMessage(data, `Request failed (${response.status}). Please try again.`));
  }

  return data as T;
}
