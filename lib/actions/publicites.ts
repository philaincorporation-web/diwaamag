"use server";
// Gestion des campagnes publicitaires et des demandes d'annonceurs (back-office).

import { updateTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { TAGS } from "@/lib/data";
import { exigerAdmin, journaliser } from "@/lib/admin";
import type { Etat } from "@/lib/actions/gestion";
import { CIBLE_EPINGLEE, EMPLACEMENTS_PUB, MOTIF_CIBLE, PRIORITES_PUB, type CleEmplacement, type ClePrioritePub } from "@/lib/publicite-emplacements";

const EMPLACEMENTS = Object.keys(EMPLACEMENTS_PUB) as [CleEmplacement, ...CleEmplacement[]];
const PRIORITES = Object.keys(PRIORITES_PUB) as [ClePrioritePub, ...ClePrioritePub[]];
const LANGUES = ["TOUTES", "FR", "EN"] as const;
const adresseImage = (v: string) => /^(https:\/\/|\/)/.test(v);

/** Date du formulaire (AAAA-MM-JJ) : début à 00 h 00, fin à 23 h 59 (heure de Libreville, UTC+1). */
const date = (fin: boolean) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = new Date(`${v}T${fin ? "23:59:59" : "00:00:00"}+01:00`);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: "custom", message: "Date invalide." });
        return z.NEVER;
      }
      return d;
    });

const schema = z
  .object({
    id: z.string().optional().transform((v) => v || undefined),
    nom: z.string().trim().min(2, "Nom de campagne trop court.").max(120),
    annonceur: z.string().trim().min(2, "Indiquez l'annonceur.").max(120),
    emplacement: z.enum(EMPLACEMENTS, { message: "Choisissez un emplacement." }),
    imageUrl: z.string().trim().min(1, "Choisissez une image.").max(1000).refine((v) => /^(https:\/\/|\/)/.test(v), "Adresse d'image invalide."),
    imageAlt: z.string().trim().min(3, "Décrivez l'image (texte alternatif).").max(200),
    imageMobileUrl: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .transform((v) => v || null)
      .refine((v) => v === null || adresseImage(v), "Adresse de l'image mobile invalide."),
    imageAltEn: z.string().trim().max(200).optional().transform((v) => v || null),
    langue: z.enum(LANGUES).default("TOUTES"),
    cible: z.string().trim().max(120).optional().transform((v) => v || null),
    lien: z.string().trim().max(1000).refine((v) => /^https?:\/\//i.test(v), "Le lien doit commencer par https://"),
    debut: date(false),
    fin: date(true),
    priorite: z.enum(PRIORITES, { message: "Choisissez une priorité." }).default("STANDARD"),
    obligatoire: z.string().optional().transform((v) => v === "on"),
    actif: z.string().optional().transform((v) => v === "on"),
  })
  .refine((d) => !d.debut || !d.fin || d.fin > d.debut, { message: "La date de fin doit suivre la date de début.", path: ["fin"] })
  // « Obligatoire dans les articles » n'a de sens que pour les bannières de transition (ART-02).
  .transform((d) => (d.emplacement === "ARTICLE_MILIEU" ? d : { ...d, obligatoire: false }))
  // Ciblage : obligatoire pour un parrainage, une rubrique (ou rien) pour la bannière des rubriques, ignoré ailleurs.
  // (ART-02 garde « seulement là où la rédaction l'insère ».)
  .transform((d) =>
    EMPLACEMENTS_PUB[d.emplacement].ciblage === "aucun" ? { ...d, cible: d.emplacement === "ARTICLE_MILIEU" && d.cible === CIBLE_EPINGLEE ? d.cible : null } : d,
  )
  .refine((d) => EMPLACEMENTS_PUB[d.emplacement].ciblage !== "obligatoire" || d.cible, { message: "Choisissez le bloc parrainé.", path: ["cible"] })
  .refine((d) => !d.cible || d.cible === CIBLE_EPINGLEE || MOTIF_CIBLE.test(d.cible), { message: "Bloc ciblé invalide.", path: ["cible"] })
  .refine((d) => EMPLACEMENTS_PUB[d.emplacement].ciblage !== "rubrique" || !d.cible || d.cible.startsWith("rubrique:"), {
    message: "La bannière des rubriques ne peut cibler qu'une rubrique.",
    path: ["cible"],
  });

export async function enregistrerPublicite(_: Etat, formData: FormData): Promise<Etat> {
  const admin = await exigerAdmin();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Formulaire invalide." };
  const { id, ...data } = p.data;
  const pub = id ? await prisma.publicite.update({ where: { id }, data }) : await prisma.publicite.create({ data });
  await journaliser(admin.id, id ? "MODIFICATION" : "CREATION", "Publicite", pub.id, {
    nom: pub.nom,
    annonceur: pub.annonceur,
    emplacement: pub.emplacement,
    cible: pub.cible,
    priorite: pub.priorite,
    obligatoire: pub.obligatoire,
  });
  updateTag(TAGS.publicites);
  return { ok: true, message: id ? "Campagne mise à jour." : "Campagne créée." };
}

/** Campagne créée depuis l'éditeur d'article (bloc « Publicité ») : visuel envoyé depuis l'ordinateur. */
export type CampagneCreee = { id: string; nom: string; annonceur: string; enLigne: boolean; visuel: string; emplacement: string };

const schemaRapide = z.object({
  annonceur: z.string().trim().min(2, "Indiquez l'annonceur.").max(120),
  lien: z.string().trim().max(1000).refine((v) => /^https?:\/\//i.test(v), "Le lien doit commencer par https://"),
  imageUrl: z.string().trim().min(1).max(1000).refine(adresseImage, "Adresse du visuel invalide."),
  imageMobileUrl: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || adresseImage(v), "Adresse du visuel téléphone invalide."),
  imageAlt: z.string().trim().min(3, "Décrivez le visuel (texte alternatif).").max(200),
  partout: z.boolean().default(false),
});

/**
 * Crée une bannière de transition (ART-02) depuis l'éditeur. Par défaut elle n'est diffusée qu'aux endroits où la
 * rédaction l'insère ; `partout` la met aussi dans le tirage automatique des autres articles.
 */
export async function creerPubliciteDepuisEditeur(donnees: unknown): Promise<{ ok: true; campagne: CampagneCreee } | { ok: false; message: string }> {
  const admin = await exigerAdmin();
  const p = schemaRapide.safeParse(donnees);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Formulaire invalide." };
  const { partout, ...d } = p.data;
  const jour = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Libreville" });
  const pub = await prisma.publicite.create({
    data: { ...d, nom: `${d.annonceur} · article (${jour})`, emplacement: "ARTICLE_MILIEU", cible: partout ? null : CIBLE_EPINGLEE, actif: true },
  });
  await journaliser(admin.id, "CREATION", "Publicite", pub.id, { nom: pub.nom, annonceur: pub.annonceur, emplacement: pub.emplacement, depuis: "éditeur" });
  updateTag(TAGS.publicites);
  return {
    ok: true,
    campagne: { id: pub.id, nom: pub.nom, annonceur: pub.annonceur, enLigne: true, visuel: pub.imageUrl, emplacement: EMPLACEMENTS_PUB.ARTICLE_MILIEU.libelle },
  };
}

export async function basculerPublicite(id: string): Promise<Etat> {
  const admin = await exigerAdmin();
  const pub = await prisma.publicite.findUnique({ where: { id }, select: { actif: true, nom: true } });
  if (!pub) return { ok: false, message: "Campagne introuvable." };
  await prisma.publicite.update({ where: { id }, data: { actif: !pub.actif } });
  await journaliser(admin.id, pub.actif ? "SUSPENSION" : "ACTIVATION", "Publicite", id, { nom: pub.nom });
  updateTag(TAGS.publicites);
  return { ok: true, message: pub.actif ? "Campagne suspendue." : "Campagne activée." };
}

export async function reinitialiserStatsPublicite(id: string): Promise<Etat> {
  const admin = await exigerAdmin();
  await prisma.publicite.update({ where: { id }, data: { affichages: 0, clics: 0 } });
  await journaliser(admin.id, "REINITIALISATION", "Publicite", id);
  return { ok: true, message: "Compteurs remis à zéro." };
}

export async function supprimerPublicite(id: string): Promise<Etat> {
  const admin = await exigerAdmin();
  const pub = await prisma.publicite.delete({ where: { id } });
  await journaliser(admin.id, "SUPPRESSION", "Publicite", id, { nom: pub.nom, annonceur: pub.annonceur, affichages: pub.affichages, clics: pub.clics });
  updateTag(TAGS.publicites);
  return { ok: true, message: "Campagne supprimée." };
}

export async function marquerDemandeAnnonceur(id: string, traitee: boolean): Promise<Etat> {
  const admin = await exigerAdmin();
  await prisma.demandeAnnonceur.update({ where: { id }, data: { traitee } });
  await journaliser(admin.id, traitee ? "TRAITEMENT" : "REOUVERTURE", "DemandeAnnonceur", id);
  return { ok: true, message: traitee ? "Demande marquée comme traitée." : "Demande rouverte." };
}

export async function supprimerDemandeAnnonceur(id: string): Promise<Etat> {
  const admin = await exigerAdmin();
  await prisma.demandeAnnonceur.delete({ where: { id } });
  await journaliser(admin.id, "SUPPRESSION", "DemandeAnnonceur", id);
  return { ok: true, message: "Demande supprimée." };
}
