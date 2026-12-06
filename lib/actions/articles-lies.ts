"use server";

// Recherche d'articles publiés pour le bloc « Lire aussi » de l'éditeur.
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";

export type ArticleLie = { slug: string; titre: string; image: string | null; rubrique: string };

/** Articles publiés dont le titre contient `recherche` (les plus récents d'abord ; sans recherche : les derniers). */
export async function chercherArticlesPublies(recherche: string): Promise<ArticleLie[]> {
  await exigerAdmin();
  const q = recherche.trim().slice(0, 100);
  const articles = await prisma.article.findMany({
    where: { statut: "PUBLIE", ...(q && { titre: { contains: q, mode: "insensitive" as const } }) },
    orderBy: { datePublication: "desc" },
    take: 8,
    select: { slug: true, titre: true, imageUneUrl: true, rubrique: { select: { nom: true } } },
  });
  return articles.map((a) => ({ slug: a.slug, titre: a.titre, image: a.imageUneUrl, rubrique: a.rubrique.nom }));
}
