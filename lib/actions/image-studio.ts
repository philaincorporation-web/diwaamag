"use server";
// DIWAA IMAGE STUDIO — aperçu exact (rendu sharp) et enregistrement d'une nouvelle version d'un média.
// L'original n'est jamais modifié ; les articles qui l'utilisent gardent son adresse.

import { z } from "zod";
import { prisma } from "@/lib/db";
import { exigerAdmin, journaliser } from "@/lib/admin";
import { LOGOS_FILIGRANE, RecetteSchema, type Recette } from "@/lib/image-studio/recette";
import { appliquerRecette, ErreurImage, verifierImage, vignetteApercu } from "@/lib/image-studio/traitement";
import { lireOriginal } from "@/lib/image-studio/source";
import { publicIdDepuisUrl, sourceAutorisee, urlTravail } from "@/lib/image-studio/adresses";
import type { MediaStudio } from "@/components/admin/image-studio/studio";
import { stockerImage } from "@/lib/image-studio/stockage";
import { ecrirePointFocal, lirePointFocal } from "@/lib/point-focal";

const point = (v: string | null) => {
  const p = lirePointFocal(v);
  return p ? ecrirePointFocal(p) : null;
};

/** Logo du filigrane : fichier du site (disque, ou HTTP en production). */
const ressources = { logo: (v: "blanc" | "couleur") => lireOriginal(LOGOS_FILIGRANE[v]) };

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

/** Image à retoucher : un média de la médiathèque (id), ou une image du site désignée par son adresse (bloc d'article,
 *  image de Une importée…), qui n'est enregistrée dans la médiathèque qu'au premier enregistrement. */
export type RefImage = { id: string } | { url: string };
const RefSchema = z.union([z.object({ id: z.string().min(1).max(60) }).strict(), z.object({ url: z.string().min(1).max(1000) }).strict()]);

async function charger(ref: unknown) {
  const r = RefSchema.safeParse(ref);
  if (!r.success) throw new ErreurImage("Image introuvable.");
  if ("id" in r.data) {
    const media = await prisma.media.findUnique({ where: { id: r.data.id } });
    if (!media || media.type !== "IMAGE") throw new ErreurImage("Image introuvable.");
    return { media, url: media.url };
  }
  const url = r.data.url;
  if (!sourceAutorisee(url)) throw new ErreurImage("Cette image n'est pas hébergée par le site : elle ne peut pas être retouchée ici.");
  const media = await prisma.media.findFirst({ where: { url, type: "IMAGE" }, orderBy: { creeLe: "asc" } });
  return { media, url };
}

function recetteValide(recette: unknown) {
  const r = RecetteSchema.safeParse(recette);
  if (!r.success) throw new ErreurImage("Réglages invalides.");
  return r.data as Recette;
}

/** Enregistre dans la médiathèque l'original d'une image qui n'y était pas encore (fichier inchangé). */
async function enregistrerOriginal(url: string, original: Buffer, alt: string, adminId: string) {
  const v = await verifierImage(original);
  return prisma.media.create({
    data: { url, publicId: publicIdDepuisUrl(url), type: "IMAGE", texteAlternatif: alt, largeur: v.largeur, hauteur: v.hauteur, poids: original.length, format: v.format, ajouteParId: adminId },
  });
}

function echec(e: unknown): { ok: false; message: string } {
  if (e instanceof ErreurImage) return { ok: false, message: e.message };
  console.error("[image-studio]", e);
  return { ok: false, message: "Le traitement de l'image a échoué." };
}

export async function apercuExact(ref: RefImage, recette: unknown): Promise<Resultat<{ src: string; largeur: number; hauteur: number; poids: number; format: string; poidsOriginal: number }>> {
  await exigerAdmin();
  try {
    const rec = recetteValide(recette);
    const { url } = await charger(ref);
    return await limiter(async () => {
      const original = await lireOriginal(url);
      const rendu = await appliquerRecette(original, rec, ressources);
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

export async function enregistrerVersion(ref: RefImage, recette: unknown, meta: MetaVersion): Promise<Resultat<{ id: string; url: string }>> {
  const admin = await exigerAdmin();
  const m = MetaSchema.safeParse(meta);
  if (!m.success) return { ok: false, message: m.error.issues[0]?.message ?? "Informations invalides." };
  try {
    const rec = recetteValide(recette);
    const charge = await charger(ref);
    const original = await lireOriginal(charge.url);
    const rendu = await limiter(async () => appliquerRecette(original, rec, ressources));
    const media = charge.media ?? (await enregistrerOriginal(charge.url, original, m.data.alt, admin.id));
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
export async function enregistrerPointFocal(ref: RefImage, valeur: string | null, alt: string): Promise<{ ok: boolean; message: string }> {
  const admin = await exigerAdmin();
  try {
    const charge = await charger(ref);
    const pointFocal = point(valeur);
    let media = charge.media;
    if (!media) {
      if (alt.trim().length < 3) return { ok: false, message: "Le texte alternatif est obligatoire (onglet Infos)." };
      media = await enregistrerOriginal(charge.url, await lireOriginal(charge.url), alt.trim(), admin.id);
    }
    await prisma.media.update({ where: { id: media.id }, data: { pointFocal } });
    await journaliser(admin.id, "MODIFICATION", "Media", media.id, { pointFocal });
    return { ok: true, message: pointFocal ? "Point focal enregistré." : "Point focal retiré." };
  } catch (e) {
    return echec(e);
  }
}

/** Données du studio pour une image désignée par son adresse (bloc d'article, image de Une). */
export async function preparerStudio(url: string, altBloc: string): Promise<Resultat<{ media: MediaStudio }>> {
  await exigerAdmin();
  try {
    const { media } = await charger({ url });
    const parent = media?.parentId ? await prisma.media.findUnique({ where: { id: media.parentId }, select: { id: true, texteAlternatif: true } }) : null;
    return {
      ok: true,
      media: {
        id: media?.id ?? null,
        url,
        apercuUrl: urlTravail(url),
        alt: media?.texteAlternatif ?? altBloc,
        legende: media?.legende ?? "",
        credit: media?.credit ?? "",
        source: media?.source ?? "",
        droits: media?.droits ?? "",
        largeur: media?.largeur ?? null,
        hauteur: media?.hauteur ?? null,
        poids: media?.poids ?? null,
        pointFocal: media?.pointFocal ?? null,
        original: parent ? { id: parent.id, alt: parent.texteAlternatif } : null,
      },
    };
  } catch (e) {
    return echec(e);
  }
}
