// Cadres des encarts : l'espace est réservé avant le chargement (aspect-ratio), pour éviter tout décalage
// de mise en page (CLS). Classes Tailwind écrites en entier pour être détectées à la compilation.
// mobile < 768 px · tablette 768–1023 px · ordinateur ≥ 1024 px (config/ads.config.ts).
import type { Appareil, ConfigEmplacement } from "@/config/ads.config";

export type FormeEncart = "billboard" | "banner" | "rectangle" | "halfpage";

export const CADRES: Record<FormeEncart, string> = {
  // 300 × 600 (ordinateur uniquement : HP-04, ART-03)
  halfpage: "mx-auto w-full max-w-[300px] aspect-[1/2]",
  // 4 : 1 → 728 × 150 → 970 × 200, sur toute la largeur de l'écran ; hauteur plafonnée à 257 px (hauteur du
  // cadre quand il était limité à 1 248 px de large), pour ne pas grandir sur les grands écrans.
  billboard: "mx-auto w-full aspect-[4/1] md:aspect-[728/150] lg:aspect-[970/200] max-h-[257px]",
  // 320 × 100 → 728 × 90, toujours sur toute la largeur disponible (colonne de texte, section)
  banner: "mx-auto w-full aspect-[16/5] md:aspect-[728/90]",
  // 300 × 250 (fluide jusqu'à 360 px sur mobile)
  rectangle: "mx-auto w-full max-w-[360px] aspect-[6/5] md:max-w-[300px]",
};

/** Largeur seule (ligne de la mention, alignée sur le cadre). */
export const LARGEURS: Record<FormeEncart, string> = {
  billboard: "mx-auto w-full",
  banner: "mx-auto w-full",
  rectangle: "mx-auto w-full max-w-[360px] md:max-w-[300px]",
  halfpage: "mx-auto w-full max-w-[300px]",
};

/** Taille d'affichage de chaque forme, pour l'attribut `sizes` des images. */
export const TAILLES: Record<FormeEncart, string> = {
  billboard: "100vw",
  banner: "(min-width: 1280px) 1248px, calc(100vw - 32px)",
  rectangle: "(min-width: 768px) 300px, 360px",
  halfpage: "300px",
};

/** Dimensions source (@2x) demandées aux annonceurs : [ordinateur, mobile]. */
export const SOURCES: Record<FormeEncart, { desktop: [number, number]; mobile: [number, number] }> = {
  billboard: { desktop: [2500, 515], mobile: [1200, 300] },
  banner: { desktop: [1456, 180], mobile: [960, 300] },
  rectangle: { desktop: [600, 500], mobile: [600, 500] },
  halfpage: { desktop: [600, 1200], mobile: [600, 1200] },
};

/** Masque l'encart sur les appareils pour lesquels la configuration ne prévoit aucun format. */
export function classesVisibilite(formats: ConfigEmplacement["formats"]) {
  const a = (x: Appareil) => Boolean(formats[x]);
  const sansOrdinateur = a("desktop") ? "" : " lg:hidden";
  if (a("mobile")) return sansOrdinateur.trim();
  if (a("tablet")) return `hidden md:block${sansOrdinateur}`;
  if (a("desktop")) return "hidden lg:block";
  return "hidden";
}
