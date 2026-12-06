// DIWAA IMAGE STUDIO — recette de retouche (format JSON versionné, partagé navigateur / serveur).
// Le navigateur n'envoie jamais de fichier : il envoie cette recette, que le serveur valide strictement puis
// rejoue avec sharp sur l'ORIGINAL (lib/image-studio/traitement.ts). Aucune valeur n'est exécutée : uniquement
// des nombres bornés et des choix dans des listes fermées.
//
// Ordre des opérations (identique dans l'aperçu et sur le serveur) :
//   1. orientation EXIF ; 2. retournements (dans le repère de l'image) ; 3. rotation (degrés, sens horaire, le cadre
//   s'agrandit pour contenir l'image tournée) ; 4. recadrage (fractions de ce cadre) ; 5. largeur maximale ;
//   4 bis. zones masquées (flou ou pixellisation, en fractions de l'image recadrée) ; 5. largeur maximale ;
//   6. couleurs (luminosité → contraste → saturation → température) ; 7. netteté ; 7 bis. filigrane ; 8. export.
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

/** Préréglages sobres : ils ne font que positionner les curseurs, sur action explicite (annulable). */
export const PREREGLAGES = [
  { valeur: "naturel", libelle: "Naturel", reglages: { luminosite: 4, contraste: 8, saturation: 6, temperature: 0, nettete: 15 } },
  { valeur: "lumineux", libelle: "Lumineux", reglages: { luminosite: 18, contraste: 6, saturation: 4, temperature: 4, nettete: 10 } },
  { valeur: "contraste", libelle: "Contrasté", reglages: { luminosite: 0, contraste: 28, saturation: 10, temperature: 0, nettete: 20 } },
  { valeur: "chaleureux", libelle: "Chaleureux", reglages: { luminosite: 6, contraste: 6, saturation: 8, temperature: 30, nettete: 10 } },
  { valeur: "froid", libelle: "Froid", reglages: { luminosite: 2, contraste: 8, saturation: -6, temperature: -28, nettete: 10 } },
  { valeur: "portrait", libelle: "Portrait doux", reglages: { luminosite: 8, contraste: -10, saturation: -4, temperature: 10, nettete: 0 } },
  { valeur: "nb", libelle: "Noir et blanc", reglages: { luminosite: 2, contraste: 18, saturation: -100, temperature: 0, nettete: 15 } },
] as const;

export const POSITIONS_FILIGRANE = [
  { valeur: "bas-droite", libelle: "En bas à droite" },
  { valeur: "bas-gauche", libelle: "En bas à gauche" },
  { valeur: "haut-droite", libelle: "En haut à droite" },
  { valeur: "haut-gauche", libelle: "En haut à gauche" },
] as const;

/** Largeur du logo en fraction de la largeur de l'image. */
export const TAILLES_FILIGRANE = { petit: 0.14, moyen: 0.2, grand: 0.28 } as const;
export const LOGOS_FILIGRANE = { blanc: "/images/DIWA_MAG_LOGO_Blanc.png", couleur: "/images/DIWA_MAG_LOGO_couleur.png" } as const;
/** Marge du logo au bord, en fraction de la largeur de l'image. */
export const MARGE_FILIGRANE = 0.03;
export const ZONES_MAX = 20;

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
    /** Zones masquées (visages, plaques, documents), en fractions de l'image recadrée. Facultatif (recettes antérieures). */
    zones: z
      .array(z.object({ x: fraction, y: fraction, l: z.number().gt(0).max(1), h: z.number().gt(0).max(1), mode: z.enum(["flou", "pixels"]) }).strict())
      .max(ZONES_MAX)
      .optional(),
    /** Filigrane DIWA MAG facultatif. */
    filigrane: z
      .object({
        logo: z.enum(["blanc", "couleur"]),
        position: z.enum(["bas-droite", "bas-gauche", "haut-droite", "haut-gauche"]),
        taille: z.enum(["petit", "moyen", "grand"]),
        opacite: z.number().int().min(20).max(100),
      })
      .strict()
      .nullable()
      .optional(),
    export: z.object({
      format: z.enum(["auto", "webp", "jpeg", "png"]),
      qualite: z.number().int().min(50).max(95),
      largeurMax: z.union([z.literal(2400), z.literal(1600), z.literal(1200), z.literal(800), z.null()]),
    }),
  })
  .strict()
  .refine((r) => !r.recadrage || (r.recadrage.x + r.recadrage.l <= 1.0001 && r.recadrage.y + r.recadrage.h <= 1.0001), "Recadrage hors de l'image.")
  .refine((r) => (r.zones ?? []).every((z) => z.x + z.l <= 1.0001 && z.y + z.h <= 1.0001), "Zone masquée hors de l'image.");

export type Recette = z.infer<typeof RecetteSchema>;
export type Reglages = Recette["reglages"];
export type Zone = NonNullable<Recette["zones"]>[number];
export type Filigrane = NonNullable<Recette["filigrane"]>;

/** Rectangle du logo dans une image l × h (pixels entiers), pour le serveur comme pour l'aperçu. */
export function cadreFiligrane(l: number, h: number, f: Filigrane, ratioLogo: number) {
  const largeur = Math.max(1, Math.round(l * TAILLES_FILIGRANE[f.taille]));
  const hauteur = Math.max(1, Math.round(largeur / ratioLogo));
  const marge = Math.round(l * MARGE_FILIGRANE);
  const gauche = f.position.endsWith("gauche") ? marge : l - largeur - marge;
  const haut = f.position.startsWith("haut") ? marge : h - hauteur - marge;
  return { gauche: Math.max(0, gauche), haut: Math.max(0, haut), largeur: Math.min(largeur, l), hauteur: Math.min(hauteur, h) };
}

export const RECETTE_VIDE: Recette = {
  v: 1,
  rotation: 0,
  retournementH: false,
  retournementV: false,
  recadrage: null,
  reglages: { luminosite: 0, contraste: 0, saturation: 0, temperature: 0, nettete: 0 },
  zones: [],
  filigrane: null,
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
