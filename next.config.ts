import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  // Adresses historiques (restructuration des rubriques du 2026-12-11) : redirection permanente (308, traitée
  // comme une 301 par les moteurs de recherche) vers la nouvelle adresse, dans les deux langues.
  async redirects() {
    const rubriques: [string, string][] = [
      ["afrique", "afrique-monde"],
      ["monde", "international"],
      ["femmes-du-numerique", "femmes-leadership"],
      ["portraits-des-laureates", "portraits-inspirants"],
      ["startups-et-innovation", "start-up-technologiques"],
      ["cybersecurite-et-ia", "cybersecurite"],
      ["evenements-et-agenda", "agenda"],
    ];
    const articles: [string, string][] = [
      ["a", "les-infrastructures-de-la-souverainete-numerique"],
      ["d", "nina-abouna-les-coulisses-du-rayonnement-gabonais"],
      ["i-a-innover", "ia-innover-encadrer-proteger"],
    ];
    return [
      ...rubriques.map(([ancien, nouveau]) => ({ source: `/:lang(fr|en)/rubrique/${ancien}`, destination: `/:lang/rubrique/${nouveau}`, permanent: true })),
      ...articles.map(([ancien, nouveau]) => ({ source: `/:lang(fr|en)/article/${ancien}`, destination: `/:lang/article/${nouveau}`, permanent: true })),
    ];
  },
  async rewrites() {
    return [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
