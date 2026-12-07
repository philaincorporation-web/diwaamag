import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import type { TiptapDoc } from "@/lib/content";
import { TexteRiche } from "@/components/site/texte-riche";
import { EnTeteArticle, UneArticle } from "@/components/site/article-entete";
import { avecDimensions } from "@/lib/dimensions-images";
import { BadgeStatut } from "@/components/admin/presentation";
import { exigerAdmin } from "@/lib/admin";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;

export const metadata: Metadata = { title: "Aperçu" };

/** Aperçu d'un article (y compris brouillon) tel qu'il apparaîtra sur le site — étape de relecture. */
export default async function Apercu({ params }: PageProps<"/admin/articles/[id]/apercu">) {
  await exigerAdmin(); // vérification d'accès (rend aussi la page dynamique)
  const { id } = await params;
  const a = await prisma.article.findUnique({ where: { id }, include: { rubrique: true, auteur: { select: { id: true, nom: true } } } });
  if (!a) notFound();
  return (
    <div className="bg-fond">
      <div className="flex items-center justify-between gap-4 border-b border-ligne bg-or/20 px-4 py-2 text-sm">
        <span className="flex items-center gap-2 font-semibold">Aperçu de relecture <BadgeStatut statut={a.statut} /></span>
        <Link href={`/admin/articles/${a.id}`} className="font-semibold underline">Revenir à l&apos;édition</Link>
      </div>
      {/* Même en-tête et même colonne de texte que la page publique (sans publicité ni commentaires). */}
      <article className="mx-auto max-w-[1170px] px-(--rf-marge-page) pb-16 pt-8" lang="fr">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_390px]">
          <div className="min-w-0">
            <EnTeteArticle a={a} lang="fr" cliquable={false} />
            <UneArticle a={a} />
            <div className="mt-[15px] mb-[30px] h-14 border-y border-ligne lg:mt-[30px]" aria-hidden />
            <TexteRiche doc={await avecDimensions(a.contenu as unknown as TiptapDoc)} />
          </div>
        </div>
      </article>
    </div>
  );
}
