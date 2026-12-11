import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FileDown } from "lucide-react";
import { getNumero, getNumeros } from "@/lib/data";
import { dico, formatDate } from "@/lib/i18n";
import { alternates, langueParams, auMoinsUn } from "@/lib/seo";
import { CarteHorizontale } from "@/components/site/cartes";
import { SqueletteListe } from "@/components/site/liste";
import { Apparition } from "@/components/site/animations";
import { imageOptimisable } from "@/lib/images";
import { Feuilleter, type NumeroApercu } from "@/components/site/feuilleter";

export async function generateStaticParams() {
  const numeros = await getNumeros("fr");
  return auMoinsUn("slug", numeros.map((n) => n.slug));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/numeros/[slug]">): Promise<Metadata> {
  const p = await params;
  const lang = langueParams(p.lang);
  const n = await getNumero(p.slug, lang);
  if (!n) return { title: "404" };
  return { title: n.titre, description: n.edito ?? undefined, openGraph: { images: [{ url: n.couvertureUrl }] }, alternates: alternates(lang, `/numeros/${p.slug}`) };
}

export default function PageNumero({ params }: PageProps<"/[lang]/numeros/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12"><SqueletteListe /></div>}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/[lang]/numeros/[slug]">["params"] }) {
  const p = await params;
  const lang = langueParams(p.lang);
  const t = dico(lang);
  const n = await getNumero(p.slug, lang);
  if (!n) notFound();
  const apercu: NumeroApercu = {
    titre: n.titre,
    mois: formatDate(lang, n.mois, "mois"),
    couvertureUrl: n.couvertureUrl,
    edito: n.edito,
    pdfUrl: n.pdfUrl,
    articles: n.articles.map((a) => ({ slug: a.slug, titre: a.titre, chapeau: a.chapeau, imageUneUrl: a.imageUneUrl, imageUnePoint: a.imageUnePoint, rubrique: a.rubrique.nom })),
  };
  return (
    <>
      <header className="bg-noir text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:grid-cols-[300px_1fr]">
          {/* La couverture s'incline au survol ; un clic ouvre l'aperçu « Feuilleter ». */}
          <Feuilleter numero={apercu} className="group mx-auto block w-56 [perspective:900px] md:w-full">
            <span className="couverture-relief relative block aspect-[3/4] shadow-[0_30px_60px_-20px_rgba(205,164,14,0.45)]">
              <Image src={n.couvertureUrl} unoptimized={!imageOptimisable(n.couvertureUrl)} alt={`${t.couverture} : ${n.titre}`} fill preload sizes="300px" className="object-cover" />
              <span aria-hidden className="couverture-reflet" />
            </span>
            <span className="sr-only">{t.feuilleter}</span>
          </Feuilleter>
          <div>
            <p className="font-titre text-sm uppercase tracking-[0.3em] text-or">{formatDate(lang, n.mois, "mois")}</p>
            <h1 className="mt-2 font-titre text-4xl font-bold leading-tight sm:text-5xl tracking-tight">{n.titre}</h1>
            {n.edito && <p className="mt-5 max-w-2xl font-serif text-lg leading-relaxed text-white/80">{n.edito}</p>}
            <div className="mt-7 flex flex-wrap gap-3">
              <Feuilleter numero={apercu} className="inline-flex h-12 items-center gap-2 border border-white/30 px-6 font-titre font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:border-or hover:text-or" />
              {n.pdfUrl ? (
                <a href={n.pdfUrl} target="_blank" rel="noopener" className="inline-flex h-12 items-center gap-2 bg-or px-6 font-titre font-semibold uppercase tracking-[0.12em] text-noir hover:bg-white">
                  <FileDown className="size-5" aria-hidden /> {t.telechargerPdf}
                </a>
              ) : (
                <span className="inline-flex h-12 items-center border border-white/20 px-6 text-sm text-white/60">{t.pdfBientot}</span>
              )}
            </div>
          </div>
        </div>
        <div className="h-1 bg-or" />
      </header>
      <section className="mx-auto max-w-5xl px-4 py-12" aria-labelledby="sommaire">
        <h2 id="sommaire" className="titre-bloc mb-8 text-3xl">{t.sommaire}</h2>
        <ol className="divide-y divide-ligne">
          {n.articles.map((article, i) => (
            <Apparition as="li" key={article.id} delai={Math.min(i, 4) * 0.04} className="py-6 first:pt-0">
              <CarteHorizontale article={article} lang={lang} />
            </Apparition>
          ))}
        </ol>
      </section>
    </>
  );
}
