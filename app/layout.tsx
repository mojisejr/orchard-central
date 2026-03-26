import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Sidebar } from "@/src/components/layout/Sidebar";
import { BottomNav } from "@/src/components/layout/BottomNav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Orchard Central",
  description: "High-signal, mobile-first orchard operations hub",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body
        className={`${geistSans.variable} ${geistMono.variable} bg-app text-primary antialiased min-h-screen text-[length:var(--text-base)] pb-[var(--size-nav-height)] md:h-dvh md:overflow-hidden md:pb-0`}
      >
        <div className="relative flex min-h-screen w-full md:h-dvh">
          <Sidebar />
          <main className="flex-1 min-w-0 flex flex-col md:h-dvh md:overflow-y-auto">
            <div className="mx-auto w-full max-w-5xl flex-1 flex flex-col px-4 pb-20 md:pb-8 pt-4 md:pt-8 safe-bottom">
              {children}
            </div>
          </main>
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
