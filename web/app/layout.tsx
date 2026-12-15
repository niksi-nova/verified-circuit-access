import type { Metadata } from "next";
import { STIX_Two_Text, Atkinson_Hyperlegible, Spline_Sans_Mono, Noto_Sans_Kannada, Lexend } from "next/font/google";
import "./globals.css";
import { ThemeInitScript } from "@/components/ThemeInitScript";
import { CircuitTraceBackground } from "@/components/ui/CircuitTraceBackground";
import { I18nProvider } from "@/lib/i18n";

const heading = STIX_Two_Text({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const body = Atkinson_Hyperlegible({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  fallback: ["Segoe UI", "Arial", "sans-serif"],
});

const mono = Spline_Sans_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
  fallback: ["SF Mono", "Consolas", "monospace"],
});

const kannada = Noto_Sans_Kannada({
  variable: "--font-kannada",
  subsets: ["kannada"],
  weight: ["400", "600", "700"],
  display: "swap",
  fallback: ["Atkinson Hyperlegible", "sans-serif"],
});

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  fallback: ["Atkinson Hyperlegible", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Braille Press — circuit reading room",
  description:
    "A reading room for machine-read circuit diagrams: plain-language explanations and a teacher review workflow.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${heading.variable} ${body.variable} ${mono.variable} ${kannada.variable} ${lexend.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeInitScript />
        <CircuitTraceBackground fixed />
        <I18nProvider>
          <a href="#main" className="skip-link">
            Skip to main content
          </a>
          <main id="main">{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
