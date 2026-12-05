// Extraction technique d'un PDF : pages, lignes de texte positionnées, images positionnées.
// Bibliothèque : unpdf (moteur PDF.js de Mozilla, licence Apache 2.0 / MIT) — exécutée sans
// exécution de code : les scripts JavaScript du PDF sont ignorés par PDF.js, les formulaires XFA
// désactivés, et les liens ne sont jamais suivis.
import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { extractImages, getDocumentProxy, inspectPages } from "unpdf";
import { IMPORT_PDF } from "./config";

/** Boîte en fraction de la page (0 à 1), origine en haut à gauche. */
export type Boite = { x: number; y: number; l: number; h: number };

/**
 * Morceau de texte positionné, tel que le PDF le dessine (souvent une partie de ligne).
 * `police` : nom réel de la police sans préfixe de sous-ensemble (« Garamond-Bold »), vide si inconnu.
 */
export type LigneTexte = {
  page: number;
  texte: string;
  boite: Boite;
  taille: number;
  police: string;
  gras: boolean;
  italique: boolean;
  /** Le PDF place une espace explicite juste avant ce morceau (indice sûr de séparation entre deux mots). */
  espaceAvant?: boolean;
};

export type PageExtraite = {
  numero: number;
  largeur: number;
  hauteur: number;
  caracteres: number;
  /** Page sans texte exploitable (probablement scannée) : sa lecture passe par l'analyse visuelle. */
  scannee: boolean;
};

export type ImageExtraite = {
  id: string; // « p2-i1 »
  page: number;
  boite: Boite;
  largeurPx: number;
  hauteurPx: number;
  /** Nombre de pages où la même image apparaît (logo, filigrane… → probablement décorative). */
  repetitions: number;
  /** Image couvrant presque toute la page (fond, scan). */
  pleinePage: boolean;
  empreinte: string;
  fichier: Buffer;
  format: "jpeg" | "png";
};

/** Rendu d'une page scannée ou aplatie (calques pleine page superposés) : sert à recadrer ses photos. */
export type RasterPage = { page: number; fichier: Buffer; largeurPx: number; hauteurPx: number };

export type Extraction = { pages: PageExtraite[]; lignes: LigneTexte[]; images: ImageExtraite[]; rasters: RasterPage[]; avertissements: string[] };

export class ErreurImport extends Error {}

/** Vérifie la signature réelle du fichier (et non son extension ou le type annoncé par le navigateur). */
export function verifierSignaturePdf(octets: Uint8Array) {
  const entete = Buffer.from(octets.subarray(0, 1024)).toString("latin1");
  if (!entete.includes("%PDF-")) throw new ErreurImport("Ce fichier n'est pas un PDF valide.");
}

export function empreinteSha256(octets: Uint8Array) {
  return createHash("sha256").update(octets).digest("hex");
}

// Opérations PDF.js qui dessinent du texte (showText, showSpacedText, nextLineShowText,
// nextLineSetSpacingShowText) : leurs arguments sont les glyphes, avec leur caractère Unicode.
const OPERATIONS_TEXTE = new Set([44, 45, 46, 47]);

type TexteGlyphes = { plein: string; compact: string; positions: number[] };

/**
 * Texte de la page tel que les glyphes le dessinent : les espaces sont les vrais caractères d'espace du
 * PDF, jamais ceux que PDF.js ajoute quand les lettres sont écartées (approche, texte justifié).
 * `compact` : le même texte sans aucun blanc ; `positions[k]` : place du k-ième caractère dans `plein`.
 */
function texteDesGlyphes(operations: { fnArray: number[]; argsArray: unknown[][] }): TexteGlyphes {
  let plein = "";
  for (let i = 0; i < operations.fnArray.length; i++) {
    if (!OPERATIONS_TEXTE.has(operations.fnArray[i])) continue;
    const liste = operations.argsArray[i]?.[0];
    if (!Array.isArray(liste)) continue;
    for (const g of liste) {
      if (g && typeof g === "object" && "unicode" in g) plein += String((g as { unicode: string }).unicode).normalize("NFKC");
    }
    // Fin d'opération : ni espace (un mot peut se poursuivre dans l'opération suivante) ni caractère.
    plein += "\u0000";
  }
  let compact = "";
  const positions: number[] = [];
  for (let k = 0; k < plein.length; k++) {
    if (/\s|\u0000/.test(plein[k])) continue;
    compact += plein[k];
    positions.push(k);
  }
  return { plein, compact, positions };
}

/** Morceau dont presque toutes les lettres sont séparées par une espace : « u n e p e t i t e », « e s t ».
 * Sans risque si le critère est large : le texte reconstitué est toujours celui des glyphes du PDF. */
function lettresEspacees(t: string) {
  const elements = t.trim().split(" ");
  return elements.length >= 2 && elements.filter((e) => e.length === 1).length / elements.length >= 0.7;
}

/** Retrouve un morceau aux lettres espacées dans le texte des glyphes, avec ses vraies espaces. */
function reconstituer(t: string, g: TexteGlyphes, depuis: number): { texte: string; fin: number } | null {
  const cle = t.normalize("NFKC").replace(/\s+/g, "");
  if (!cle) return null;
  let k = g.compact.indexOf(cle, depuis);
  if (k === -1) k = g.compact.indexOf(cle);
  if (k === -1) return null;
  const texte = g.plein.slice(g.positions[k], g.positions[k + cle.length - 1] + 1).replace(/\u0000/g, "").replace(/\s+/g, " ");
  return texte.replace(/ /g, "") === cle ? { texte, fin: k + cle.length } : null;
}

// Précision fine : les écarts entre lettres (quelques centièmes de cadratin) décident des espaces entre mots.
const arrondi = (n: number) => Math.round(n * 100000) / 100000;

export async function extrairePdf(octets: Uint8Array): Promise<Extraction> {
  verifierSignaturePdf(octets);
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(octets), {
      isOffscreenCanvasSupported: false,
      isImageDecoderSupported: false,
      enableXfa: false,
      // Conserve le nom réel des polices (« Garamond-Bold ») : indice de gras pour les intertitres.
      fontExtraProperties: true,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/password/i.test(message)) throw new ErreurImport("Ce PDF est protégé par un mot de passe : retirez la protection avant de l'importer.");
    throw new ErreurImport("Le PDF est illisible ou endommagé.");
  }
  if (pdf.numPages < 1) throw new ErreurImport("Le PDF ne contient aucune page.");
  if (pdf.numPages > IMPORT_PDF.pagesMax) {
    throw new ErreurImport(`Le PDF compte ${pdf.numPages} pages : la limite est de ${IMPORT_PDF.pagesMax} pages par article.`);
  }

  const avertissements: string[] = [];
  const inspection = await inspectPages(pdf);

  const pages: PageExtraite[] = [];
  const lignes: LigneTexte[] = [];
  const brutes: Omit<ImageExtraite, "repetitions" | "id">[] = [];
  const couches = new Map<number, { pixels: Buffer; largeur: number; hauteur: number }[]>();

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const vue = page.getViewport({ scale: 1 });
    const [, , L, H] = page.view; // boîte en coordonnées PDF
    const largeur = L - page.view[0];
    const hauteur = H - page.view[1];
    const insp = inspection.pages[n - 1];
    const visibles = insp.textLength - insp.invisibleTextLength;
    const scannee = visibles < 40 && insp.imageCoverage > 0.5;
    pages.push({ numero: n, largeur: Math.round(vue.width), hauteur: Math.round(vue.height), caracteres: visibles, scannee });

    // Texte de la page dans l'ordre du flux du PDF, avec la police de chaque morceau. La liste des
    // opérations est calculée d'abord : elle charge les polices, dont on lit alors le nom réel.
    const contenu = await page.getTextContent();
    const glyphes = texteDesGlyphes(await page.getOperatorList());
    let curseur = 0;
    const polices = new Map<string, { police: string; gras: boolean; italique: boolean }>();
    let espaceEnAttente = false;
    for (const item of contenu.items) {
      if (!("str" in item)) continue;
      let t = item.str.replace(/\s+/g, " ");
      if (!t.trim()) {
        // Espace seule : elle n'est pas gardée comme morceau, mais marque le début du mot suivant.
        if (t) espaceEnAttente = true;
        continue;
      }
      // Lettres espacées (« u n e p e t i t e ») : texte reconstitué d'après les glyphes du PDF.
      if (lettresEspacees(t)) {
        const r = reconstituer(t, glyphes, curseur);
        if (r) {
          t = (t.startsWith(" ") ? " " : "") + r.texte + (t.endsWith(" ") ? " " : "");
          curseur = r.fin;
        }
      }
      const espaceAvant = espaceEnAttente || t.startsWith(" ");
      espaceEnAttente = t.endsWith(" ");
      const [, , c, d, e, f] = item.transform as number[];
      const taille = Math.hypot(c, d);
      if (!taille) continue;
      let p = polices.get(item.fontName);
      if (!p) {
        p = lirePolice(page, item.fontName);
        polices.set(item.fontName, p);
      }
      lignes.push({
        page: n,
        texte: t,
        taille: arrondi(taille),
        ...p,
        espaceAvant,
        boite: {
          x: arrondi((e - page.view[0]) / largeur),
          y: arrondi(1 - (f - page.view[1] + taille) / hauteur),
          l: arrondi(item.width / largeur),
          h: arrondi(taille / hauteur),
        },
      });
    }

    let images;
    try {
      images = await extractImages(pdf, n);
    } catch {
      avertissements.push(`Page ${n} : certaines images n'ont pas pu être extraites.`);
      continue;
    }
    for (const img of images) {
      if (img.width < IMPORT_PDF.imagePixelsMin || img.height < IMPORT_PDF.imagePixelsMin) continue;
      const boite = {
        x: arrondi((img.bounds.x - page.view[0]) / largeur),
        y: arrondi(1 - (img.bounds.y - page.view[1] + img.bounds.height) / hauteur),
        l: arrondi(img.bounds.width / largeur),
        h: arrondi(img.bounds.height / hauteur),
      };
      if (boite.l * boite.h < 0.01) continue; // vignette minuscule sur la page
      const pixels = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
      // Image uniforme (calque vide, aplat de couleur) : rien d'éditorial.
      const stats = await sharp(pixels, { raw: { width: img.width, height: img.height, channels: 4 } }).stats();
      if (stats.channels.every((c) => c.stdev < 4)) continue;
      if (scannee && boite.l * boite.h > 0.85) {
        // Page scannée ou aplatie : ses calques pleine page forment le rendu de la page, pas des photos.
        const liste = couches.get(n) ?? [];
        liste.push({ pixels, largeur: img.width, hauteur: img.height });
        couches.set(n, liste);
        continue;
      }
      const empreinte = createHash("sha1").update(pixels).digest("hex");
      const transparente = aDeLaTransparence(pixels);
      const base = sharp(pixels, { raw: { width: img.width, height: img.height, channels: 4 } });
      const fichier = transparente ? await base.png({ compressionLevel: 9 }).toBuffer() : await base.flatten({ background: "#ffffff" }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
      brutes.push({
        page: n,
        boite,
        largeurPx: img.width,
        hauteurPx: img.height,
        pleinePage: boite.l * boite.h > 0.85,
        empreinte,
        fichier,
        format: transparente ? "png" : "jpeg",
      });
    }
  }

  // Regroupe les images identiques répétées sur plusieurs pages (logos, fonds) : une seule entrée.
  const vues = new Map<string, ImageExtraite>();
  const compteParPage = new Map<number, number>();
  for (const b of brutes) {
    const deja = vues.get(b.empreinte);
    if (deja) {
      deja.repetitions++;
      continue;
    }
    const rang = (compteParPage.get(b.page) ?? 0) + 1;
    compteParPage.set(b.page, rang);
    vues.set(b.empreinte, { ...b, id: `p${b.page}-i${rang}`, repetitions: 1 });
  }
  let images = [...vues.values()];
  if (images.length > IMPORT_PDF.imagesMax) {
    avertissements.push(`Le document contient ${images.length} images : seules les ${IMPORT_PDF.imagesMax} plus grandes ont été conservées.`);
    images = images.sort((a, b) => b.boite.l * b.boite.h - a.boite.l * a.boite.h).slice(0, IMPORT_PDF.imagesMax);
    images.sort((a, b) => a.page - b.page || a.boite.y - b.boite.y);
  }
  const rasters: RasterPage[] = [];
  for (const [page, liste] of couches) {
    const raster = await composerPage(page, liste);
    // Calques sans contenu photographique (masques, fonds) : pas un scan, rien à recadrer.
    // Mesure simple : un JPEG presque vide pèse très peu par pixel, un scan ou une photo beaucoup plus.
    if (raster.fichier.length / (raster.largeurPx * raster.hauteurPx) > 0.02) rasters.push(raster);
  }
  const scannees = pages.filter((p) => p.scannee).map((p) => p.numero);
  if (scannees.length) avertissements.push(`Page(s) ${scannees.join(", ")} sans texte sélectionnable (document scanné ?) : lecture par analyse visuelle, à relire attentivement.`);
  await pdf.cleanup();
  return { pages, lignes, images, rasters, avertissements };
}

/** Superpose les calques pleine page (dans l'ordre de peinture) pour reconstituer la page. */
async function composerPage(page: number, liste: { pixels: Buffer; largeur: number; hauteur: number }[]): Promise<RasterPage> {
  const [base, ...autres] = liste; // le premier calque peint est le fond
  const largeur = base.largeur;
  const hauteur = base.hauteur;
  const calques = await Promise.all(
    autres.map(async (c) => ({
      input: await sharp(c.pixels, { raw: { width: c.largeur, height: c.hauteur, channels: 4 } }).resize(largeur, hauteur, { fit: "fill" }).png().toBuffer(),
    })),
  );
  const fichier = await sharp(base.pixels, { raw: { width: largeur, height: hauteur, channels: 4 } })
    .composite(calques)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
  return { page, fichier, largeurPx: largeur, hauteurPx: hauteur };
}

/** Recadre une zone (en fraction de page) dans le rendu d'une page scannée. */
export async function recadrerZone(raster: RasterPage, boite: Boite) {
  const bornes = (v: number) => Math.min(1, Math.max(0, v));
  const x = Math.round(bornes(boite.x) * raster.largeurPx);
  const y = Math.round(bornes(boite.y) * raster.hauteurPx);
  const l = Math.min(raster.largeurPx - x, Math.round(bornes(boite.l) * raster.largeurPx));
  const h = Math.min(raster.hauteurPx - y, Math.round(bornes(boite.h) * raster.hauteurPx));
  if (l < 40 || h < 40) return null;
  const fichier = await sharp(raster.fichier).extract({ left: x, top: y, width: l, height: h }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  return { fichier, largeurPx: l, hauteurPx: h };
}

/** Nom réel d'une police chargée (« ABCDEF+Garamond-Bold » → « Garamond-Bold ») et son style. */
function lirePolice(page: { commonObjs: { has(id: string): boolean; get(id: string): unknown } }, id: string) {
  let nom = "";
  let gras = false;
  let italique = false;
  try {
    if (page.commonObjs.has(id)) {
      const f = page.commonObjs.get(id) as { name?: string; bold?: boolean; italic?: boolean } | null;
      nom = (f?.name ?? "").replace(/^[A-Z]{6}\+/, "");
      gras = Boolean(f?.bold) || /bold|black|heavy|semibold|demibold|extrabold|ultra/i.test(nom);
      italique = Boolean(f?.italic) || /italic|oblique/i.test(nom);
    }
  } catch {
    // Police non chargée : style inconnu, traité comme du texte courant.
  }
  return { police: nom, gras, italique };
}

function aDeLaTransparence(rgba: Buffer) {
  for (let i = 3; i < rgba.length; i += 4 * 7) if (rgba[i] < 250) return true;
  return false;
}
