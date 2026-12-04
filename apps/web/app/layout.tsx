import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { BRAND } from "@community/shared";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ToastProvider } from "@/components/Toast";
import { ProductViewerProvider } from "@/components/ProductViewer";
import { AccountProvider } from "@/components/Account";
import "./globals.css";

// Archivo variável: largura 62–125 (títulos largos, estilo streetwear) e peso 100–900.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://community-app-gules-beta.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "pt_PT",
    siteName: BRAND.name,
    title: `${BRAND.name}: ${BRAND.tagline}`,
    description: BRAND.description
  },
  twitter: { card: "summary", title: BRAND.name, description: BRAND.description },
  title: { default: `${BRAND.name}: ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" }
};

export const viewport: Viewport = {
  themeColor: "#121316",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT" className={archivo.variable}>
      <body className="flex min-h-screen flex-col">
        {/* ao atualizar a página (F5 / puxar para baixo) volta ao topo, como quem abre de novo;
            voltar atrás continua a repor a posição */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='reload'){history.scrollRestoration='manual';scrollTo(0,0);addEventListener('load',function(){scrollTo(0,0);setTimeout(function(){history.scrollRestoration='auto'},0)})}}catch(e){}"
          }}
        />
        <a href="#conteudo" className="sr-only z-50 rounded-lg bg-royal px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Saltar para o conteúdo
        </a>
        <ToastProvider>
          <AccountProvider>
          <ProductViewerProvider>
            <Nav />
            <main id="conteudo" className="flex-1">{children}</main>
            <Footer />
          </ProductViewerProvider>
          </AccountProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
