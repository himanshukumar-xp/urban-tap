import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "Urban Tap Admin",
  description: "Admin dashboard for Urban Tap services, providers and bookings.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F7F7F8] font-sans text-[#111111] antialiased">{children}</body>
    </html>
  );
}
