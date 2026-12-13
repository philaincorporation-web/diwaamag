import type { Metadata } from "next";
import Link from "next/link";
import { Rss } from "lucide-react";
import { getIndexPublic } from "@/lib/data";
import { siteUrl } from "@/lib/format";
import { dico, formatDate, lien } from "@/lib/i18n";
import { alternates, langueParams } from "@/lib/seo";
import { EnTetePage } from "@/components/site/liste";
import { AdresseFlux } from "@/components/site/flux-rss";

// Page lisible du flux RSS : le lien « Flux RSS » du pied de page y mène, au lieu d'ouvrir le XML brut.
// Le fichier /rss.xml reste public (extraits seulement) pour les lecteurs de flux, Google News et les agrégateurs.

export async function generateMetadata({ params }: PageProps<"/[lang]/flux-rss">): Promise<Metadata> {
  const lang = langueParams((await params).lang);
  const t = dico(lang);
  return { title: t.fluxRss, description: t.fluxRssDescription, alternates: alternates(lang, "/flux-rss") };
}

const LECTEURS = [
  { nom: "Feedly", lien: (u: string) => `https://feedly.com/i/subscription/feed/${encodeURIComponent(u)}` },
  { nom: "Inoreader", lien: (u: string) => `https://www.inoreader.com/?add_feed=${encodeURIComponent(u)}` },
];

export default async function PageFluxRss({ params }: PageProps<"/[lang]/flux-rss">) {
  const lang = langueParams((await params).lang);
  const t = dico(lang);
  const url = siteUrl("/rss.xml");
  const { articles } = await getIndexPublic();
  const derniers = articles.slice(0, 8);

  return (
    <>
      <EnTetePage surtitre={t.fluxRss} titre={t.fluxRssTitre} description={t.fluxRssDescription} />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <h2 className="titre-bloc text-2xl font-semibold">
            <span className="relative pl-4 before:absolute before:inset-y-0.5 before:left-0 before:w-1.5 before:bg-or">{t.fluxRssQuoi}</span>
          </h2>
          <p className="mt-4 max-w-2xl font-serif text-lg leading-relaxed text-texte-doux">{t.fluxRssExplication}</p>

          <div className="mt-10 border border-ligne bg-fond-2 p-5 sm:p-7">
            <p className="flex items-center gap-2 font-titre text-xs font-semibold uppercase tracking-[0.2em] text-or-fonce">
              <Rss className="size-4" aria-hidden /> {t.fluxRssAdresse}
            </p>
            <div className="mt-3">
              <AdresseFlux url={url} />
            </div>

            <p className="mt-8 font-titre text-xs font-semibold uppercase tracking-[0.2em] text-texte-doux">{t.fluxRssSAbonner}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              {LECTEURS.map((l) => (
                <a
                  key={l.nom}
                  href={l.lien(url)}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex h-11 items-center gap-2 border border-encre px-5 text-sm font-semibold text-encre transition-colors duration-200 hover:border-or hover:bg-or hover:text-noir"
                >
                  {l.nom} <span aria-hidden>↗</span>
                </a>
              ))}
            </div>
            <p className="mt-6 text-sm leading-relaxed text-texte-doux">{t.fluxRssAutre}</p>
            {lang !== "fr" && <p className="mt-2 text-sm leading-relaxed text-texte-doux">{t.fluxRssLangue}</p>}
          </div>
        </div>

        <aside aria-labelledby="flux-derniers">
          <h2 id="flux-derniers" className="font-titre text-sm font-semibold uppercase tracking-[0.2em] text-encre">{t.fluxRssDerniers}</h2>
          <ol className="mt-4 divide-y divide-ligne border-y border-ligne">
            {derniers.map((a) => (
              <li key={a.slug} className="py-3.5">
                <p className="font-titre text-[10px] font-semibold uppercase tracking-[0.16em] text-or-fonce">{a.rubrique.nom}</p>
                <Link href={lien("fr", `/article/${a.slug}`)} lang="fr" className="mt-1 block text-[15px] font-semibold leading-snug text-encre hover:text-or-fonce">
                  {a.titre}
                </Link>
                <p className="mt-1 text-xs text-texte-doux">{formatDate(lang, a.datePublication)}</p>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
