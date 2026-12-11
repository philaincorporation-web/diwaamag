import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Languages, MessageSquare } from "lucide-react";
import { getArticle, getArticlesLies, getCommentaires, getIndexPublic } from "@/lib/data";
import { siteUrl } from "@/lib/format";
import { dico, formatDate, lien, type Langue } from "@/lib/i18n";
import { alternates, langueParams, auMoinsUn } from "@/lib/seo";
import { CarteVerticale, TitreBloc } from "@/components/site/cartes";
import { TexteRiche } from "@/components/site/texte-riche";
import { AdSlot } from "@/components/ads/ad-slot";
import { ColonnePub } from "@/components/ads/colonne-pub";
import { LectureAudio } from "@/components/site/lecture-audio";
import { texteBrut } from "@/lib/content";
import { BoutonRepondre, BoutonSignaler, BoutonsPartage, CompteurVues, FormulaireCommentaire, ProgressionLecture } from "@/components/site/interactifs";
import { BlocNewsletter, BlocPlusLus } from "@/components/site/barre-laterale";
import { Apparition } from "@/components/site/animations";
import { EnTeteArticle, UneArticle } from "@/components/site/article-entete";
import { ZoneCitation } from "@/components/site/citation";
import { BoutonSignet } from "@/components/site/ma-liste";

export async function generateStaticParams() {
  const { articles } = await getIndexPublic();
  return auMoinsUn("slug", articles.map((a) => a.slug));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/article/[slug]">): Promise<Metadata> {
  const p = await params;
  const lang = langueParams(p.lang);
  const a = await getArticle(p.slug, lang);
  if (!a) return { title: dico(lang).articleIntrouvable };
  const titre = a.metaTitre || a.titre;
  const description = a.metaDescription || a.chapeau;
  return {
    title: titre,
    description,
    alternates: alternates(lang, `/article/${a.slug}`),
    authors: [{ name: a.auteur.nom, url: lien(lang, `/auteur/${a.auteur.id}`) }],
    keywords: a.motsCles.map((m) => m.motCle.nom),
    openGraph: {
      type: "article",
      title: titre,
      description,
      url: lien(lang, `/article/${a.slug}`),
      publishedTime: a.datePublication?.toISOString(),
      modifiedTime: (a.dateMiseAJour ?? a.datePublication)?.toISOString(),
      section: a.rubrique.nom,
      tags: a.motsCles.map((m) => m.motCle.nom),
      images: a.imageUneUrl ? [{ url: a.imageUneUrl, alt: a.imageUneAlt ?? a.titre }] : undefined,
    },
    twitter: { card: "summary_large_image", title: titre, description, images: a.imageUneUrl ? [a.imageUneUrl] : undefined },
  };
}

export default function PageArticle({ params }: PageProps<"/[lang]/article/[slug]">) {
  return (
    <Suspense fallback={<Squelette />}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: PageProps<"/[lang]/article/[slug]">["params"] }) {
  const p = await params;
  const lang = langueParams(p.lang);
  const t = dico(lang);
  const a = await getArticle(p.slug, lang);
  if (!a) notFound();

  const url = siteUrl(lien(lang, `/article/${a.slug}`));
  const urlFrancaise = siteUrl(lien("fr", `/article/${a.slug}`));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.titre,
    description: a.chapeau,
    image: a.imageUneUrl ? [a.imageUneUrl.startsWith("/") ? siteUrl(a.imageUneUrl) : a.imageUneUrl] : undefined,
    datePublished: a.datePublication?.toISOString(),
    dateModified: (a.dateMiseAJour ?? a.datePublication)?.toISOString(),
    articleSection: a.rubrique.nom,
    keywords: a.motsCles.map((m) => m.motCle.nom).join(", "),
    wordCount: texteBrut(a.contenu).split(/\s+/).length,
    inLanguage: a.traduit ? lang : "fr",
    mainEntityOfPage: url,
    author: { "@type": "Person", name: a.auteur.nom, url: siteUrl(lien(lang, `/auteur/${a.auteur.id}`)) },
    publisher: { "@type": "NewsMediaOrganization", name: "DIWA MAG", url: siteUrl(), logo: { "@type": "ImageObject", url: siteUrl("/icons/icon-512.png") } },
  };

  return (
    <>
      <ProgressionLecture />
      <CompteurVues slug={a.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* Gabarit du référentiel éditorial (d'après Bloomnews) : conteneur de 1170 px, colonne de texte d'environ 810 px et
          colonne latérale de 330 px (30 px de gouttière + encarts de 300 px, sans vide à droite) dès le haut de la page ; fil d'Ariane, en-tête, image et partage dans la colonne. */}
      <article className="mx-auto max-w-[1170px] px-(--rf-marge-page) pt-8" lang={a.traduit ? lang : "fr"}>
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0">
            <nav aria-label={t.filAriane} className="flex items-center gap-1 text-sm text-texte-doux">
              <Link href={lien(lang, "/")} className="transition-colors duration-200 hover:text-or-fonce">{t.accueil}</Link>
              <ChevronRight className="size-3" aria-hidden />
              <Link href={lien(lang, `/rubrique/${a.rubrique.slug}`)} className="transition-colors duration-200 hover:text-or-fonce">{a.rubrique.nom}</Link>
            </nav>

            {lang !== "fr" && (!a.traduit || a.traductionAuto) && (
              <p lang={lang} className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-l-4 border-or bg-fond-2 px-4 py-3 text-sm">
                <Languages className="size-4 shrink-0 text-or-fonce" aria-hidden />
                <span>{a.traduit ? t.traductionAuto : t.traductionIndisponible}</span>
                {!a.traduit && (
                  <a
                    href={`https://translate.google.com/translate?sl=fr&tl=${lang}&u=${encodeURIComponent(urlFrancaise)}`}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold text-or-fonce underline"
                  >
                    {t.traduireAvecGoogle}
                  </a>
                )}
              </p>
            )}

            <EnTeteArticle a={a} lang={lang} />
            <UneArticle a={a} />

            <div className="mt-[15px] mb-[30px] flex flex-wrap items-center justify-between gap-4 border-y border-ligne py-4 lg:mt-[30px]">
              <BoutonsPartage titre={a.titre} url={url} />
              <div className="flex flex-wrap items-center gap-3">
                <BoutonSignet
                  variante="barre"
                  article={{ slug: a.slug, titre: a.titre, imageUneUrl: a.imageUneUrl, imageUneAlt: a.imageUneAlt, rubrique: { nom: a.rubrique.nom, slug: a.rubrique.slug } }}
                />
                <LectureAudio texte={`${a.titre}. ${a.chapeau}. ${texteBrut(a.contenu)}`} />
              </div>
            </div>
            {a.partenaire && (
              <p className="mb-8 border-l-4 border-or bg-fond-2 px-4 py-3 text-sm">
                <strong className="font-titre uppercase tracking-[0.12em] text-or-fonce">{t.contenuPartenaire}</strong> · {t.enCollaborationAvec} <strong>{a.partenaire}</strong>.
              </p>
            )}
            {/* Contenu partenaire : aucun encart d'un autre annonceur (ART-01, ART-02, ART-04 désactivés) */}
            {!a.partenaire && <AdSlot code="ART-01" lang={lang} className="mb-8" />}
            {/* ART-02 — transitions placées par la rédaction (blocs « Publicité »), complétées jusqu'à 3 ;
                COL-01 — sur téléphone et tablette, les pavés de la colonne publicitaire entre les transitions. */}
            <ZoneCitation titre={a.titre} url={url}>
              <TexteRiche
                doc={a.contenu}
                lang={lang}
                encart={
                  a.partenaire
                    ? undefined
                    : (e) => <AdSlot code="ART-02" lang={lang} decalage={e.decalage} epinglee={e.publicite} exclure={e.epinglees} className="!my-10" />
                }
                encartMobile={a.partenaire ? undefined : (rang) => <AdSlot code="COL-01" lang={lang} decalage={rang} className="!my-10" />}
              />
            </ZoneCitation>
            {!a.partenaire && <AdSlot code="ART-04" lang={lang} className="mt-10" />}

            {a.motsCles.length > 0 && (
              <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-ligne pt-6">
                <span className="mr-1 font-titre text-xs uppercase tracking-[0.16em] text-texte-doux">{t.motsCles}</span>
                {a.motsCles.map(({ motCle }) => (
                  <Link key={motCle.id} href={lien(lang, `/mot-cle/${motCle.slug}`)} className="border border-ligne px-3 py-1 text-xs font-medium hover:border-or hover:bg-or hover:text-noir">
                    #{motCle.nom}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-8 border-y border-ligne py-4">
              <BoutonsPartage titre={a.titre} url={url} />
            </div>

            <div className="mt-10 flex gap-4 bg-fond-2 p-4 sm:gap-5 sm:p-6">
              {/* Monogramme du magazine (icône officielle, carrée) dans le cercle, à la place de l'initiale de l'auteur. */}
              <Image src="/icons/icon-192.png" alt="" width={64} height={64} className="size-12 shrink-0 rounded-full bg-noir object-cover ring-1 ring-or/40 sm:size-16" />
              <div>
                <p className="font-titre text-[10px] uppercase tracking-[0.2em] text-or-fonce sm:text-xs">{t.aProposAuteur}</p>
                <Link href={lien(lang, `/auteur/${a.auteur.id}`)} className="mt-1 block text-[15px] font-bold transition-colors duration-200 hover:text-or-fonce sm:text-lg">{a.auteur.nom}</Link>
                {a.auteur.bio && <p className="mt-1.5 text-[13px] leading-relaxed text-texte-doux sm:mt-2 sm:text-sm">{a.auteur.bio}</p>}
              </div>
            </div>

            {/* La colonne de droite est réservée aux annonceurs : « Les plus lus » et la newsletter passent ici. */}
            {!a.partenaire && (
              <div className="mt-14 grid gap-10 sm:grid-cols-2">
                <BlocPlusLus lang={lang} />
                <BlocNewsletter lang={lang} />
              </div>
            )}

            <ArticlesLies articleId={a.id} rubriqueId={a.rubriqueId} motCleIds={a.motsCles.map((m) => m.motCleId)} lang={lang} />

            <Commentaires articleId={a.id} lang={lang} />
          </div>
          {/* Contenu partenaire : aucun autre annonceur, la colonne garde « Les plus lus » et la newsletter. */}
          {a.partenaire ? (
            <div className="mt-12 space-y-12 lg:sticky lg:top-24 lg:mt-0 lg:self-start lg:pl-[30px]">
              <BlocPlusLus lang={lang} />
              <BlocNewsletter lang={lang} />
            </div>
          ) : (
            // Colonne publicitaire : pavés par ordre de priorité, puis le half-page ART-03 qui suit la lecture.
            <ColonnePub lang={lang} className="lg:pl-[30px]" />
          )}
        </div>
      </article>

    </>
  );
}

async function ArticlesLies({ articleId, rubriqueId, motCleIds, lang }: { articleId: string; rubriqueId: string; motCleIds: string[]; lang: Langue }) {
  // Dans la colonne de texte, après l'auteur et avant les commentaires, sur trois colonnes (référentiel éditorial).
  const lies = await getArticlesLies(articleId, rubriqueId, motCleIds, lang, 3);
  if (lies.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="lies">
      <TitreBloc lang={lang}>
        <span id="lies">{dico(lang).aLireAussi}</span>
      </TitreBloc>
      <div className="grid gap-6 sm:grid-cols-3">
        {lies.map((l, i) => (
          <Apparition key={l.id} delai={i * 0.06}>
            <CarteVerticale article={l} lang={lang} chapeau={false} sizes="(min-width: 1024px) 250px, (min-width: 640px) 33vw, 100vw" />
          </Apparition>
        ))}
      </div>
    </section>
  );
}

async function Commentaires({ articleId, lang }: { articleId: string; lang: Langue }) {
  const t = dico(lang);
  const commentaires = await getCommentaires(articleId);
  const total = commentaires.reduce((n, c) => n + 1 + c.reponses.length, 0);
  return (
    <section id="commentaires" className="mt-14 scroll-mt-24" aria-labelledby="titre-commentaires">
      <TitreBloc lang={lang}>
        <span id="titre-commentaires" className="inline-flex items-center gap-2">
          <MessageSquare className="size-5 text-or" aria-hidden /> {total} {total > 1 ? t.commentaires : t.commentaire}
        </span>
      </TitreBloc>
      {commentaires.length > 0 && (
        <ol className="space-y-6">
          {commentaires.map((c) => (
            <li key={c.id} className="border-b border-ligne pb-6">
              <Commentaire c={c} lang={lang} />
              <div className="mt-3 flex items-center gap-4 pl-14">
                <BoutonRepondre articleId={articleId} parentId={c.id} nom={c.nom} />
                <BoutonSignaler commentaireId={c.id} />
              </div>
              {c.reponses.length > 0 && (
                <ol className="mt-5 space-y-5 border-l-2 border-or/40 pl-6 sm:ml-14">
                  {c.reponses.map((r) => (
                    <li key={r.id}>
                      <Commentaire c={r} lang={lang} />
                      <div className="mt-2 pl-14">
                        <BoutonSignaler commentaireId={r.id} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-10 border-t-4 border-or pt-6">
        <h3 className="font-titre text-2xl tracking-tight font-semibold">{t.laisserCommentaire}</h3>
        <p className="mb-6 mt-1 text-sm text-texte-doux">{t.emailJamaisPublie}</p>
        <FormulaireCommentaire articleId={articleId} />
      </div>
    </section>
  );
}

function Commentaire({ c, lang }: { c: { nom: string; message: string; lien: string | null; creeLe: Date }; lang: Langue }) {
  return (
    <div className="flex gap-4">
      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-or font-titre text-lg text-noir" aria-hidden>{c.nom.slice(0, 1).toUpperCase()}</div>
      <div className="min-w-0">
        <p className="text-sm">
          <span className="font-bold">{c.nom}</span>{" "}
          <time className="text-xs text-texte-doux" dateTime={c.creeLe.toISOString()}>· {formatDate(lang, c.creeLe)}</time>
        </p>
        <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-relaxed">{c.message}</p>
        {c.lien && (
          <a href={c.lien} target="_blank" rel="noopener nofollow ugc" className="mt-2 inline-block break-all text-sm text-or-fonce underline">{c.lien}</a>
        )}
      </div>
    </div>
  );
}

function Squelette() {
  return (
    <div className="mx-auto max-w-4xl animate-pulse px-4 pt-14 motion-reduce:animate-none" aria-hidden>
      <div className="mx-auto h-5 w-32 bg-or/40" />
      <div className="mx-auto mt-6 h-12 w-full bg-fond-2" />
      <div className="mx-auto mt-3 h-12 w-3/4 bg-fond-2" />
      <div className="mx-auto mt-8 h-5 w-2/3 bg-fond-2" />
      <div className="mt-10 aspect-[16/9] w-full bg-fond-2" />
    </div>
  );
}
