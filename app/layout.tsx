import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Taurel — Market Strength, at a glance",
  description:
    "Taurel reads the market's pulse — major indices, volatility, and news sentiment — into a single live market-strength dial, with a daily written outlook.",
  keywords: [
    "market sentiment",
    "market strength",
    "stock market dial",
    "bullish bearish indicator",
    "Taurel",
  ],
  authors: [{ name: "Taurel" }],
  openGraph: {
    title: "Taurel — Market Strength, at a glance",
    description:
      "A live market-strength dial blending price action, volatility, and news sentiment.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-grid antialiased">{children}</body>
    </html>
  );
}
