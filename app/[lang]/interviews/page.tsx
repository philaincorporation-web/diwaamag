import type { Metadata } from "next";
import { Suspense } from "react";
import { getArticlesType } from "@/lib/data";
import { dico } from "@/lib/i18n";
import { alternates, langueParams } from "@/lib/seo";
import { BandeauBlocs } from "@/components/site/barre-laterale";
import { ColonnePub } from "@/components/ads/colonne-pub";
import { EnTetePage, ListeArticles, Pagination, SqueletteListe } from "@/components/site/liste";
import { AdSlot } from "@/components/ads/ad-slot";

// « Interviews & Portraits » (menu « Plus ») : tous les articles publiés de type Interview, quelle que soit leur rubrique.

export async function generateMetadata({ params }: PageProps<"/[lang]/interviews">): Promise<Metadata> {
  const lang = langueParams((await params).lang);
  const t = dico(lang);
  return { title: t.interviewsPortraits, description: t.descriptionInterviews, alternates: alternates(lang, "/interviews") };
}

export default function PageInterviews({ params, searchParams }: PageProps<"/[lang]/interviews">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12"><SqueletteListe /></div>}>
      <Contenu params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ params, searchParams }: Pick<PageProps<"/[lang]/interviews">, "params" | "searchParams">) {
  const [p, sp] = await Promise.all([params, searchParams]);
  const lang = langueParams(p.lang);
  const t = dico(lang);
  const page = Math.max(1, Number(sp.page) || 1);
  const { articles, pages } = await getArticlesType("INTERVIEW", lang, page, 12);
  return (
    <>
      <EnTetePage surtitre={t.magazine} titre={t.interviewsPortraits} description={t.descriptionInterviews} />
      <div className="mx-auto mt-12 grid max-w-7xl gap-12 px-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section>
          <ListeArticles
            articles={articles}
            lang={lang}
            miseEnAvant={page === 1}
            encartsMobiles={{ 3: <AdSlot code="COL-01" lang={lang} decalage={0} />, 9: <AdSlot code="COL-01" lang={lang} decalage={1} /> }}
          />
          <Pagination page={page} pages={pages} base="/interviews" lang={lang} />
        </section>
        <ColonnePub lang={lang} />
      </div>
      <BandeauBlocs lang={lang} className="mt-16" />
    </>
  );
}
