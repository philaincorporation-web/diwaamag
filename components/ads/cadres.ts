// Cadres des encarts : l'espace est réservé avant le chargement (aspect-ratio), pour éviter tout décalage
// de mise en page (CLS). Classes Tailwind écrites en entier pour être détectées à la compilation.
// mobile < 768 px · tablette 768–1023 px · ordinateur ≥ 1024 px (config/ads.config.ts).
import type { Appareil, ConfigEmplacement } from "@/config/ads.config";

export type FormeEncart = "billboard" | "banner" | "rectangle" | "halfpage";

export const CADRES: Record<FormeEncart, string> = {
  // 300 × 600 (ordinateur uniquement : HP-04, ART-03)
  halfpage: "mx-auto w-full max-w-[300px] aspect-[1/2]",
  // 4 : 1 → 728 × 150 → 970 × 200, toujours sur toute la largeur du contenu (jusqu'à 1 248 px).
  // Cadre moins haut que les visuels (320 × 100, 970 × 250) : la création est affichée en entier sur un
  // fond flouté d'elle-même (voir Creation), rien n'est rogné.
  billboard: "mx-auto w-full aspect-[4/1] md:aspect-[728/150] lg:aspect-[970/200]",
  // 320 × 100 fluide → 728 × 90
  banner: "mx-auto w-full max-w-[640px] aspect-[16/5] md:max-w-[728px] md:aspect-[728/90]",
  // 300 × 250 (fluide jusqu'à 360 px sur mobile)
  rectangle: "mx-auto w-full max-w-[360px] aspect-[6/5] md:max-w-[300px]",
};

/** Largeur seule (ligne de la mention, alignée sur le cadre). */
export const LARGEURS: Record<FormeEncart, string> = {
  billboard: "mx-auto w-full",
  banner: "mx-auto w-full max-w-[640px] md:max-w-[728px]",
  rectangle: "mx-auto w-full max-w-[360px] md:max-w-[300px]",
  halfpage: "mx-auto w-full max-w-[300px]",
};

/** Taille d'affichage de chaque forme, pour l'attribut `sizes` des images. */
export const TAILLES: Record<FormeEncart, string> = {
  billboard: "(min-width: 1280px) 1248px, calc(100vw - 32px)",
  banner: "(min-width: 768px) 728px, calc(100vw - 32px)",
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
