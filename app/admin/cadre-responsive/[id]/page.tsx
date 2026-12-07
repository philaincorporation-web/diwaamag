import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";
import { getRubriques } from "@/lib/data";
import type { TiptapDoc } from "@/lib/content";
import { avecDimensions } from "@/lib/dimensions-images";
import { FournisseurLangue } from "@/components/i18n/contexte";
import { EnTete } from "@/components/site/en-tete";
import { EnTeteArticle, UneArticle } from "@/components/site/article-entete";
import { TexteRiche } from "@/components/site/texte-riche";

// DIWAA RESPONSIVE GUARD : l'article (version enregistrée, brouillon compris) dans le gabarit de la page publique,
// sans la barre du back-office. Affiché dans les cadres d'écrans de la page « Contrôle multi-écrans » (iframes de
// même origine), qui y lancent le diagnostic. Les blocs portent leur repère (data-bloc). Page liée à la session.
export const instant = false;
export const metadata: Metadata = { title: "Aperçu multi-écrans", robots: { index: false, follow: false } };

export default function CadreResponsive({ params }: PageProps<"/admin/cadre-responsive/[id]">) {
  return (
    <Suspense fallback={null}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/admin/cadre-responsive/[id]">["params"] }) {
  await exigerAdmin();
  const { id } = await params;
  const [a, rubriques] = await Promise.all([
    prisma.article.findUnique({ where: { id }, include: { rubrique: true, auteur: { select: { id: true, nom: true } } } }),
    getRubriques("fr"),
  ]);
  if (!a) notFound();
  const contenu = await avecDimensions(a.contenu as unknown as TiptapDoc);
  const nav = rubriques.map((r) => ({ nom: r.nom, slug: r.slug, famille: r.famille }));
  return (
    <FournisseurLangue lang="fr">
      <div className="bg-fond">
        <EnTete rubriques={nav} />
        <main id="contenu">
          {/* Mêmes conteneurs que app/[lang]/article/[slug]/page.tsx. */}
          <article className="mx-auto max-w-[1170px] px-(--rf-marge-page) pt-8 pb-16" lang="fr">
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_390px]">
              <div className="min-w-0">
                <EnTeteArticle a={a} lang="fr" cliquable={false} />
                <UneArticle a={a} />
                <div className="mt-[15px] mb-[30px] h-14 border-y border-ligne lg:mt-[30px]" aria-hidden />
                <TexteRiche doc={contenu} reperes />
              </div>
              {/* Place de la colonne publicitaire (sans diffuser de publicité depuis le back-office). */}
              <aside aria-label="Colonne publicitaire" className="hidden lg:flex lg:flex-col lg:gap-8 lg:pl-[30px] lg:pr-[15px]">
                <div className="grid h-[250px] place-items-center bg-fond-2 text-xs text-texte-doux">Pavé publicitaire 300 × 250</div>
                <div className="grid h-[600px] place-items-center bg-fond-2 text-xs text-texte-doux">Grand format 300 × 600</div>
              </aside>
            </div>
          </article>
        </main>
      </div>
    </FournisseurLangue>
  );
}
