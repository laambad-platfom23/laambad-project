import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { TrafficBeacon } from "@/components/layout/traffic-beacon";
import { Suspense } from "react";
import { MarketingAnalytics, ReferralCapture, WhatsappSupport } from "@/components/layout/site-extras";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });

/** Brand typeface (brand pack "06 Brand Fonts": TBJ Neuetra) — used for headings and display text. */
const neuetra = localFont({
  src: [
    { path: "./fonts/neuetra/TBJNeuetra-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/neuetra/TBJNeuetra-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/neuetra/TBJNeuetra-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/neuetra/TBJNeuetra-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/neuetra/TBJNeuetra-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-brand",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#030A14" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://laambad.online"),
  title: "Laambad — E-learning platform",
  description:
    "Laambad is an e-learning platform with practical courses taught by experienced instructors — learn at your own pace and earn a certificate.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${inter.className} ${inter.variable} ${neuetra.variable}`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <QueryProvider>
            {children}
            <Toaster />
            <TrafficBeacon />
            {/* A25: affiliate links, Meta Pixel / GA (after consent), WhatsApp support */}
            <Suspense fallback={null}>
              <ReferralCapture />
              <MarketingAnalytics />
            </Suspense>
            <WhatsappSupport />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
