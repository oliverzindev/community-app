import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://community-app-gules-beta.vercel.app";
const ROUTES = ["", "/pesquisa", "/planos", "/guias", "/como-comprar", "/suporte", "/sobre", "/termos", "/privacidade", "/cookies"];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((r) => ({ url: `${SITE_URL}${r}`, changeFrequency: "weekly", priority: r === "" ? 1 : 0.6 }));
}
