// DIWAA IMAGE STUDIO — recette de retouche (format JSON versionné, partagé navigateur / serveur).
// Le navigateur n'envoie jamais de fichier : il envoie cette recette, que le serveur valide strictement puis
// rejoue avec sharp sur l'ORIGINAL (lib/image-studio/traitement.ts). Aucune valeur n'est exécutée : uniquement
// des nombres bornés et des choix dans des listes fermées.
//
// Ordre des opérations (identique dans l'aperçu et sur le serveur) :
//   1. orientation EXIF ; 2. retournements (dans le repère de l'image) ; 3. rotation (degrés, sens horaire, le cadre
//   s'agrandit pour contenir l'image tournée) ; 4. recadrage (fractions de ce cadre) ; 5. largeur maximale ;
//   6. couleurs (luminosité → contraste → saturation → température) ; 7. netteté ; 8. export.
import { z } from "zod";

export const RATIOS = [
  { valeur: "libre", libelle: "Libre", ratio: null },
  { valeur: "original", libelle: "Original", ratio: null },
  { valeur: "16:9", libelle: "16:9", ratio: 16 / 9 },
  { valeur: "4:3", libelle: "4:3", ratio: 4 / 3 },
  { valeur: "3:2", libelle: "3:2", ratio: 3 / 2 },
  { valeur: "1:1", libelle: "1:1", ratio: 1 },
  { valeur: "4:5", libelle: "4:5", ratio: 4 / 5 },
  { valeur: "9:16", libelle: "9:16", ratio: 9 / 16 },
] as const;

export const FORMATS_EXPORT = [
  { valeur: "auto", libelle: "Automatique (WebP, ou PNG si transparence)" },
  { valeur: "webp", libelle: "WebP (léger, recommandé)" },
  { valeur: "jpeg", libelle: "JPEG (compatibilité maximale)" },
  { valeur: "png", libelle: "PNG (sans perte, lourd)" },
] as const;

export const LARGEURS_MAX = [null, 2400, 1600, 1200, 800] as const;

const fraction = z.number().min(0).max(1);
const curseur = z.number().int().min(-100).max(100);

export const RecetteSchema = z
  .object({
    v: z.literal(1),
    rotation: z.number().min(-360).max(360),
    retournementH: z.boolean(),
    retournementV: z.boolean(),
    /** Fractions du cadre de l'image tournée ; null = image entière. */
    recadrage: z.object({ x: fraction, y: fraction, l: z.number().gt(0).max(1), h: z.number().gt(0).max(1) }).nullable(),
    reglages: z.object({ luminosite: curseur, contraste: curseur, saturation: curseur, temperature: curseur, nettete: z.number().int().min(0).max(100) }),
    export: z.object({
      format: z.enum(["auto", "webp", "jpeg", "png"]),
      qualite: z.number().int().min(50).max(95),
      largeurMax: z.union([z.literal(2400), z.literal(1600), z.literal(1200), z.literal(800), z.null()]),
    }),
  })
  .strict()
  .refine((r) => !r.recadrage || (r.recadrage.x + r.recadrage.l <= 1.0001 && r.recadrage.y + r.recadrage.h <= 1.0001), "Recadrage hors de l'image.");

export type Recette = z.infer<typeof RecetteSchema>;
export type Reglages = Recette["reglages"];

export const RECETTE_VIDE: Recette = {
  v: 1,
  rotation: 0,
  retournementH: false,
  retournementV: false,
  recadrage: null,
  reglages: { luminosite: 0, contraste: 0, saturation: 0, temperature: 0, nettete: 0 },
  export: { format: "auto", qualite: 85, largeurMax: 2400 },
};

/** Rotation ramenée dans ]-180, 180]. */
export function normaliserRotation(deg: number) {
  const r = ((((deg + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : Math.round(r * 100) / 100;
}

/** Taille du cadre d'une image (l × h) tournée de `deg` degrés : celui que produisent sharp et Cropper.js. */
export function cadreTourne(l: number, h: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { l: l * c + h * s, h: l * s + h * c };
}

/** Les réglages de couleur sont-ils neutres (aucune opération à faire) ? */
export const couleursNeutres = (r: Reglages) => !r.luminosite && !r.contraste && !r.saturation && !r.temperature;

/**
 * Transformation affine des couleurs (0-255) : sortie = M · entrée + décalage. Calculée une seule fois et utilisée
 * telle quelle par l'aperçu (feColorMatrix SVG, espace sRGB) et par le serveur (sharp recomb + linear) : l'aperçu
 * des couleurs est donc fidèle au fichier exporté (aux arrondis près).
 */
export function matriceCouleurs(r: Reglages): { m: number[][]; decalage: number[] } {
  const f = 1 + r.luminosite / 200; // luminosité : 0,5 à 1,5
  const k = 1 + r.contraste / 200; // contraste : 0,5 à 1,5 autour du gris moyen
  const s = 1 + r.saturation / 100; // saturation : 0 (noir et blanc) à 2
  const t = (r.temperature / 100) * 0.12; // température : rouge + / bleu − (chaud) ou l'inverse
  const S = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
  const T = [1 + t, 1, 1 - t];
  // luminosité puis contraste : k·f·x + 128·(1 − k) ; puis saturation S (préserve les gris) ; puis température T.
  const m = S.map((ligne, i) => ligne.map((v) => k * f * T[i] * v));
  const decalage = T.map((ti) => 128 * (1 - k) * ti);
  return { m, decalage };
}

/** Valeurs de l'attribut `values` d'un feColorMatrix (aperçu navigateur). */
export function valeursFeColorMatrix(r: Reglages) {
  const { m, decalage } = matriceCouleurs(r);
  const lignes = m.map((l, i) => [...l, 0, decalage[i] / 255]);
  return [...lignes, [0, 0, 0, 1, 0]].map((l) => l.map((v) => Number(v.toFixed(5))).join(" ")).join("  ");
}
