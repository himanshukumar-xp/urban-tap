"use client";

import { BadgeCheck, Clock, IndianRupee, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AdminShell from "@/components/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusPill, formatINR } from "@/components/ui";
import { apiFetch, hasToken, type Booking, type Metrics } from "@/lib/api";

const STATUS_ORDER = ["PENDING", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;

export default function OverviewPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasToken()) return;
    setLoading(true);
    setError(null);
    try {
      const metricsData = await apiFetch<Metrics>("/admin/metrics");
      const bookingsData = await apiFetch<{ bookings: Booking[] }>("/admin/bookings");
      setMetrics(metricsData);
      setRecentBookings(bookingsData.bookings.slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load overview data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis = metrics
    ? [
        { label: "Total Users", value: String(metrics.totalUsers), icon: Users },
        { label: "Active Providers", value: String(metrics.activeProviders), icon: BadgeCheck },
        { label: "Pending Providers", value: String(metrics.pendingProviders), icon: Clock },
        { label: "Completed Revenue", value: formatINR(metrics.totalRevenueCompleted), icon: IndianRupee },
      ]
    : [];

  return (
    <AdminShell>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#111111] sm:text-2xl">Overview</h2>
        <p className="mt-1 text-sm text-[#6E6E73]">Platform activity at a glance.</p>
      </div>

      {loading ? (
        <LoadingState label="Loading overview…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : metrics ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="rounded-2xl border border-[#EBEBF0] bg-white p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="rounded-xl bg-[#5E4AE3]/10 p-2.5 text-[#5E4AE3]">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-[#111111]">{kpi.value}</p>
                  <p className="mt-1 text-sm font-medium text-[#6E6E73]">{kpi.label}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#EBEBF0] bg-white p-5">
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#6E6E73]">Bookings by Status</h3>
            <div className="flex flex-wrap gap-3">
              {STATUS_ORDER.map((status) => (
                <div key={status} className="flex items-center gap-2.5 rounded-xl bg-[#F7F7F8] px-4 py-3">
                  <StatusPill status={status} />
                  <span className="text-base font-bold text-[#111111]">{metrics.bookingsByStatus[status] ?? 0}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#EBEBF0] bg-white">
            <div className="flex items-center justify-between border-b border-[#EBEBF0] px-5 py-4">
              <h3 className="text-base font-bold text-[#111111]">Recent Bookings</h3>
              <Link href="/bookings" className="text-sm font-semibold text-[#5E4AE3] hover:underline">
                View all bookings
              </Link>
            </div>
            {recentBookings.length === 0 ? (
              <EmptyState title="No bookings yet" description="Bookings will appear here as soon as customers start booking." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EBEBF0] text-xs uppercase tracking-wide text-[#6E6E73]">
                      <th className="px-5 py-3 font-semibold">Customer</th>
                      <th className="px-5 py-3 font-semibold">Service</th>
                      <th className="px-5 py-3 font-semibold">Schedule</th>
                      <th className="px-5 py-3 font-semibold">Price</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentBookings.map((booking) => (
                      <tr key={booking.id} className="border-b border-[#EBEBF0] last:border-0 hover:bg-[#F7F7F8]">
                        <td className="px-5 py-3.5">
                          <span className="block font-semibold text-[#111111]">{booking.customer?.name ?? "Unknown customer"}</span>
                          <span className="block text-xs text-[#6E6E73]">#{booking.id.slice(0, 8)}</span>
                        </td>
                        <td className="px-5 py-3.5 text-[#111111]">{booking.service?.name ?? "—"}</td>
                        <td className="px-5 py-3.5 text-[#6E6E73]">
                          {booking.scheduledDate} · {booking.timeSlot}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#111111]">{formatINR(booking.priceSnapshot)}</td>
                        <td className="px-5 py-3.5"><StatusPill status={booking.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
