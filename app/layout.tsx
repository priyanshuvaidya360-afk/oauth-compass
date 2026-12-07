import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { listGuides } from "@/lib/guides";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "OAuth Compass", template: "%s · OAuth Compass" },
  description: "How to register your own OAuth app with any provider, and how long approval takes.",
};

// Applies the saved light/dark choice before the first paint (dark is the default).
const THEME = `try{if(localStorage.getItem("oc.theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const guides = (await listGuides())
    .filter((g) => g.status === "ok" || g.status === "no_oauth")
    .map(({ id, name, website, icon, difficulty, generated }) => ({ id, name, website, icon, difficulty, generated }));
  const ai = process.env.AI_PROVIDER?.trim().toLowerCase() === "gemini" ? "Gemini + OpenRouter" : "OpenRouter";

  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        {/* Brand logos (free, open-source icon font). */}
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/simple-icons-font@16.38.0/font/simple-icons.min.css" />
      </head>
      {/* Browser extensions (Grammarly, Dark Reader, password managers) add attributes to <body>
          before React loads; ignore those instead of reporting a hydration mismatch. */}
      <body suppressHydrationWarning>
        <AppShell guides={guides} ai={ai}>{children}</AppShell>
      </body>
    </html>
  );
}
