import type { Metadata } from "next";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import { Nav } from "@/components/Nav";
import { LiveStatus } from "@/components/LiveStatus";

export const metadata: Metadata = {
  title: "K-Social Radar",
  description: "Where Korean-American cultural, social, professional and community activity is happening across D.C., New Jersey and New York — and when.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <Nav />
        <div className="lg:pl-60">
          <header className="sticky top-0 z-30 border-b border-line bg-[#050914]/85 backdrop-blur px-4 lg:px-6 py-2.5 flex items-center justify-end gap-3 pl-14 lg:pl-6">
            <LiveStatus />
          </header>
          <main className="px-4 lg:px-6 py-5 max-w-[1600px]">{children}</main>
        </div>
      </body>
    </html>
  );
}
