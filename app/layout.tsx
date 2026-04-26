import type { Metadata } from "next";
import { Geist, Source_Serif_4, Fraunces } from "next/font/google";
import { ThemeProvider } from "@/components/brand/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "600", "700"],
});

// Display face for the Greenlight wordmark and hero — heavier, higher
// contrast, more personality than Source Serif. Shipped only on routes
// that need it; the variable approach lets Tailwind reference it as
// font-display.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700", "800", "900"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Greenlight — prior auth appeals, written and verified",
  description:
    "Multi-agent platform that turns denied prior authorizations into cited, ready-to-send appeal letters. Built for LA Hacks 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geist.variable} ${sourceSerif.variable} ${fraunces.variable} antialiased`}
      >
        <ThemeProvider>
          <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
