// DIWAA IMAGE STUDIO — rendu serveur d'une recette avec sharp, sur l'ORIGINAL (jamais modifié).
// Chaque étape est un passage sharp distinct (pixels bruts entre deux) : l'ordre des opérations est garanti,
// identique à celui de l'aperçu (lib/image-studio/recette.ts).
import "server-only";
import sharp, { type Matrix4x4, type Metadata, type OutputInfo, type Sharp } from "sharp";
import { cadreFiligrane, couleursNeutres, matriceCouleurs, type Recette, type Zone } from "@/lib/image-studio/recette";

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

/** Ressources externes à la recette : le fichier du logo (lu par l'appelant, sur disque ou par HTTP). */
export type Ressources = { logo?: (variante: "blanc" | "couleur") => Promise<Buffer> };

/** Rectangle en pixels entiers d'une zone exprimée en fractions (au moins 1 pixel, dans l'image). */
function rectangle(z: { x: number; y: number; l: number; h: number }, L: number, H: number) {
  const left = Math.min(L - 1, Math.max(0, Math.round(z.x * L)));
  const top = Math.min(H - 1, Math.max(0, Math.round(z.y * H)));
  return { left, top, width: Math.max(1, Math.min(L - left, Math.round(z.l * L))), height: Math.max(1, Math.min(H - top, Math.round(z.h * H))) };
}

/**
 * Masque une zone de façon irréversible dans le fichier (visage, plaque, document) :
 * flou gaussien fort (σ = 12 % du petit côté, 6 px au moins) ou pixellisation (10 blocs sur le petit côté au plus).
 */
async function masquer(b: Brut, z: Zone) {
  const r = rectangle(z, b.info.width, b.info.height);
  const piece = await versBrut(brut(b).extract(r));
  const cote = Math.min(r.width, r.height);
  if (z.mode === "flou") {
    // Deux passes : le flou d'une zone large reste fort même en bordure.
    let p = await versBrut(brut(piece).blur(Math.max(6, cote * 0.12)));
    p = await versBrut(brut(p).blur(Math.max(3, cote * 0.06)));
    return { piece: p, r };
  }
  const bloc = Math.max(6, Math.ceil(cote / 10));
  const petite = await versBrut(brut(piece).resize(Math.max(1, Math.round(r.width / bloc)), Math.max(1, Math.round(r.height / bloc)), { fit: "fill", kernel: "linear" }));
  const p = await versBrut(brut(petite).resize(r.width, r.height, { fit: "fill", kernel: "nearest" }));
  return { piece: p, r };
}

/** Recopie une pièce (mêmes couches) dans l'image, ligne par ligne (la composition sharp sur pixels bruts ignore la
 *  position demandée). */
function coller(b: Brut, piece: Brut, r: { left: number; top: number; width: number; height: number }) {
  const c = b.info.channels;
  const ligne = r.width * c;
  for (let y = 0; y < r.height; y++) piece.data.copy(b.data, ((r.top + y) * b.info.width + r.left) * c, y * ligne, (y + 1) * ligne);
}

/** Applique la recette à l'original et encode le résultat. Les métadonnées EXIF (GPS, appareil) ne sont pas copiées. */
export async function appliquerRecette(entree: Buffer, recette: Recette, ressources: Ressources = {}): Promise<Rendu> {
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
  // 4 bis. Zones masquées, en pleine définition (fractions de l'image recadrée).
  const zones = recette.zones ?? [];
  if (zones.length) {
    // Toutes les zones sont calculées sur l'image d'origine, puis recopiées.
    const masques = [];
    for (const z of zones) masques.push(await masquer(b, z));
    for (const m of masques) coller(b, m.piece, m.r);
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
  // 7 bis. Filigrane DIWA MAG (logo transparent, opacité réglable), sur l'image finale.
  if (recette.filigrane) {
    if (!ressources.logo) throw new ErreurImage("Logo du filigrane indisponible.");
    const f = recette.filigrane;
    const fichier = await ressources.logo(f.logo);
    const meta = await sharp(fichier).metadata();
    const c = cadreFiligrane(b.info.width, b.info.height, f, (meta.width ?? 1) / (meta.height ?? 1));
    const logo = await sharp(fichier).resize(c.largeur, c.hauteur, { fit: "fill" }).ensureAlpha().toColourspace("srgb").raw().toBuffer();
    // Fondu « par-dessus » : sortie = logo · a + image · (1 − a), a = alpha du logo × opacité.
    const k = b.info.channels;
    const opacite = f.opacite / 100;
    for (let y = 0; y < c.hauteur; y++) {
      for (let x = 0; x < c.largeur; x++) {
        const i = (y * c.largeur + x) * 4;
        const a = (logo[i + 3] / 255) * opacite;
        if (a <= 0) continue;
        const j = ((c.haut + y) * b.info.width + c.gauche + x) * k;
        for (let n = 0; n < 3; n++) b.data[j + n] = Math.round(logo[i + n] * a + b.data[j + n] * (1 - a));
        if (k === 4) b.data[j + 3] = Math.round(255 * a + b.data[j + 3] * (1 - a));
      }
    }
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
