// Lectures communes aux pages du back-office (non mises en cache : données toujours fraîches).
import "server-only";
import { prisma } from "@/lib/db";
import type { MediaLeger } from "@/components/admin/mediatheque";
import type { CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { EMPLACEMENTS_PUB } from "@/lib/publicite-emplacements";

/**
 * Campagnes proposées dans les blocs « Publicité » de l'éditeur : toutes celles du back-office qui ne sont
 * pas terminées (hors parrainages, qui ne sont qu'un logo « présenté par »). Celles de l'emplacement
 * ART-02 d'abord, puis les autres, chacune par priorité.
 */
export async function campagnesTransition(): Promise<CampagneTransition[]> {
  const maintenant = new Date();
  const liste = await prisma.publicite.findMany({
    where: { emplacement: { not: "PARRAINAGE" }, OR: [{ fin: null }, { fin: { gt: maintenant } }] },
    orderBy: [{ actif: "desc" }, { obligatoire: "desc" }, { priorite: "asc" }, { annonceur: "asc" }],
    select: { id: true, nom: true, annonceur: true, actif: true, debut: true, imageUrl: true, emplacement: true },
  });
  const rang = (e: string) => (e === "ARTICLE_MILIEU" ? 0 : 1);
  return liste
    .sort((x, y) => rang(x.emplacement) - rang(y.emplacement))
    .map((p) => ({
      id: p.id,
      nom: p.nom,
      annonceur: p.annonceur,
      enLigne: p.actif && (!p.debut || p.debut <= maintenant),
      visuel: p.imageUrl,
      emplacement: EMPLACEMENTS_PUB[p.emplacement]?.libelle ?? p.emplacement,
    }));
}

export async function donneesEditeur() {
  const [rubriques, medias, motsCles, campagnes] = await Promise.all([
    prisma.rubrique.findMany({ orderBy: [{ ordre: "asc" }, { nom: "asc" }], select: { id: true, nom: true, famille: true, parentId: true } }),
    prisma.media.findMany({
      orderBy: { creeLe: "desc" },
      take: 120,
      select: { id: true, url: true, type: true, texteAlternatif: true, legende: true, pointFocal: true },
    }),
    prisma.motCle.findMany({ orderBy: { nom: "asc" }, select: { nom: true } }),
    campagnesTransition(),
  ]);
  return { rubriques, medias: medias as MediaLeger[], motsClesExistants: motsCles.map((m) => m.nom), campagnes };
}
