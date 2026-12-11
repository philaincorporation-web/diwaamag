import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getArticlesRubrique, getRubrique, getRubriques } from "@/lib/data";
import { dico, lien } from "@/lib/i18n";
import { alternates, langueParams, auMoinsUn } from "@/lib/seo";
import { BandeauBlocs } from "@/components/site/barre-laterale";
import { ColonnePub } from "@/components/ads/colonne-pub";
import { EnTetePage, ListeArticles, Pagination, SqueletteListe } from "@/components/site/liste";
import { AdSlot, SponsorSlot } from "@/components/ads/ad-slot";
import { cibleRubrique } from "@/lib/publicite-emplacements";

type Params = PageProps<"/[lang]/rubrique/[slug]">["params"];

export async function generateStaticParams() {
  const rubriques = await getRubriques("fr");
  return auMoinsUn("slug", rubriques.map((r) => r.slug));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/rubrique/[slug]">): Promise<Metadata> {
  const p = await params;
  const lang = langueParams(p.lang);
  const r = await getRubrique(p.slug, lang);
  if (!r) return { title: "404" };
  return {
    title: r.parent ? `${r.nom} | ${r.parent.nom}` : r.nom,
    description: r.description ?? undefined,
    alternates: alternates(lang, `/rubrique/${r.slug}`),
    // Sous-rubrique encore vide : pas d’indexation tant qu’aucun article n’y est publié (elle n’est pas non plus dans le plan du site).
    ...(r.parent && r.nbArticles === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function PageRubrique({ params, searchParams }: PageProps<"/[lang]/rubrique/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12"><SqueletteListe /></div>}>
      <Contenu params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [p, sp] = await Promise.all([params, searchParams]);
  const lang = langueParams(p.lang);
  const t = dico(lang);
  const r = await getRubrique(p.slug, lang);
  if (!r) notFound();
  const page = Math.max(1, Number(sp.page) || 1);
  const { articles, pages } = await getArticlesRubrique(p.slug, lang, page, 12);
  const cible = cibleRubrique(r.slug);
  return (
    <>
      <EnTetePage
        surtitre={
          r.parent ? (
            <Link href={lien(lang, `/rubrique/${r.parent.slug}`)} className="hover:text-white">{r.parent.nom}</Link>
          ) : r.famille === "GEOGRAPHIQUE" ? t.region : t.thematique
        }
        titre={r.nom}
        description={r.description}
        complement={
          r.enfants.length > 0 && (
            <nav aria-label={t.sousRubriques} className="mt-6">
              <ul className="flex flex-wrap gap-2">
                {r.enfants.map((e) => (
                  <li key={e.slug}>
                    <Link
                      href={lien(lang, `/rubrique/${e.slug}`)}
                      className="inline-flex min-h-9 items-center gap-2 bg-white/10 px-3 text-sm font-medium transition-colors duration-200 hover:bg-or hover:text-noir"
                    >
                      {e.nom}
                      {e.nbArticles > 0 && <span className="text-xs tabular-nums opacity-70">{e.nbArticles}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )
        }
      />
      {/* RUB-01 — campagne de parrainage du back-office, sinon sponsor saisi sur la fiche de la rubrique */}
      <SponsorSlot code="RUB-01" cible={cible} fixe={r.sponsor} wording="rubrique" bandeau lang={lang} />
      <div className="mx-auto mt-12 grid max-w-7xl gap-12 px-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section>
          <ListeArticles
            articles={articles}
            lang={lang}
            miseEnAvant={page === 1}
            // RUB-02 — bannière après le 6e article (exclusivité du sponsor de la rubrique)
            encart={<AdSlot code="RUB-02" lang={lang} cible={cible} />}
            // COL-01 — sur mobile et tablette, les pavés de la colonne publicitaire après le 3e et le 9e article
            encartsMobiles={{ 3: <AdSlot code="COL-01" lang={lang} decalage={0} />, 9: <AdSlot code="COL-01" lang={lang} decalage={1} /> }}
          />
          <Pagination page={page} pages={pages} base={`/rubrique/${p.slug}`} lang={lang} />
        </section>
        {/* Colonne publicitaire : pavés par priorité, puis le half-page qui suit la lecture */}
        <ColonnePub lang={lang} />
      </div>
      <BandeauBlocs lang={lang} className="mt-16" />
    </>
  );
}
