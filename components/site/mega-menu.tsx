"use client";

// Mega Menu éditorial (cahier des charges du 2026-12-11, § 6) : au survol d'une rubrique de la barre, un panneau
// se déroule sous la navigation avec ses sous-rubriques, son dernier article, quatre autres et les plus lus.
// Les données arrivent avec la page (getNavigation, mise en cache) : rien n'est demandé au serveur au survol.
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, FileText } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";
import { lien } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { positionFocale } from "@/lib/point-focal";
import { cn } from "@/lib/cn";
import type { Navigation } from "@/lib/data";

type RubriqueMenu = Navigation["principales"][number];
const EASE = [0.22, 1, 0.36, 1] as const;

/** Panneau d'une rubrique. `fermer` est appelé quand on suit un lien du panneau. */
export function PanneauMegaMenu({ rubrique, fermer }: { rubrique: RubriqueMenu | null; fermer: () => void }) {
  const reduit = useReducedMotion();
  return (
    <AnimatePresence>
      {rubrique && (
        <motion.div
          key="panneau"
          initial={reduit ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduit ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="absolute inset-x-0 top-full hidden border-b border-ligne bg-fond text-encre shadow-[0_24px_48px_rgba(40,32,8,0.18)] lg:block"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={rubrique.slug}
              initial={reduit ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
            >
              <Contenu rubrique={rubrique} fermer={fermer} />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Contenu({ rubrique, fermer }: { rubrique: RubriqueMenu; fermer: () => void }) {
  const { lang, t } = useLangue();
  const L = (p: string) => lien(lang, p);
  // Survoler une sous-rubrique filtre les articles du panneau ; un clic ouvre sa page.
  const [filtre, setFiltre] = useState<string | null>(null);
  const filtres = filtre ? rubrique.articles.filter((a) => a.rubriqueSlug === filtre) : rubrique.articles;
  const vue = filtres.length ? filtres : rubrique.articles;
  const [principal, ...autres] = vue;
  const vide = rubrique.articles.length === 0;

  return (
    <>
      <div className="mx-auto grid max-w-7xl gap-7 px-4 pt-7 lg:grid-cols-[210px_minmax(0,1.2fr)_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1.25fr)_minmax(0,1fr)_220px]">
        <div className="min-w-0">
          <p className="font-titre text-[11px] font-semibold uppercase tracking-[0.14em] text-or-fonce">{t.rubrique}</p>
          <p className="mt-1.5 font-titre text-2xl font-bold leading-tight tracking-tight text-encre">{rubrique.nom}</p>
          {rubrique.accroche && <p className="mt-2.5 text-[13px] leading-relaxed text-texte-doux">{rubrique.accroche}</p>}
          {rubrique.sous.length > 0 && (
            <ul className="mt-4 space-y-0.5" aria-label={t.sousRubriques} onMouseLeave={() => setFiltre(null)}>
              {rubrique.sous.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={L(`/rubrique/${s.slug}`)}
                    onClick={fermer}
                    onMouseEnter={() => setFiltre(s.nbArticles ? s.slug : null)}
                    onFocus={() => setFiltre(s.nbArticles ? s.slug : null)}
                    className={cn(
                      "flex items-center justify-between gap-2 px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 hover:bg-or-clair",
                      filtre === s.slug && "bg-or-clair font-semibold",
                    )}
                  >
                    <span>{s.nom}</span>
                    {s.nbArticles > 0 && <span className="text-[11px] tabular-nums text-texte-doux">{s.nbArticles}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {vide ? (
          <div className="flex min-h-64 flex-col justify-center gap-2.5 bg-fond-2 p-8 lg:col-span-2">
            <FileText className="size-8 text-or-fonce" aria-hidden />
            <p className="text-lg font-semibold text-encre">{t.rubriqueSansArticle}</p>
            <p className="max-w-md text-[13px] leading-relaxed text-texte-doux">{t.rubriquePrete}</p>
          </div>
        ) : (
          <>
            {principal && (
              <Link href={L(`/article/${principal.slug}`)} onClick={fermer} className="group block min-w-0">
                <div className="relative aspect-[16/10] overflow-hidden bg-fond-2">
                  {principal.image && (
                    <Image
                      src={principal.image}
                      unoptimized={!imageOptimisable(principal.image)}
                      alt={principal.alt}
                      fill
                      sizes="(min-width: 1280px) 380px, 30vw"
                      className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                      style={{ objectPosition: positionFocale(principal.point) }}
                    />
                  )}
                </div>
                <p className="mt-3 font-titre text-[11px] font-semibold uppercase tracking-[0.14em] text-or-fonce">
                  {principal.rubriqueNom}
                  {principal.type && <span className="ml-2 text-texte-doux">{principal.type}</span>}
                </p>
                <p className="mt-1.5 text-balance font-titre text-lg font-semibold leading-snug tracking-tight text-encre transition-colors duration-200 group-hover:text-or-fonce">
                  {principal.titre}
                </p>
                <p className="mt-2 text-xs text-texte-doux">{principal.date}</p>
              </Link>
            )}
            <ul className="flex min-w-0 flex-col gap-3.5">
              {autres.slice(0, 4).map((a, i) => (
                <motion.li key={a.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.04 * (i + 1), ease: EASE }}>
                  <Link href={L(`/article/${a.slug}`)} onClick={fermer} className="group grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3">
                    <div className="relative aspect-[4/3] overflow-hidden bg-fond-2">
                      {a.image && (
                        <Image
                          src={a.image}
                          unoptimized={!imageOptimisable(a.image)}
                          alt=""
                          fill
                          sizes="96px"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                          style={{ objectPosition: positionFocale(a.point) }}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-3 text-[13.5px] font-semibold leading-snug text-encre transition-colors duration-200 group-hover:text-or-fonce">{a.titre}</p>
                      <p className="mt-1 text-[11px] text-texte-doux">{a.date}</p>
                    </div>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </>
        )}

        <div className="hidden min-w-0 border-l border-ligne pl-5 xl:block">
          <p className="mb-3 font-titre text-[11px] font-semibold uppercase tracking-[0.14em] text-encre">{t.lesPlusLus}</p>
          {rubrique.plusLus.length > 0 ? (
            <ol className="space-y-3.5">
              {rubrique.plusLus.map((a, i) => (
                <li key={a.slug} className="flex gap-2.5">
                  <span className="w-4 shrink-0 font-titre text-xl font-bold leading-none text-or" aria-hidden>{i + 1}</span>
                  <Link href={L(`/article/${a.slug}`)} onClick={fermer} className="text-[13px] font-semibold leading-snug text-encre transition-colors duration-200 hover:text-or-fonce">
                    {a.titre}
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs leading-relaxed text-texte-doux">{t.aucunArticle}</p>
          )}
        </div>
      </div>
      <div className="mx-auto mt-6 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-ligne px-4 py-3.5">
        <span className="text-xs text-texte-doux">{vide ? t.rubriqueVide : t.articlesPublies(rubrique.total)}</span>
        <Link href={L(`/rubrique/${rubrique.slug}`)} onClick={fermer} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-encre transition-colors duration-200 hover:text-or-fonce">
          {t.voirToutRubrique} <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </>
  );
}
