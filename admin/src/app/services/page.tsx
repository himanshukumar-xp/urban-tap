"use client";

import { Loader2, Pencil, Plus, Power, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import AdminShell from "@/components/AdminShell";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  formatINR,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import { apiFetch, hasToken, type Service } from "@/lib/api";

interface ServiceForm {
  name: string;
  category: string;
  description: string;
  basePrice: string;
  durationMins: string;
  isActive: boolean;
}

const emptyForm: ServiceForm = {
  name: "",
  category: "",
  description: "",
  basePrice: "",
  durationMins: "",
  isActive: true,
};

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasToken()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ services: Service[]; categories: string[] }>(
        "/services?includeInactive=true",
      );
      setServices(data.services);
      setCategories(data.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((service) => {
      if (categoryFilter !== "All" && service.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        service.name.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q)
      );
    });
  }, [services, search, categoryFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditing(service);
    setForm({
      name: service.name,
      category: service.category,
      description: service.description,
      basePrice: String(service.basePrice),
      durationMins: String(service.durationMins),
      isActive: service.isActive,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const basePrice = Number(form.basePrice);
    const durationMins = Number(form.durationMins);
    if (!form.name.trim() || !form.category.trim() || !form.description.trim()) {
      setFormError("Name, category and description are required.");
      return;
    }
    if (!Number.isInteger(basePrice) || basePrice <= 0) {
      setFormError("Base price must be a positive whole number.");
      return;
    }
    if (!Number.isInteger(durationMins) || durationMins <= 0) {
      setFormError("Duration must be a positive whole number of minutes.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        basePrice,
        durationMins,
        isActive: form.isActive,
      };
      if (editing) {
        await apiFetch(`/admin/services/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`Service "${payload.name}" updated.`);
      } else {
        await apiFetch("/admin/services", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice(`Service "${payload.name}" created.`);
      }
      closeForm();
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save service.");
    } finally {
      setSaving(false);
    }
  };

  const toggleService = async (service: Service) => {
    setTogglingId(service.id);
    setError(null);
    try {
      const data = await apiFetch<{ service: Service }>(`/admin/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !service.isActive }),
      });
      setServices((prev) => prev.map((s) => (s.id === data.service.id ? data.service : s)));
      setNotice(`"${data.service.name}" is now ${data.service.isActive ? "active" : "inactive"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update service status.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111111] sm:text-2xl">Services</h2>
          <p className="mt-1 text-sm text-[#6E6E73]">Manage the service catalog customers can book.</p>
        </div>
        <button type="button" onClick={openAdd} className={primaryButtonClass}>
          <Plus className="h-4 w-4" /> Add Service
        </button>
      </div>

      {notice ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>
      ) : null}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, category or description…"
            className={`${inputClass} pl-10`}
          />
        </div>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full rounded-xl border border-[#EBEBF0] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#5E4AE3] focus:outline-none focus:ring-2 focus:ring-[#5E4AE3]/20 sm:w-56"
        >
          <option value="All">All Categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading services…" />
      ) : error && services.length === 0 ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#EBEBF0] bg-white">
          <EmptyState
            title={services.length === 0 ? "No services yet" : "No services match your filters"}
            description={services.length === 0 ? "Add your first service to start taking bookings." : "Try a different search term or category."}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#EBEBF0] bg-white">
          {error ? (
            <div className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700">{error}</div>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBEBF0] text-xs uppercase tracking-wide text-[#6E6E73]">
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Price</th>
                  <th className="px-5 py-3 font-semibold">Duration</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((service) => (
                  <tr key={service.id} className="border-b border-[#EBEBF0] last:border-0 hover:bg-[#F7F7F8]">
                    <td className="px-5 py-3.5">
                      <span className="block font-semibold text-[#111111]">{service.name}</span>
                      <span className="block max-w-xs truncate text-xs text-[#6E6E73]">{service.description}</span>
                    </td>
                    <td className="px-5 py-3.5 text-[#111111]">{service.category}</td>
                    <td className="px-5 py-3.5 font-semibold text-[#111111]">{formatINR(service.basePrice)}</td>
                    <td className="px-5 py-3.5 text-[#6E6E73]">{service.durationMins} min</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${service.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                        {service.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(service)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#EBEBF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#F7F7F8]"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === service.id}
                          onClick={() => void toggleService(service)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#EBEBF0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#F7F7F8] disabled:opacity-60"
                        >
                          {togglingId === service.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                          {service.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen ? (
        <Modal title={editing ? "Edit Service" : "Add Service"} onClose={closeForm}>
          <form onSubmit={onSubmit} className="space-y-4">
            {formError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{formError}</div>
            ) : null}
            <div>
              <label htmlFor="svc-name" className={labelClass}>Service Name</label>
              <input id="svc-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Tap & Mixer Repair" className={inputClass} required />
            </div>
            <div>
              <label htmlFor="svc-category" className={labelClass}>Category</label>
              <input id="svc-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Plumbing" className={inputClass} required list="svc-categories" />
              <datalist id="svc-categories">
                {categories.map((category) => (<option key={category} value={category} />))}
              </datalist>
            </div>
            <div>
              <label htmlFor="svc-description" className={labelClass}>Description</label>
              <textarea id="svc-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What does this service include?" rows={3} className={inputClass} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="svc-price" className={labelClass}>Base Price (₹)</label>
                <input id="svc-price" type="number" min="1" step="1" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} placeholder="499" className={inputClass} required />
              </div>
              <div>
                <label htmlFor="svc-duration" className={labelClass}>Duration (min)</label>
                <input id="svc-duration" type="number" min="1" step="1" value={form.durationMins} onChange={(e) => setForm({ ...form, durationMins: e.target.value })} placeholder="60" className={inputClass} required />
              </div>
            </div>
            <div>
              <label htmlFor="svc-active" className={labelClass}>Status</label>
              <select id="svc-active" value={form.isActive ? "active" : "inactive"} onChange={(e) => setForm({ ...form, isActive: e.target.value === "active" })} className={inputClass}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeForm} className={secondaryButtonClass}>Cancel</button>
              <button type="submit" disabled={saving} className={primaryButtonClass}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {editing ? "Save Changes" : "Add Service"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </AdminShell>
  );
}
