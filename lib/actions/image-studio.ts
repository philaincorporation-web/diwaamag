"use server";
// DIWAA IMAGE STUDIO — aperçu exact (rendu sharp) et enregistrement d'une nouvelle version d'un média.
// L'original n'est jamais modifié ; les articles qui l'utilisent gardent son adresse.

import { z } from "zod";
import { prisma } from "@/lib/db";
import { exigerAdmin, journaliser } from "@/lib/admin";
import { RecetteSchema, type Recette } from "@/lib/image-studio/recette";
import { appliquerRecette, ErreurImage, vignetteApercu } from "@/lib/image-studio/traitement";
import { lireOriginal } from "@/lib/image-studio/source";
import { stockerImage } from "@/lib/image-studio/stockage";
import { ecrirePointFocal, lirePointFocal } from "@/lib/point-focal";

const point = (v: string | null) => {
  const p = lirePointFocal(v);
  return p ? ecrirePointFocal(p) : null;
};

type Resultat<T> = ({ ok: true } & T) | { ok: false; message: string };

/** Au plus deux rendus sharp simultanés par instance serveur (mémoire). */
const RENDUS_MAX = 2;
let enCours = 0;
async function limiter<T>(f: () => Promise<T>): Promise<T> {
  if (enCours >= RENDUS_MAX) throw new ErreurImage("Le serveur traite déjà d'autres images : réessayez dans un instant.");
  enCours++;
  try {
    return await f();
  } finally {
    enCours--;
  }
}

async function charger(mediaId: string, recette: unknown) {
  const r = RecetteSchema.safeParse(recette);
  if (!r.success) throw new ErreurImage("Réglages invalides.");
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media || media.type !== "IMAGE") throw new ErreurImage("Image introuvable.");
  return { media, recette: r.data as Recette };
}

function echec(e: unknown): { ok: false; message: string } {
  if (e instanceof ErreurImage) return { ok: false, message: e.message };
  console.error("[image-studio]", e);
  return { ok: false, message: "Le traitement de l'image a échoué." };
}

export async function apercuExact(mediaId: string, recette: unknown): Promise<Resultat<{ src: string; largeur: number; hauteur: number; poids: number; format: string; poidsOriginal: number }>> {
  await exigerAdmin();
  try {
    const { media, recette: rec } = await charger(mediaId, recette);
    return await limiter(async () => {
      const original = await lireOriginal(media.url);
      const rendu = await appliquerRecette(original, rec);
      return { ok: true, src: await vignetteApercu(rendu), largeur: rendu.largeur, hauteur: rendu.hauteur, poids: rendu.poids, format: rendu.format, poidsOriginal: original.length };
    });
  } catch (e) {
    return echec(e);
  }
}

const MetaSchema = z.object({
  alt: z.string().trim().min(3, "Le texte alternatif est obligatoire (3 caractères minimum).").max(500),
  legende: z.string().trim().max(1000),
  credit: z.string().trim().max(300),
  source: z.string().trim().max(500),
  droits: z.string().trim().max(500),
  pointFocal: z.string().nullable(),
});
export type MetaVersion = z.infer<typeof MetaSchema>;

export async function enregistrerVersion(mediaId: string, recette: unknown, meta: MetaVersion): Promise<Resultat<{ id: string; url: string }>> {
  const admin = await exigerAdmin();
  const m = MetaSchema.safeParse(meta);
  if (!m.success) return { ok: false, message: m.error.issues[0]?.message ?? "Informations invalides." };
  try {
    const { media, recette: rec } = await charger(mediaId, recette);
    const rendu = await limiter(async () => appliquerRecette(await lireOriginal(media.url), rec));
    const { url, publicId } = await stockerImage(rendu.buffer, rendu.format);
    // Une version d'une version reste rattachée à l'original d'origine.
    const parentId = media.parentId ?? media.id;
    const vide = (s: string) => s || null;
    const version = await prisma.media.create({
      data: {
        url,
        publicId,
        type: "IMAGE",
        texteAlternatif: m.data.alt,
        legende: vide(m.data.legende),
        credit: vide(m.data.credit),
        source: vide(m.data.source),
        droits: vide(m.data.droits),
        largeur: rendu.largeur,
        hauteur: rendu.hauteur,
        poids: rendu.poids,
        format: rendu.format,
        parentId,
        recette: media.parentId ? { ...rec, depuis: media.id } : rec,
        pointFocal: point(m.data.pointFocal),
        ajouteParId: admin.id,
      },
    });
    await journaliser(admin.id, "RETOUCHE", "Media", version.id, { original: parentId, depuis: media.id, format: rendu.format, poids: rendu.poids });
    return { ok: true, id: version.id, url };
  } catch (e) {
    return echec(e);
  }
}

/** Point focal d'une image existante, sans nouvelle version (le fichier ne change pas). Les articles qui l'utilisent
 *  déjà gardent leur propre réglage ; il sera repris par les prochains choix de cette image. */
export async function enregistrerPointFocal(mediaId: string, valeur: string | null): Promise<{ ok: boolean; message: string }> {
  const admin = await exigerAdmin();
  const media = await prisma.media.findUnique({ where: { id: mediaId }, select: { type: true } });
  if (!media || media.type !== "IMAGE") return { ok: false, message: "Image introuvable." };
  const pointFocal = point(valeur);
  await prisma.media.update({ where: { id: mediaId }, data: { pointFocal } });
  await journaliser(admin.id, "MODIFICATION", "Media", mediaId, { pointFocal });
  return { ok: true, message: pointFocal ? "Point focal enregistré." : "Point focal retiré." };
}
