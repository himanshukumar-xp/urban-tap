import { AlertCircle, Inbox, Loader2, X } from "lucide-react";
import type { ReactNode } from "react";

export const STATUS_PILL_CLASSES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-blue-100 text-blue-800",
  IN_PROGRESS: "bg-violet-100 text-violet-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function StatusPill({ status }: { status: string }) {
  const classes = STATUS_PILL_CLASSES[status] ?? "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}>
      {status.replace("_", " ")}
    </span>
  );
}

const PROVIDER_STATUS_CLASSES: Record<string, string> = {
  APPROVED: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-800",
  SUSPENDED: "bg-red-100 text-red-800",
};

export function ProviderStatusPill({ status }: { status: string | null }) {
  if (!status) return <span className="text-sm text-[#6E6E73]">—</span>;
  const classes = PROVIDER_STATUS_CLASSES[status] ?? "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}>
      {status}
    </span>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-[#6E6E73]">
      <Loader2 className="h-7 w-7 animate-spin text-[#5E4AE3]" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center">
      <AlertCircle className="h-8 w-8 text-red-500" />
      <p className="max-w-md text-sm font-medium text-red-700">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded-xl bg-[#111111] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2A2A2E]"
      >
        Try again
      </button>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <span className="rounded-full bg-[#F7F7F8] p-3 text-[#6E6E73]">
        <Inbox className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold text-[#111111]">{title}</p>
      {description ? <p className="max-w-sm text-sm text-[#6E6E73]">{description}</p> : null}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/50"
      />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#EBEBF0] bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-[#111111]">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6E6E73] transition hover:bg-[#F7F7F8] hover:text-[#111111]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-[#EBEBF0] bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6E73]/70 focus:border-[#5E4AE3] focus:outline-none focus:ring-2 focus:ring-[#5E4AE3]/20";

export const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6E6E73]";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2A2A2E] disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#EBEBF0] bg-white px-4 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(amount);
}
