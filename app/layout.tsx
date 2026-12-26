import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Three typefaces, three jobs: body text, headings and "ticket data" (time, price, seat, PNR).
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const heading = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});
const data = JetBrains_Mono({ variable: "--font-data", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "TripWise", template: "%s · TripWise" },
  description: "Otobüs bileti arama, koltuk seçimi ve AI seyahat asistanı",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f0e6" },
    { media: "(prefers-color-scheme: dark)", color: "#13161c" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // An inline script writes data-theme before first paint; that is why
    // suppressHydrationWarning is needed (see lib/theme.ts).
    <html
      lang="tr"
      data-theme="light"
      suppressHydrationWarning
      className={`${body.variable} ${heading.variable} ${data.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
