import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { APP_DESCRIPTION, APP_NAME, SITE_URL } from "@/lib/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

/**
 * Inter is self-hosted by next/font at build time — no request to Google at
 * runtime, no layout shift, no `@import` in CSS.
 *
 * The generated `--font-inter` variable is consumed by `--font-sans` in
 * globals.css. Do not reference Inter by name anywhere else; go through the
 * `font-sans` utility so the fallback stack and swap behaviour stay in one
 * place. See AGENTS.md §9 for the typography contract.
 */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    title: APP_NAME,
    description: APP_DESCRIPTION,
    url: SITE_URL,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // themeColor is consumed by the browser chrome before any CSS loads, so it
  // has to be a literal value — it cannot reference a CSS custom property.
  // Keep these in sync with --primary / --background in globals.css §2.
  themeColor: [
    // design-lint-ignore hex-color browser chrome colour, must be literal
    { media: "(prefers-color-scheme: light)", color: "#0F2A5C" },
    // design-lint-ignore hex-color browser chrome colour, must be literal
    { media: "(prefers-color-scheme: dark)", color: "#060E1C" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning is required: the blocking script below adds
    // `.dark` to <html> before React hydrates, so server and client markup
    // differ by exactly one class. That is intentional, not a bug.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script
          // Runs before first paint to avoid a light-mode flash. Must stay
          // inline and synchronous; see src/lib/theme.ts for the logic.
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="bg-background text-foreground min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
