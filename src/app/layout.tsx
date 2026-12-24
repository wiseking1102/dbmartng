import PressFeedback from "@/components/ui/PressFeedback";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Toaster } from "sonner";
import { OrganizationJsonLd, WebSiteJsonLd } from "@/components/seo/JsonLd";
import { LenisProvider } from "@/lib/motion/LenisProvider";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { SocialProofProvider } from "@/components/engagement/SocialProofProvider";
import { ExitIntentModal } from "@/components/engagement/ExitIntentModal";
import { PWARegister } from "@/components/pwa/PWARegister";
import KeyboardDismiss from "@/components/ui/KeyboardDismiss";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";

export const metadata: Metadata = {
  metadataBase: new URL("https://dbmart.ng"),
  // Every page canonicalises to its own clean URL (query strings dropped).
  alternates: { canonical: "./" },
  authors: [
    { name: "Gold Dylan (Obasi Goodluck Chinedu)", url: "https://dbmart.ng/about#credits" },
    { name: "Brume Kediehor", url: "https://dbmart.ng/about#credits" },
  ],
  creator: "Gold Dylan, Co-Founder, Co-CEO and Chief Programmer of DBMartNG",
  publisher: "DBMartNG",
  title: {
    default: "DBMartNG — Discover & Connect with Nigerian Businesses",
    template: "%s | DBMartNG",
  },
  description:
    "DBMartNG is Nigeria's premier business directory and marketplace. Discover verified vendors, browse products and services, and connect directly with businesses near you.",
  keywords: [
    "DBMartNG", "DBMart", "DBMart Nigeria", "dbmart.ng",
    "Nigeria business directory", "Nigerian marketplace", "online marketplace Nigeria",
    "buy and sell in Nigeria", "verified vendors Nigeria", "local businesses near me",
    "find vendors Nigeria", "sell online in Nigeria", "multivendor marketplace",
    "cars for sale Nigeria", "phones and gadgets Nigeria", "fashion Nigeria", "services near me Nigeria",
    "Asaba", "Delta State", "Lagos", "Abuja", "Port Harcourt",
    "Gold Dylan", "Dylan Obasi", "Obasi Goodluck Chinedu", "Brume Kediehor",
  ],
  applicationName: "DBMartNG",
  category: "marketplace",
  openGraph: {
    type: "website",
    locale: "en_NG",
    siteName: "DBMartNG",
    title: "DBMartNG — Discover & Connect with Nigerian Businesses",
    description:
      "Nigeria's premier business directory and marketplace. Discover verified vendors and connect directly.",
    url: "https://dbmart.ng",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "DBMartNG",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DBMartNG — Discover & Connect with Nigerian Businesses",
    description:
      "Nigeria's premier business directory and marketplace. Discover verified vendors and connect directly.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "DBMartNG",
    statusBarStyle: "black-translucent",
    startupImage: [
      { url: "/splash-1170x2532.png", media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)" },
      { url: "/splash-1290x2796.png", media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#08162F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface font-sans text-gray-900 antialiased">
        <PressFeedback />
        <OrganizationJsonLd />
        <WebSiteJsonLd />
        <LenisProvider>
          <Suspense fallback={null}>
            {children}
          </Suspense>
        </LenisProvider>
        <ChatWidget />
        <SocialProofProvider />
        <ExitIntentModal />
        <PWARegister />
        <InstallPrompt />
        <KeyboardDismiss />
        <Toaster
          position="top-right"
          richColors
          closeButton
          duration={4000}
        />
      </body>
    </html>
  );
}