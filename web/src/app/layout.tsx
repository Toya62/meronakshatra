import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Marcellus, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import { Starfield } from "@/components/Starfield";
import "./globals.css";
import "./patrika.css";
import "./shell-extra.css";
import "./timing-extra.css";
import "./tables-extra.css";
import "./birth-extra.css";
import "./consult-extra.css";
import "./redesign.css";
import "./planner.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#15120f" },
    { media: "(prefers-color-scheme: light)", color: "#f4eee1" },
  ],
};

const marcellus = Marcellus({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400"],
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Mono and Devanagari faces are loaded on demand (display: swap) instead of
// preloading on every route, so English legal/admin pages do not fetch the
// ~117 KB Devanagari file before they render.
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-jb",
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-devanagari",
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://meronakshatra.tech"),
  title: "Mero Nakshatra | Vedic Astrology & Ephemeris",
  description: "Swiss Ephemeris Birth Charts, Shodashavarga, Gochar Transits, Vimshottari Dashas, and Scripture-Grounded AI Consultations",
  openGraph: {
    title: "Mero Nakshatra | Vedic Astrology & Ephemeris",
    description: "Swiss Ephemeris Birth Charts, Shodashavarga, Gochar Transits, Vimshottari Dashas, and Scripture-Grounded AI Consultations",
    images: [
      {
        url: "/hero-banner.png",
        width: 1920,
        height: 720,
        alt: "Mero Nakshatra: Classical Jyotish, Engine-Verified Precision",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mero Nakshatra | Vedic Astrology & Ephemeris",
    description: "Swiss Ephemeris Birth Charts, Shodashavarga, Gochar Transits, Vimshottari Dashas, and Scripture-Grounded AI Consultations",
    images: ["/hero-banner.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${marcellus.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable} ${notoSansDevanagari.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* use-credentials keeps the manifest fetch authorized behind login proxies. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var savedTheme = localStorage.getItem('nakshatra_theme');
                  var theme = savedTheme;
                  if (theme !== 'light' && theme !== 'dark') {
                    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  document.documentElement.setAttribute('data-theme', theme);
                  var savedLang = localStorage.getItem('nakshatra_language');
                  if (savedLang === 'en' || savedLang === 'ne') {
                    document.documentElement.lang = savedLang;
                  }
                  var savedBirth = localStorage.getItem('nakshatra_birth_data');
                  var savedChart = localStorage.getItem('nakshatra_chart_data');
                  if (savedBirth && savedChart) {
                    document.documentElement.setAttribute('data-restore', 'pending');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <Starfield />
        {children}
      </body>
    </html>
  );
}
