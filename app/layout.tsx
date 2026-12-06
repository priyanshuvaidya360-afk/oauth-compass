import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: { default: "OAuth Compass", template: "%s · OAuth Compass" },
  description: "How to register your own OAuth app with any provider, and how long approval takes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <head>
        {/* Brand logos (free, open-source icon font). */}
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/simple-icons-font@16.38.0/font/simple-icons.min.css" />
      </head>
      <body>
        <div className="app">
          <Sidebar />
          <main className="page">
            <div className="col">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
