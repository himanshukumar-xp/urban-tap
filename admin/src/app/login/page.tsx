"use client";

import { AlertCircle, Loader2, Lock, LogIn, Mail, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { apiFetch, clearAdminSession, setAdminSession, type LoginResponse } from "@/lib/api";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    clearAdminSession();
    try {
      const data = await apiFetch<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (data.user.role !== "ADMIN") {
        setError("Access denied. This panel is for ADMIN users only.");
        return;
      }
      setAdminSession(data.token, data.user.email);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F7F8] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#EBEBF0] bg-white p-8 shadow-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 rounded-2xl bg-[#5E4AE3] p-3 text-white">
            <Wrench className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold text-[#111111]">Urban Tap Admin</h1>
          <p className="mt-1 text-sm text-[#6E6E73]">Sign in to manage services, providers and bookings.</p>
        </div>

        {error ? (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className={labelClass}>Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@urbanmvp.com"
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>
          <button type="submit" disabled={submitting} className={`${primaryButtonClass} w-full py-3`}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            {submitting ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-[#F7F7F8] px-4 py-3 text-center text-sm text-[#6E6E73]">
          <p className="font-semibold text-[#111111]">Demo admin</p>
          <p>admin@urbanmvp.com / Admin@123</p>
        </div>
      </div>
    </main>
  );
}
