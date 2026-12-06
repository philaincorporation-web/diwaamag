// DIWAA IMAGE STUDIO — rendu serveur d'une recette avec sharp, sur l'ORIGINAL (jamais modifié).
// Chaque étape est un passage sharp distinct (pixels bruts entre deux) : l'ordre des opérations est garanti,
// identique à celui de l'aperçu (lib/image-studio/recette.ts).
import "server-only";
import sharp, { type Matrix4x4, type Metadata, type OutputInfo, type Sharp } from "sharp";
import { couleursNeutres, matriceCouleurs, type Recette } from "@/lib/image-studio/recette";

/** Limites : 40 Mo par fichier, 50 millions de pixels (≈ 8 660 × 5 770), 60 s par opération sharp. */
export const POIDS_MAX = 40 * 1024 * 1024;
export const PIXELS_MAX = 50_000_000;
const DELAI_S = 60;

/** Formats réellement acceptés (signature lue par sharp, pas le type annoncé). GIF : première image seulement. */
export const FORMATS_ACCEPTES = ["jpeg", "png", "webp", "avif", "heif", "gif"] as const;

export class ErreurImage extends Error {}

type Brut = { data: Buffer; info: OutputInfo };

const options = { limitInputPixels: PIXELS_MAX, failOn: "error" as const };
const brut = (b: Brut) => sharp(b.data, { raw: { width: b.info.width, height: b.info.height, channels: b.info.channels }, limitInputPixels: PIXELS_MAX }).timeout({ seconds: DELAI_S });
const versBrut = (s: Sharp) => s.raw().toBuffer({ resolveWithObject: true });

/** Vérifie la signature réelle, le poids et le nombre de pixels d'un fichier image. */
export async function verifierImage(entree: Buffer) {
  if (entree.length > POIDS_MAX) throw new ErreurImage("Image trop lourde (40 Mo maximum).");
  let meta: Metadata;
  try {
    meta = await sharp(entree, options).metadata();
  } catch {
    throw new ErreurImage("Ce fichier n'est pas une image valide.");
  }
  if (!meta.format || !(FORMATS_ACCEPTES as readonly string[]).includes(meta.format)) throw new ErreurImage("Format d'image non pris en charge (JPEG, PNG, WebP, AVIF, GIF).");
  if (!meta.width || !meta.height) throw new ErreurImage("Dimensions de l'image illisibles.");
  if (meta.width * meta.height > PIXELS_MAX) throw new ErreurImage("Image trop grande (50 millions de pixels maximum).");
  // Dimensions affichées (orientation EXIF appliquée).
  const tourne = (meta.orientation ?? 1) >= 5;
  return { format: meta.format, largeur: tourne ? meta.height : meta.width, hauteur: tourne ? meta.width : meta.height, transparence: Boolean(meta.hasAlpha) };
}

export type Rendu = { buffer: Buffer; format: "webp" | "jpeg" | "png"; largeur: number; hauteur: number; poids: number };

/** Applique la recette à l'original et encode le résultat. Les métadonnées EXIF (GPS, appareil) ne sont pas copiées. */
export async function appliquerRecette(entree: Buffer, recette: Recette): Promise<Rendu> {
  await verifierImage(entree);
  // 1. Orientation EXIF, conversion sRGB (niveaux de gris, CMJN → 3 couches, 4 avec transparence), pixels bruts.
  //    Une seule image pour un GIF animé.
  let b: Brut = await versBrut(sharp(entree, options).timeout({ seconds: DELAI_S }).rotate().toColourspace("srgb"));
  const alpha = b.info.channels === 4;

  // 2. Retournements, dans le repère de l'image.
  if (recette.retournementH || recette.retournementV) {
    let s = brut(b);
    if (recette.retournementV) s = s.flip();
    if (recette.retournementH) s = s.flop();
    b = await versBrut(s);
  }
  // 3. Rotation (le cadre s'agrandit ; coins vides blancs, ou transparents si l'image a une transparence).
  if (recette.rotation % 360 !== 0) {
    b = await versBrut(brut(b).rotate(recette.rotation, { background: alpha ? { r: 0, g: 0, b: 0, alpha: 0 } : { r: 255, g: 255, b: 255, alpha: 1 } }));
  }
  // 4. Recadrage en fractions du cadre.
  if (recette.recadrage) {
    const { width: L, height: H } = b.info;
    const left = Math.min(L - 1, Math.max(0, Math.round(recette.recadrage.x * L)));
    const top = Math.min(H - 1, Math.max(0, Math.round(recette.recadrage.y * H)));
    const width = Math.max(1, Math.min(L - left, Math.round(recette.recadrage.l * L)));
    const height = Math.max(1, Math.min(H - top, Math.round(recette.recadrage.h * H)));
    b = await versBrut(brut(b).extract({ left, top, width, height }));
  }
  // 5. Largeur maximale (jamais d'agrandissement).
  if (recette.export.largeurMax && b.info.width > recette.export.largeurMax) {
    b = await versBrut(brut(b).resize({ width: recette.export.largeurMax, withoutEnlargement: true }));
  }
  // 6. Couleurs : M · x + décalage en UNE transformation, écrêtée une seule fois à la fin, comme le feColorMatrix
  //    de l'aperçu. Le décalage passe par une 4e couche constante (255) ; la transparence éventuelle est mise de côté.
  if (!couleursNeutres(recette.reglages)) {
    const { m, decalage } = matriceCouleurs(recette.reglages);
    const { width, height } = b.info;
    const couche = alpha ? await brut(b).extractChannel(3).raw().toBuffer() : null;
    const constante = await versBrut(brut(b).removeAlpha().ensureAlpha(1));
    const m4 = [...m.map((l, i) => [...l, decalage[i] / 255]), [0, 0, 0, 1]] as Matrix4x4;
    b = await versBrut(brut(await versBrut(brut(constante).recomb(m4))).removeAlpha());
    if (couche) b = await versBrut(brut(b).joinChannel(couche, { raw: { width, height, channels: 1 } }));
  }
  // 7. Netteté.
  if (recette.reglages.nettete > 0) {
    b = await versBrut(brut(b).sharpen({ sigma: 0.5 + (recette.reglages.nettete / 100) * 1.5 }));
  }
  // 8. Export. « auto » : PNG seulement si la transparence est réellement utilisée.
  let format = recette.export.format;
  if (format === "auto") format = alpha && !(await brut(b).stats()).isOpaque ? "png" : "webp";
  let sortie = brut(b);
  if (format === "jpeg") sortie = sortie.flatten({ background: "#ffffff" }).jpeg({ quality: recette.export.qualite, mozjpeg: true });
  else if (format === "png") sortie = sortie.png({ compressionLevel: 9 });
  else sortie = sortie.webp({ quality: recette.export.qualite, effort: 4 });
  const { data, info } = await sortie.toBuffer({ resolveWithObject: true });
  return { buffer: data, format, largeur: info.width, hauteur: info.height, poids: data.length };
}

/** Réduction pour l'aperçu exact renvoyé au navigateur (jamais stockée). */
export async function vignetteApercu(rendu: Rendu, largeur = 1400) {
  const data = await sharp(rendu.buffer).resize({ width: largeur, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  return `data:image/webp;base64,${data.toString("base64")}`;
}
