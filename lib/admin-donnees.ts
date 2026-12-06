// Lectures communes aux pages du back-office (non mises en cache : données toujours fraîches).
import "server-only";
import { prisma } from "@/lib/db";
import type { MediaLeger } from "@/components/admin/mediatheque";
import type { CampagneTransition } from "@/components/admin/encart-pub-editeur";

/** Campagnes de transition (ART-02) proposées dans les blocs « Publicité » de l'éditeur, par priorité. */
export async function campagnesTransition(): Promise<CampagneTransition[]> {
  const maintenant = new Date();
  const liste = await prisma.publicite.findMany({
    where: { emplacement: "ARTICLE_MILIEU", OR: [{ fin: null }, { fin: { gt: maintenant } }] },
    orderBy: [{ actif: "desc" }, { obligatoire: "desc" }, { priorite: "asc" }, { annonceur: "asc" }],
    select: { id: true, nom: true, annonceur: true, actif: true, debut: true, imageUrl: true },
  });
  return liste.map((p) => ({ id: p.id, nom: p.nom, annonceur: p.annonceur, enLigne: p.actif && (!p.debut || p.debut <= maintenant), visuel: p.imageUrl }));
}

export async function donneesEditeur() {
  const [rubriques, medias, motsCles, campagnes] = await Promise.all([
    prisma.rubrique.findMany({ orderBy: [{ famille: "asc" }, { ordre: "asc" }], select: { id: true, nom: true, famille: true } }),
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
