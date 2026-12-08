"use server";
// DIWAA RESPONSIVE GUARD : bilan du contrôle multi-écrans et exceptions « volontaires » partagées par l'équipe.
// Le diagnostic tourne dans le navigateur (lib/responsive-guard/audit.ts) ; le serveur valide ce qu'il reçoit,
// retire les exceptions et enregistre le bilan affiché avant publication. Rien n'est jamais bloqué.

import { updateTag } from "next/cache";
import { z } from "zod";
import { OPTIONS_TRANSACTION, prisma } from "@/lib/db";
import { TAGS } from "@/lib/data";
import { TAILLES_TITRE, type TailleTitre } from "@/lib/blocs";
import {
  appliquerChangements,
  ATTRIBUTS_CORRIGEABLES,
  blocParRepere,
  VALEURS_CORRIGEABLES,
  type Changement,
  type NoeudContenu,
} from "@/lib/responsive-guard/corrections";
import { exigerAdmin, journaliser } from "@/lib/admin";
import type { Prisma } from "@/lib/generated/prisma/client";
import { bilanControle, estCodeRegle, GRAVITES, repereValide, REGLES, type Bilan, type CodeRegle } from "@/lib/responsive-guard/regles";

type Resultat<T> = ({ ok: true } & T) | { ok: false; message: string };

export type ExceptionVue = { id: string; code: string; bloc: string; raison: string | null; auteur: string; creeLe: string };

const Code = z.string().refine(estCodeRegle) as unknown as z.ZodType<CodeRegle>;
const Repere = z.string().max(9).refine(repereValide);

const ResultatsSchema = z
  .array(
    z.object({
      largeur: z.number().int().min(200).max(4000),
      hauteur: z.number().int().min(200).max(4000),
      profil: z.string().max(60),
      problemes: z
        .array(
          z.object({
            code: Code,
            gravite: z.enum(GRAVITES as [string, ...string[]]),
            message: z.string().max(300),
            bloc: Repere.nullable(),
            element: z.string().max(80),
          }),
        )
        .max(200),
    }),
  )
  .min(1)
  .max(12);

async function exceptionsDe(articleId: string): Promise<ExceptionVue[]> {
  const liste = await prisma.exceptionResponsive.findMany({
    where: { articleId },
    orderBy: { creeLe: "desc" },
    include: { auteur: { select: { nom: true } } },
  });
  return liste.map((e) => ({ id: e.id, code: e.code, bloc: e.bloc, raison: e.raison, auteur: e.auteur.nom, creeLe: e.creeLe.toISOString() }));
}

/** Enregistre le bilan d'un contrôle (exceptions retirées) ; il remplace le précédent. */
export async function enregistrerControle(articleId: string, resultats: unknown): Promise<Resultat<{ bilan: Bilan; verifieLe: string }>> {
  const admin = await exigerAdmin();
  const lu = ResultatsSchema.safeParse(resultats);
  if (!lu.success) return { ok: false, message: "Résultats du contrôle invalides." };
  const article = await prisma.article.findUnique({ where: { id: String(articleId) }, select: { id: true, modifieLe: true } });
  if (!article) return { ok: false, message: "Article introuvable." };
  const exceptions = await prisma.exceptionResponsive.findMany({ where: { articleId: article.id }, select: { code: true, bloc: true } });
  // Le schéma vérifie les gravités ; la règle fait foi pour celle de chaque code.
  const resultatsSurs = lu.data.map((r) => ({ ...r, problemes: r.problemes.map((p) => ({ ...p, gravite: REGLES[p.code].gravite })) }));
  const bilan = bilanControle(resultatsSurs, exceptions);
  const donnees = { bilan: bilan as unknown as Prisma.InputJsonValue, versionDu: article.modifieLe, auteurId: admin.id, verifieLe: new Date() };
  const c = await prisma.controleResponsive.upsert({ where: { articleId: article.id }, create: { articleId: article.id, ...donnees }, update: donnees });
  return { ok: true, bilan, verifieLe: c.verifieLe.toISOString() };
}

/** Marque une alerte comme volontaire, pour toute l'équipe. */
export async function marquerVolontaire(articleId: string, code: string, bloc: string | null, raison: string): Promise<Resultat<{ exceptions: ExceptionVue[] }>> {
  const admin = await exigerAdmin();
  const lu = z.object({ articleId: z.string().max(40), code: Code, bloc: Repere, raison: z.string().trim().max(300) }).safeParse({ articleId, code, bloc: bloc ?? "", raison });
  if (!lu.success) return { ok: false, message: "Alerte invalide." };
  const { data } = lu;
  const article = await prisma.article.findUnique({ where: { id: data.articleId }, select: { id: true, titre: true } });
  if (!article) return { ok: false, message: "Article introuvable." };
  await prisma.exceptionResponsive.upsert({
    where: { articleId_code_bloc: { articleId: article.id, code: data.code, bloc: data.bloc } },
    create: { articleId: article.id, code: data.code, bloc: data.bloc, raison: data.raison || null, auteurId: admin.id },
    update: { raison: data.raison || null, auteurId: admin.id },
  });
  await journaliser(admin.id, "Exception responsive ajoutée", "Article", article.id, { titre: article.titre, code: data.code, bloc: data.bloc });
  return { ok: true, exceptions: await exceptionsDe(article.id) };
}

export async function annulerException(id: string): Promise<Resultat<{ exceptions: ExceptionVue[] }>> {
  const admin = await exigerAdmin();
  const e = await prisma.exceptionResponsive.findUnique({ where: { id: String(id) }, include: { article: { select: { titre: true } } } });
  if (!e) return { ok: false, message: "Exception introuvable." };
  await prisma.exceptionResponsive.delete({ where: { id: e.id } });
  await journaliser(admin.id, "Exception responsive annulée", "Article", e.articleId, { titre: e.article.titre, code: e.code, bloc: e.bloc });
  return { ok: true, exceptions: await exceptionsDe(e.articleId) };
}

/* ───────────── Corrections proposées ───────────── */

const ChangementSchema = z.discriminatedUnion("cible", [
  z.object({
    cible: z.literal("bloc"),
    bloc: z.string().min(1).max(9).refine(repereValide),
    attrs: z.record(z.string(), z.string().trim().max(250).nullable()),
  }),
  z.object({ cible: z.literal("tailleTitre"), valeur: z.enum(TAILLES_TITRE.map((t) => t.valeur) as [TailleTitre, ...TailleTitre[]]) }),
]);

/** Une valeur proposée est-elle admise pour cet attribut ? (liste fermée ; null = réglage par défaut) */
function valeurAdmise(attribut: string, v: string | null) {
  if (!(ATTRIBUTS_CORRIGEABLES as readonly string[]).includes(attribut)) return false;
  if (attribut === "alt") return typeof v === "string" && v.length >= 3;
  return v === null || (VALEURS_CORRIGEABLES as Record<string, readonly string[]>)[attribut].includes(v);
}

/**
 * Applique les corrections validées par le rédacteur sur la version enregistrée de l'article : réglages de blocs
 * (aussi dans la traduction, quand sa structure est la même) et taille du titre. Une version est créée, comme
 * pour tout enregistrement : la correction peut être annulée depuis l'historique.
 */
export async function appliquerCorrections(articleId: string, changements: unknown): Promise<Resultat<{ modifies: number }>> {
  const admin = await exigerAdmin();
  const lu = z.array(ChangementSchema).min(1).max(200).safeParse(changements);
  if (!lu.success) return { ok: false, message: "Corrections invalides." };
  const blocs = lu.data.filter((c): c is Extract<Changement, { cible: "bloc" }> => c.cible === "bloc");
  if (blocs.some((c) => Object.entries(c.attrs).some(([k, v]) => !valeurAdmise(k, v)))) return { ok: false, message: "Correction non autorisée." };
  const titre = lu.data.find((c): c is Extract<Changement, { cible: "tailleTitre" }> => c.cible === "tailleTitre");

  const article = await prisma.article.findUnique({
    where: { id: String(articleId) },
    select: { id: true, slug: true, titre: true, statut: true, contenu: true, traductions: { select: { id: true, contenu: true } } },
  });
  if (!article) return { ok: false, message: "Article introuvable." };

  const doc = article.contenu as unknown as NoeudContenu;
  const types = new Map(blocs.map((c) => [c.bloc, blocParRepere(doc, c.bloc)?.type]));
  const { doc: corrige, modifies } = appliquerChangements(doc, blocs);
  // Traduction : mêmes réglages de mise en page, sauf le texte alternatif (propre à chaque langue).
  const sansTexte = blocs.map((c) => ({ ...c, attrs: Object.fromEntries(Object.entries(c.attrs).filter(([k]) => k !== "alt")) }));

  await prisma.$transaction(async (tx) => {
    const a = await tx.article.update({
      where: { id: article.id },
      data: { contenu: corrige as unknown as Prisma.InputJsonValue, ...(titre && { tailleTitre: titre.valeur }) },
    });
    for (const t of article.traductions) {
      const r = appliquerChangements(t.contenu as unknown as NoeudContenu, sansTexte, types);
      if (r.modifies) await tx.articleTraduction.update({ where: { id: t.id }, data: { contenu: r.doc as unknown as Prisma.InputJsonValue } });
    }
    await tx.articleVersion.create({ data: { articleId: a.id, titre: a.titre, contenu: a.contenu as Prisma.InputJsonValue, modifieParId: admin.id } });
  }, OPTIONS_TRANSACTION);

  await journaliser(admin.id, "Corrections responsive appliquées", "Article", article.id, { titre: article.titre, blocs: modifies, titreArticle: Boolean(titre) });
  if (article.statut === "PUBLIE") {
    updateTag(TAGS.articles);
    updateTag(TAGS.article(article.slug));
  }
  return { ok: true, modifies: modifies + (titre ? 1 : 0) };
}
