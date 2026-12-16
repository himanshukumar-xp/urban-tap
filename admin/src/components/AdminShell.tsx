"use client";

import { CalendarDays, LayoutDashboard, Loader2, LogOut, Mail, Menu, Users, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { clearAdminSession, getAdminEmail, getToken } from "@/lib/api";

const NAV_ITEMS = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Services", href: "/services", icon: Wrench },
  { label: "Providers", href: "/providers", icon: Users },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
  }
    setEmail(getAdminEmail());
    setReady(true);
  }, [router]);

  const signOut = () => {
    clearAdminSession();
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const currentTitle =
    NAV_ITEMS.find((item) => isActive(item.href))?.label ?? "Overview";

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-[#EBEBF0] px-5 py-5">
        <span className="rounded-xl bg-[#5E4AE3] p-2.5 text-white">
          <Wrench className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-base font-bold leading-tight text-[#111111]">Urban Tap</span>
          <span className="block text-xs font-medium text-[#6E6E73]">Admin Panel</span>
        </span>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-[#111111] text-white"
                  : "text-[#6E6E73] hover:bg-[#F7F7F8] hover:text-[#111111]"
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[#EBEBF0] px-5 py-4">
        <p className="text-xs font-medium text-[#6E6E73]">Signed in as</p>
        <p className="truncate text-sm font-semibold text-[#111111]">{email || "Admin"}</p>
      </div>
    </div>
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8]">
        <Loader2 className="h-8 w-8 animate-spin text-[#5E4AE3]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F8]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-[#EBEBF0] bg-white lg:block">
        {navContent}
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 cursor-default bg-black/50"
          />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-[#6E6E73] transition hover:bg-[#F7F7F8] hover:text-[#111111]"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#EBEBF0] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg border border-[#EBEBF0] p-2 text-[#111111] transition hover:bg-[#F7F7F8] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-bold text-[#111111] sm:text-lg">{currentTitle}</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {email ? (
              <span className="hidden max-w-56 items-center gap-2 truncate rounded-full bg-[#F7F7F8] px-3 py-1.5 text-sm font-medium text-[#6E6E73] sm:inline-flex">
                <Mail className="h-4 w-4 shrink-0" />
                <span className="truncate">{email}</span>
              </span>
            ) : null}
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111111] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#2A2A2E]"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
