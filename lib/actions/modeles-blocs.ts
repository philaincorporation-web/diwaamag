"use server";

// Bibliothèque partagée de l'éditeur d'articles (modèle ModeleBloc) et préférences de chaque rédacteur
// (éléments favoris et récemment utilisés, champ Admin.preferencesEditeur).
// - Tout rédacteur voit et insère les modèles ; seul leur auteur (ou un super admin) les renomme, archive ou supprime.
// - Le contenu enregistré est nettoyé (identifiants de blocs retirés) : chaque insertion reçoit de nouveaux identifiants.

import { z } from "zod";
import { prisma } from "@/lib/db";
import { exigerAdmin, journaliser, type AdminCourant } from "@/lib/admin";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { TiptapNode } from "@/lib/content";

export type CategorieModele = "PRESET" | "SECTION" | "ARTICLE";
export type TypeArticle = "ACTUALITE" | "INTERVIEW" | "DOSSIER" | "VIDEO";

export type ModeleBlocLeger = {
  id: string;
  nom: string;
  description: string | null;
  categorie: CategorieModele;
  typeArticle: TypeArticle | null;
  /** Blocs à insérer (pour un modèle d'article : le contenu du document). */
  contenu: TiptapNode[];
  archive: boolean;
  auteur: string | null;
  /** Le rédacteur connecté peut le renommer, l'archiver ou le supprimer. */
  gerable: boolean;
};

export type Bibliotheque = { modeles: ModeleBlocLeger[]; favoris: string[]; recents: string[] };
export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; message: string };

/** Au-delà, un modèle n'est pas enregistré (un article très long avec ses images tient largement dedans). */
const TAILLE_MAX = 500_000;
const MAX_FAVORIS = 40;
const MAX_RECENTS = 8;

const cleElement = z.string().min(1).max(80).regex(/^[\w:-]+$/);

/**
 * Retire les identifiants de blocs (attribut « bid », propres à un article) et les attributs vides (null : la valeur
 * par défaut s'applique à l'insertion).
 */
function nettoyer(n: TiptapNode): TiptapNode {
  const attrs = Object.fromEntries(Object.entries(n.attrs ?? {}).filter(([k, v]) => k !== "bid" && v !== null && v !== undefined));
  return {
    ...n,
    ...(n.attrs ? { attrs } : {}),
    ...(n.content ? { content: n.content.map(nettoyer) } : {}),
  };
}

const NoeudSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z.object({
    type: z.string().min(1).max(40),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(NoeudSchema).optional(),
    text: z.string().optional(),
    marks: z.array(z.object({ type: z.string(), attrs: z.record(z.string(), z.unknown()).optional() })).optional(),
  }),
);

function versLeger(m: { id: string; nom: string; description: string | null; categorie: CategorieModele; typeArticle: TypeArticle | null; contenu: unknown; archive: boolean; auteurId: string | null; auteur: { nom: string } | null }, admin: AdminCourant): ModeleBlocLeger {
  const contenu = Array.isArray(m.contenu) ? (m.contenu as TiptapNode[]) : [];
  return {
    id: m.id,
    nom: m.nom,
    description: m.description,
    categorie: m.categorie,
    typeArticle: m.typeArticle,
    contenu,
    archive: m.archive,
    auteur: m.auteur?.nom ?? null,
    gerable: admin.role === "SUPER_ADMIN" || m.auteurId === admin.id,
  };
}

const selection = { id: true, nom: true, description: true, categorie: true, typeArticle: true, contenu: true, archive: true, auteurId: true, auteur: { select: { nom: true } } } as const;

function lirePreferences(v: unknown): { favoris: string[]; recents: string[] } {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const liste = (x: unknown) => (Array.isArray(x) ? x.filter((e): e is string => typeof e === "string") : []);
  return { favoris: liste(o.favoris), recents: liste(o.recents) };
}

/** Modèles enregistrés (archivés compris, pour pouvoir les restaurer) et préférences du rédacteur connecté. */
export async function chargerBibliotheque(): Promise<Bibliotheque> {
  const admin = await exigerAdmin();
  const [modeles, moi] = await Promise.all([
    prisma.modeleBloc.findMany({ select: selection, orderBy: [{ categorie: "asc" }, { nom: "asc" }], take: 300 }),
    prisma.admin.findUnique({ where: { id: admin.id }, select: { preferencesEditeur: true } }),
  ]);
  return { modeles: modeles.map((m) => versLeger(m, admin)), ...lirePreferences(moi?.preferencesEditeur) };
}

/** Modèles d'article enregistrés, proposés à la création d'un article. */
export async function modelesArticleEnregistres(): Promise<ModeleBlocLeger[]> {
  const admin = await exigerAdmin();
  const modeles = await prisma.modeleBloc.findMany({ where: { categorie: "ARTICLE", archive: false }, select: selection, orderBy: { nom: "asc" }, take: 100 });
  return modeles.map((m) => versLeger(m, admin));
}

const EnregistrementSchema = z.object({
  nom: z.string().trim().min(2, "Donnez un nom d'au moins 2 caractères.").max(80, "Nom : 80 caractères maximum."),
  description: z.string().trim().max(200, "Description : 200 caractères maximum."),
  categorie: z.enum(["PRESET", "SECTION", "ARTICLE"]),
  typeArticle: z.enum(["ACTUALITE", "INTERVIEW", "DOSSIER", "VIDEO"]).nullable(),
  /** Blocs en JSON (tableau de nœuds Tiptap). */
  contenu: z.string().min(2).max(TAILLE_MAX, "Ce contenu est trop volumineux pour être enregistré comme modèle."),
});

export async function enregistrerModele(donnees: z.input<typeof EnregistrementSchema>): Promise<Resultat<ModeleBlocLeger>> {
  const admin = await exigerAdmin();
  const d = EnregistrementSchema.safeParse(donnees);
  if (!d.success) return { ok: false, message: d.error.issues[0]?.message ?? "Données invalides." };
  let blocs: TiptapNode[];
  try {
    const parse = z.array(NoeudSchema).min(1).max(400).safeParse(JSON.parse(d.data.contenu));
    if (!parse.success) return { ok: false, message: "Le contenu à enregistrer est invalide." };
    blocs = parse.data.map(nettoyer);
  } catch {
    return { ok: false, message: "Le contenu à enregistrer est invalide." };
  }
  // Une section enregistrée est toujours une section ; un preset, un ou plusieurs blocs ordinaires.
  if (d.data.categorie === "SECTION" && blocs.some((b) => b.type !== "section")) return { ok: false, message: "Seule une section peut être enregistrée comme section." };
  if (d.data.categorie === "PRESET" && blocs.some((b) => b.type === "section")) return { ok: false, message: "Une section s'enregistre dans la catégorie « Section »." };
  const m = await prisma.modeleBloc.create({
    data: {
      nom: d.data.nom,
      description: d.data.description || null,
      categorie: d.data.categorie,
      typeArticle: d.data.categorie === "ARTICLE" ? (d.data.typeArticle ?? "ACTUALITE") : null,
      contenu: blocs as unknown as Prisma.InputJsonValue,
      auteurId: admin.id,
    },
    select: selection,
  });
  await journaliser(admin.id, "creer", "modele_bloc", m.id, { nom: m.nom, categorie: m.categorie });
  return { ok: true, valeur: versLeger(m, admin) };
}

async function modeleGerable(id: string) {
  const admin = await exigerAdmin();
  const m = await prisma.modeleBloc.findUnique({ where: { id }, select: { id: true, auteurId: true, nom: true } });
  if (!m) return { admin, erreur: "Ce modèle n'existe plus." };
  if (admin.role !== "SUPER_ADMIN" && m.auteurId !== admin.id) return { admin, erreur: "Seul l'auteur du modèle ou un super administrateur peut le modifier." };
  return { admin, modele: m };
}

const ModificationSchema = z.object({
  nom: z.string().trim().min(2, "Donnez un nom d'au moins 2 caractères.").max(80, "Nom : 80 caractères maximum.").optional(),
  description: z.string().trim().max(200, "Description : 200 caractères maximum.").optional(),
  archive: z.boolean().optional(),
});

/** Renomme, décrit ou archive (restaure) un modèle. */
export async function modifierModele(id: string, changements: z.input<typeof ModificationSchema>): Promise<Resultat<ModeleBlocLeger>> {
  const d = ModificationSchema.safeParse(changements);
  if (!d.success) return { ok: false, message: d.error.issues[0]?.message ?? "Données invalides." };
  const { admin, erreur } = await modeleGerable(id);
  if (erreur) return { ok: false, message: erreur };
  const { description, ...reste } = d.data;
  const m = await prisma.modeleBloc.update({
    where: { id },
    data: { ...reste, ...(description !== undefined ? { description: description || null } : {}) },
    select: selection,
  });
  return { ok: true, valeur: versLeger(m, admin) };
}

/** Copie d'un modèle (n'importe quel rédacteur peut dupliquer : la copie lui appartient). */
export async function dupliquerModele(id: string): Promise<Resultat<ModeleBlocLeger>> {
  const admin = await exigerAdmin();
  const m = await prisma.modeleBloc.findUnique({ where: { id } });
  if (!m) return { ok: false, message: "Ce modèle n'existe plus." };
  const copie = await prisma.modeleBloc.create({
    data: { nom: `${m.nom} (copie)`.slice(0, 80), description: m.description, categorie: m.categorie, typeArticle: m.typeArticle, contenu: m.contenu as Prisma.InputJsonValue, auteurId: admin.id },
    select: selection,
  });
  return { ok: true, valeur: versLeger(copie, admin) };
}

export async function supprimerModele(id: string): Promise<Resultat> {
  const { admin, modele, erreur } = await modeleGerable(id);
  if (erreur || !modele) return { ok: false, message: erreur ?? "Ce modèle n'existe plus." };
  await prisma.modeleBloc.delete({ where: { id } });
  await journaliser(admin.id, "supprimer", "modele_bloc", id, { nom: modele.nom });
  return { ok: true, valeur: undefined };
}

async function majPreferences(maj: (p: { favoris: string[]; recents: string[] }) => { favoris: string[]; recents: string[] }) {
  const admin = await exigerAdmin();
  const moi = await prisma.admin.findUnique({ where: { id: admin.id }, select: { preferencesEditeur: true } });
  const prefs = maj(lirePreferences(moi?.preferencesEditeur));
  await prisma.admin.update({ where: { id: admin.id }, data: { preferencesEditeur: prefs } });
  return prefs;
}

/** Ajoute ou retire un élément des favoris ; renvoie la nouvelle liste. */
export async function basculerFavori(cle: string): Promise<string[]> {
  if (!cleElement.safeParse(cle).success) return [];
  const prefs = await majPreferences((p) => ({
    ...p,
    favoris: p.favoris.includes(cle) ? p.favoris.filter((f) => f !== cle) : [...p.favoris, cle].slice(-MAX_FAVORIS),
  }));
  return prefs.favoris;
}

/** Note un élément inséré en tête des éléments récents. */
export async function noterRecent(cle: string): Promise<void> {
  if (!cleElement.safeParse(cle).success) return;
  await majPreferences((p) => ({ ...p, recents: [cle, ...p.recents.filter((r) => r !== cle)].slice(0, MAX_RECENTS) }));
}
