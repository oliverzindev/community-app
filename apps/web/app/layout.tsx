import type { Metadata, Viewport } from "next";
import { Inter, Bricolage_Grotesque } from "next/font/google";
import { BRAND } from "@community/shared";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ToastProvider } from "@/components/Toast";
import { ProductViewerProvider } from "@/components/ProductViewer";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://community-app-gules-beta.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "pt_PT",
    siteName: BRAND.name,
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description
  },
  twitter: { card: "summary", title: BRAND.name, description: BRAND.description },
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" }
};

export const viewport: Viewport = {
  themeColor: "#06152E",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT" className={`${inter.variable} ${display.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a href="#conteudo" className="sr-only z-50 rounded-lg bg-royal px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Saltar para o conteúdo
        </a>
        <ToastProvider>
          <ProductViewerProvider>
            <Nav />
            <main id="conteudo" className="flex-1">{children}</main>
            <Footer />
          </ProductViewerProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
