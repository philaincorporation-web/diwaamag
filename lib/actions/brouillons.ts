"use server";

// Brouillons de travail enregistrés automatiquement pendant l'édition d'un article (modèle BrouillonArticle).
// Rien n'est publié : l'article lui-même ne change qu'avec « Enregistrer » ou « Publier ». Ces actions servent aussi
// à savoir qui d'autre modifie l'article et si une nouvelle version a été enregistrée depuis son ouverture.

import { z } from "zod";
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { TiptapDoc } from "@/lib/content";

/** Un autre rédacteur est considéré « en train de modifier » si son brouillon a bougé depuis moins de 3 minutes. */
const PRESENCE_MS = 3 * 60 * 1000;
/** Au-delà, le contenu n'est pas gardé (protection contre un envoi anormal). */
const TAILLE_MAX = 2_000_000;

export type EtatEdition = {
  /** Autres rédacteurs qui modifient l'article en ce moment. */
  autres: { nom: string; majLe: string }[];
  /** Version enregistrée par quelqu'un d'autre depuis l'ouverture (versionBase), sinon null. */
  nouvelleVersion: { id: string; par: string; le: string } | null;
};

export type ResultatBrouillon = { ok: true; majLe: string; edition: EtatEdition } | { ok: false; message: string };

const schema = z.object({
  articleId: z.string().min(1),
  titre: z.string().max(400),
  chapeau: z.string().max(2000),
  contenu: z.string().min(2).max(TAILLE_MAX),
  versionBase: z.string().nullable(),
});

async function lireEtat(articleId: string, adminId: string, versionBase: string | null): Promise<EtatEdition> {
  const [autres, derniere] = await Promise.all([
    prisma.brouillonArticle.findMany({
      where: { articleId, adminId: { not: adminId }, majLe: { gt: new Date(Date.now() - PRESENCE_MS) } },
      select: { majLe: true, admin: { select: { nom: true } } },
      orderBy: { majLe: "desc" },
    }),
    prisma.articleVersion.findFirst({
      where: { articleId },
      orderBy: { creeLe: "desc" },
      select: { id: true, creeLe: true, modifieParId: true, modifiePar: { select: { nom: true } } },
    }),
  ]);
  const nouvelle = derniere && derniere.id !== versionBase && derniere.modifieParId !== adminId ? derniere : null;
  return {
    autres: autres.map((b) => ({ nom: b.admin.nom, majLe: b.majLe.toISOString() })),
    nouvelleVersion: nouvelle ? { id: nouvelle.id, par: nouvelle.modifiePar.nom, le: nouvelle.creeLe.toISOString() } : null,
  };
}

/** Enregistre (ou remplace) le brouillon du rédacteur connecté pour cet article. */
export async function sauverBrouillon(entree: { articleId: string; titre: string; chapeau: string; contenu: string; versionBase: string | null }): Promise<ResultatBrouillon> {
  const admin = await exigerAdmin();
  const d = schema.safeParse(entree);
  if (!d.success) return { ok: false, message: "Brouillon refusé (contenu invalide ou trop volumineux)." };
  let contenu: TiptapDoc;
  try {
    contenu = JSON.parse(d.data.contenu) as TiptapDoc;
  } catch {
    return { ok: false, message: "Brouillon illisible." };
  }
  if (contenu?.type !== "doc") return { ok: false, message: "Brouillon illisible." };
  const article = await prisma.article.findUnique({ where: { id: d.data.articleId }, select: { statut: true } });
  if (!article || article.statut === "CORBEILLE") return { ok: false, message: "Article introuvable ou dans la corbeille." };

  const donnees = {
    titre: d.data.titre,
    chapeau: d.data.chapeau,
    contenu: contenu as unknown as Prisma.InputJsonValue,
    versionBase: d.data.versionBase,
  };
  const b = await prisma.brouillonArticle.upsert({
    where: { articleId_adminId: { articleId: d.data.articleId, adminId: admin.id } },
    create: { ...donnees, articleId: d.data.articleId, adminId: admin.id },
    update: donnees,
    select: { majLe: true },
  });
  return { ok: true, majLe: b.majLe.toISOString(), edition: await lireEtat(d.data.articleId, admin.id, d.data.versionBase) };
}

/** Qui d'autre modifie l'article, et une nouvelle version a-t-elle été enregistrée depuis l'ouverture ? */
export async function etatEdition(articleId: string, versionBase: string | null): Promise<EtatEdition> {
  const admin = await exigerAdmin();
  return lireEtat(articleId, admin.id, versionBase);
}

/** Supprime le brouillon du rédacteur connecté (« Ignorer » le brouillon retrouvé). */
export async function abandonnerBrouillon(articleId: string): Promise<{ ok: boolean }> {
  const admin = await exigerAdmin();
  await prisma.brouillonArticle.deleteMany({ where: { articleId, adminId: admin.id } });
  return { ok: true };
}

/** Dernière version enregistrée (pour la comparer à sa propre saisie en cas de conflit). */
export async function derniereVersion(articleId: string): Promise<{ id: string; titre: string; contenu: TiptapDoc; par: string; le: string } | null> {
  await exigerAdmin();
  const v = await prisma.articleVersion.findFirst({
    where: { articleId },
    orderBy: { creeLe: "desc" },
    select: { id: true, titre: true, contenu: true, creeLe: true, modifiePar: { select: { nom: true } } },
  });
  return v ? { id: v.id, titre: v.titre, contenu: v.contenu as unknown as TiptapDoc, par: v.modifiePar.nom, le: v.creeLe.toISOString() } : null;
}
