// Remplacement d'un média de la bibliothèque : le nouveau fichier prend la place de l'ancien partout où
// son adresse est utilisée (image de Une, contenu des articles et traductions, brouillons, couvertures
// et PDF des numéros, visuels publicitaires, logos de sponsor, modèles de blocs).
import "server-only";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { TAGS } from "@/lib/data";

/** Remplace l'adresse `ancienne` par `nouvelle` dans toutes les références connues. Renvoie le nombre de lignes modifiées. */
export async function propagerAdresse(ancienne: string, nouvelle: string): Promise<number> {
  if (!ancienne || ancienne === nouvelle) return 0;
  const motif = `%${ancienne.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const slugs = await prisma.article.findMany({
    where: { OR: [{ imageUneUrl: ancienne }] },
    select: { slug: true },
  });
  const slugsContenu = await prisma.$queryRaw<{ slug: string }[]>`
    SELECT "slug" FROM "Article" WHERE "contenu"::text LIKE ${motif}
    UNION SELECT a."slug" FROM "ArticleTraduction" t JOIN "Article" a ON a."id" = t."articleId" WHERE t."contenu"::text LIKE ${motif}`;

  const n = await prisma.$transaction([
    prisma.article.updateMany({ where: { imageUneUrl: ancienne }, data: { imageUneUrl: nouvelle } }),
    prisma.$executeRaw`UPDATE "Article" SET "contenu" = replace("contenu"::text, ${ancienne}, ${nouvelle})::jsonb WHERE "contenu"::text LIKE ${motif}`,
    prisma.$executeRaw`UPDATE "ArticleTraduction" SET "contenu" = replace("contenu"::text, ${ancienne}, ${nouvelle})::jsonb WHERE "contenu"::text LIKE ${motif}`,
    prisma.$executeRaw`UPDATE "BrouillonArticle" SET "contenu" = replace("contenu"::text, ${ancienne}, ${nouvelle})::jsonb WHERE "contenu"::text LIKE ${motif}`,
    prisma.$executeRaw`UPDATE "ModeleBloc" SET "contenu" = replace("contenu"::text, ${ancienne}, ${nouvelle})::jsonb WHERE "contenu"::text LIKE ${motif}`,
    prisma.numero.updateMany({ where: { couvertureUrl: ancienne }, data: { couvertureUrl: nouvelle } }),
    prisma.numero.updateMany({ where: { pdfUrl: ancienne }, data: { pdfUrl: nouvelle } }),
    prisma.publicite.updateMany({ where: { imageUrl: ancienne }, data: { imageUrl: nouvelle } }),
    prisma.publicite.updateMany({ where: { imageMobileUrl: ancienne }, data: { imageMobileUrl: nouvelle } }),
    prisma.rubrique.updateMany({ where: { sponsorLogoUrl: ancienne }, data: { sponsorLogoUrl: nouvelle } }),
  ]);

  // Les pages publiques sont en cache : on les invalide pour qu'elles montrent le nouveau fichier.
  for (const tag of [TAGS.articles, TAGS.numeros, TAGS.publicites, TAGS.rubriques]) revalidateTag(tag, { expire: 0 });
  for (const { slug } of [...slugs, ...slugsContenu]) revalidateTag(TAGS.article(slug), { expire: 0 });

  return n.reduce<number>((s, r) => s + (typeof r === "number" ? r : r.count), 0);
}
