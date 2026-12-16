"use client";

import { Ban, Check, Loader2, Search, Star } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import AdminShell from "@/components/AdminShell";
import { EmptyState, ErrorState, LoadingState, ProviderStatusPill } from "@/components/ui";
import { apiFetch, hasToken, type AdminProvider, type ProviderStatus } from "@/lib/api";

export default function ProvidersPage() {
  const [providers, setProviders] = useState<AdminProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasToken()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ providers: AdminProvider[] }>("/admin/providers");
      setProviders(data.providers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load providers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter(
      (p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q),
    );
  }, [providers, search]);

  const updateStatus = async (provider: AdminProvider, providerStatus: ProviderStatus) => {
    setBusyId(provider.id);
    setError(null);
    try {
      const data = await apiFetch<{ provider: AdminProvider }>(`/admin/providers/${provider.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ providerStatus }),
      });
      setProviders((prev) =>
        prev.map((p) => (p.id === provider.id ? { ...p, ...data.provider } : p)),
      );
      setNotice(`"${provider.name}" is now ${providerStatus.toLowerCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update provider status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#111111] sm:text-2xl">Providers</h2>
        <p className="mt-1 text-sm text-[#6E6E73]">Review provider applications and performance.</p>
      </div>

      {notice ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>
      ) : null}

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search providers by name or email…"
          className="w-full rounded-xl border border-[#EBEBF0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#111111] placeholder:text-[#6E6E73]/70 focus:border-[#5E4AE3] focus:outline-none focus:ring-2 focus:ring-[#5E4AE3]/20"
        />
      </div>

      {loading ? (
        <LoadingState label="Loading providers…" />
      ) : error && providers.length === 0 ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#EBEBF0] bg-white">
          <EmptyState
            title={providers.length === 0 ? "No providers yet" : "No providers match your search"}
            description={providers.length === 0 ? "Provider applications will appear here once professionals sign up." : "Try a different name or email."}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#EBEBF0] bg-white">
          {error ? (
            <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700">{error}</div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBEBF0] text-xs uppercase tracking-wide text-[#6E6E73]">
                  <th className="px-5 py-3 font-semibold">Provider</th>
                  <th className="px-5 py-3 font-semibold">Contact</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Completed Jobs</th>
                  <th className="px-5 py-3 font-semibold">Average Rating</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((provider) => (
                  <tr key={provider.id} className="border-b border-[#EBEBF0] last:border-0 hover:bg-[#F7F7F8]">
                    <td className="px-5 py-3.5 font-semibold text-[#111111]">{provider.name}</td>
                    <td className="px-5 py-3.5">
                      <span className="block text-[#111111]">{provider.email}</span>
                      <span className="block text-xs text-[#6E6E73]">{provider.phone ?? "No phone"}</span>
                    </td>
                    <td className="px-5 py-3.5"><ProviderStatusPill status={provider.providerStatus} /></td>
                    <td className="px-5 py-3.5 font-semibold text-[#111111]">{provider.completedJobsCount}</td>
                    <td className="px-5 py-3.5">
                      {provider.averageRating !== null ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111]">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                          {provider.averageRating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[#6E6E73]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        {provider.providerStatus !== "APPROVED" ? (
                          <button
                            type="button"
                            disabled={busyId === provider.id}
                            onClick={() => void updateStatus(provider, "APPROVED")}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2E] disabled:opacity-60"
                          >
                            {busyId === provider.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            Approve
                          </button>
                        ) : null}
                        {provider.providerStatus === "APPROVED" ? (
                          <button
                            type="button"
                            disabled={busyId === provider.id}
                            onClick={() => void updateStatus(provider, "SUSPENDED")}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            {busyId === provider.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                            Suspend
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
