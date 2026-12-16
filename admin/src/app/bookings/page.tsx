"use client";

import { AlertTriangle, Loader2, RefreshCw, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import AdminShell from "@/components/AdminShell";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  StatusPill,
  formatINR,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  apiFetch,
  hasToken,
  type AdminProvider,
  type Booking,
  type BookingStatus,
} from "@/lib/api";

const TABS: Array<"ALL" | BookingStatus> = [
  "ALL",
  "PENDING",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

const CANCELLABLE: BookingStatus[] = ["PENDING", "ACCEPTED", "IN_PROGRESS"];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ALL" | BookingStatus>("ALL");

  const [reassignTarget, setReassignTarget] = useState<Booking | null>(null);
  const [approvedProviders, setApprovedProviders] = useState<AdminProvider[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [reassignSaving, setReassignSaving] = useState(false);
  const [providersLoading, setProvidersLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!hasToken()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ bookings: Booking[] }>("/admin/bookings");
      setBookings(data.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const booking of bookings) {
      map.set(booking.status, (map.get(booking.status) ?? 0) + 1);
    }
    return map;
  }, [bookings]);

  const filtered = useMemo(
    () => (activeTab === "ALL" ? bookings : bookings.filter((b) => b.status === activeTab)),
    [bookings, activeTab],
  );

  const openReassign = async (booking: Booking) => {
    setReassignTarget(booking);
    setSelectedProviderId("");
    setReassignError(null);
    setProvidersLoading(true);
    try {
      const data = await apiFetch<{ providers: AdminProvider[] }>("/admin/providers");
      setApprovedProviders(data.providers.filter((p) => p.providerStatus === "APPROVED"));
    } catch (err) {
      setReassignError(err instanceof Error ? err.message : "Failed to load providers.");
    } finally {
      setProvidersLoading(false);
    }
  };

  const submitReassign = async () => {
    if (!reassignTarget) return;
    if (!selectedProviderId) {
      setReassignError("Please select a provider to assign.");
      return;
    }
    setReassignSaving(true);
    setReassignError(null);
    try {
      await apiFetch(`/admin/bookings/${reassignTarget.id}/reassign`, {
        method: "PATCH",
        body: JSON.stringify({ providerId: selectedProviderId }),
      });
      setNotice(`Booking reassigned successfully.`);
      setReassignTarget(null);
      await load();
    } catch (err) {
      // 409 overlap and other backend errors are shown inline in the modal.
      setReassignError(err instanceof Error ? err.message : "Failed to reassign booking.");
    } finally {
      setReassignSaving(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);
    try {
      await apiFetch(`/admin/bookings/${cancelTarget.id}/cancel`, { method: "PATCH" });
      setNotice("Booking cancelled.");
      setCancelTarget(null);
      await load();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Failed to cancel booking.");
    } finally {
      setCancelling(false);
    }
  };

  const bookingSummary = (booking: Booking) => (
    <div className="space-y-1 rounded-xl bg-[#F7F7F8] px-4 py-3 text-sm">
      <p><span className="font-semibold text-[#111111]">{booking.service?.name ?? "Service"}</span><span className="text-[#6E6E73]"> · #{booking.id.slice(0, 8)}</span></p>
      <p className="text-[#6E6E73]">{booking.customer?.name ?? "Customer"} · {booking.scheduledDate} · {booking.timeSlot}</p>
      <p className="text-[#6E6E73]">Current provider: <span className="font-medium text-[#111111]">{booking.provider?.name ?? "Unassigned"}</span></p>
    </div>
  );

  return (
    <AdminShell>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#111111] sm:text-2xl">Bookings</h2>
        <p className="mt-1 text-sm text-[#6E6E73]">Monitor all bookings, reassign providers and cancel when needed.</p>
      </div>

      {notice ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = activeTab === tab;
          const count = tab === "ALL" ? bookings.length : (counts.get(tab) ?? 0);
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-[#111111] text-white"
                  : "border border-[#EBEBF0] bg-white text-[#6E6E73] hover:text-[#111111]"
              }`}
            >
              {tab.replace("_", " ")}
              <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${active ? "bg-white/20 text-white" : "bg-[#F7F7F8] text-[#6E6E73]"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingState label="Loading bookings…" />
      ) : error && bookings.length === 0 ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#EBEBF0] bg-white">
          <EmptyState
            title={bookings.length === 0 ? "No bookings yet" : `No ${activeTab.replace("_", " ").toLowerCase()} bookings`}
            description={bookings.length === 0 ? "Bookings will appear here as soon as customers start booking." : "Try a different status tab."}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#EBEBF0] bg-white">
          {error ? (
            <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700">{error}</div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBEBF0] text-xs uppercase tracking-wide text-[#6E6E73]">
                  <th className="px-5 py-3 font-semibold">Booking</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-5 py-3 font-semibold">Slot</th>
                  <th className="px-5 py-3 font-semibold">Provider</th>
                  <th className="px-5 py-3 font-semibold">Price</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((booking) => (
                  <tr key={booking.id} className="border-b border-[#EBEBF0] last:border-0 hover:bg-[#F7F7F8]">
                    <td className="px-5 py-3.5">
                      <span className="block font-mono text-xs font-semibold text-[#111111]">#{booking.id.slice(0, 8)}</span>
                      <span className="block text-xs text-[#6E6E73]">{new Date(booking.createdAt).toLocaleDateString("en-IN")}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="block font-semibold text-[#111111]">{booking.customer?.name ?? "Unknown"}</span>
                      <span className="block text-xs text-[#6E6E73]">{booking.customer?.email ?? booking.customer?.phone ?? ""}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="block text-[#111111]">{booking.service?.name ?? "—"}</span>
                      <span className="block text-xs text-[#6E6E73]">{booking.service?.category ?? ""}</span>
                    </td>
                    <td className="px-5 py-3.5 text-[#6E6E73]">
                      <span className="block text-[#111111]">{booking.scheduledDate}</span>
                      <span className="block text-xs">{booking.timeSlot}</span>
                    </td>
                    <td className="px-5 py-3.5 text-[#111111]">{booking.provider?.name ?? <span className="italic text-[#6E6E73]">Unassigned</span>}</td>
                    <td className="px-5 py-3.5 font-semibold text-[#111111]">{formatINR(booking.priceSnapshot)}</td>
                    <td className="px-5 py-3.5"><StatusPill status={booking.status} /></td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void openReassign(booking)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#EBEBF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#F7F7F8]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Reassign
                        </button>
                        {CANCELLABLE.includes(booking.status) ? (
                          <button
                            type="button"
                            onClick={() => { setCancelTarget(booking); setCancelError(null); }}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Cancel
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

      {reassignTarget ? (
        <Modal title="Reassign Provider" onClose={() => setReassignTarget(null)}>
          <div className="space-y-4">
            {bookingSummary(reassignTarget)}
            {reassignError ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{reassignError}</div>
            ) : null}
            <div>
              <label htmlFor="reassign-provider" className={labelClass}>Approved Provider</label>
              {providersLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#EBEBF0] px-3.5 py-2.5 text-sm text-[#6E6E73]"><Loader2 className="h-4 w-4 animate-spin text-[#5E4AE3]" /> Loading providers…</div>
              ) : approvedProviders.length === 0 ? (
                <p className="rounded-xl bg-[#F7F7F8] px-3.5 py-2.5 text-sm text-[#6E6E73]">No approved providers available.</p>
              ) : (
                <select id="reassign-provider" value={selectedProviderId} onChange={(e) => setSelectedProviderId(e.target.value)} className={inputClass}>
                  <option value="">Select a provider…</option>
                  {approvedProviders.map((provider) => (
                    <option key={provider.id} value={provider.id}>{provider.name} — {provider.email}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setReassignTarget(null)} className={secondaryButtonClass}>Close</button>
              <button type="button" onClick={() => void submitReassign()} disabled={reassignSaving || providersLoading} className={primaryButtonClass}>
                {reassignSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Reassign Booking
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {cancelTarget ? (
        <Modal title="Cancel Booking" onClose={() => setCancelTarget(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-red-50 p-2.5 text-red-600"><AlertTriangle className="h-5 w-5" /></span>
              <p className="text-sm text-[#6E6E73]">Are you sure you want to cancel this booking? This action cannot be undone and the slot will be released.</p>
            </div>
            {bookingSummary(cancelTarget)}
            {cancelError ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{cancelError}</div>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCancelTarget(null)} className={secondaryButtonClass}>Keep Booking</button>
              <button
                type="button"
                onClick={() => void confirmCancel()}
                disabled={cancelling}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Yes, Cancel Booking
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </AdminShell>
  );
}
