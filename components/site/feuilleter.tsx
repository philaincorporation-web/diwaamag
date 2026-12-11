"use client";
// Piste 7 : « Feuilleter » ouvre un aperçu page par page du numéro : couverture, édito et sommaire,
// puis les premiers articles, chacun sur sa page. Le PDF se télécharge depuis la dernière page s'il existe.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, ChevronLeft, ChevronRight, FileDown, X } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";
import { lien } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { positionFocale } from "@/lib/point-focal";
import { useMonte } from "@/lib/hooks";
import { cn } from "@/lib/cn";

type ArticleApercu = { slug: string; titre: string; chapeau: string; imageUneUrl: string | null; imageUnePoint: string | null; rubrique: string };
export type NumeroApercu = { titre: string; mois: string; couvertureUrl: string; edito: string | null; pdfUrl: string | null; articles: ArticleApercu[] };

const ARTICLES_APERCU = 6;

export function Feuilleter({ numero, className, children }: { numero: NumeroApercu; className?: string; children?: React.ReactNode }) {
  const { lang, t } = useLangue();
  const monte = useMonte();
  const reduit = useReducedMotion();
  const [ouvert, setOuvert] = useState(false);
  const [page, setPage] = useState(0);
  const [sens, setSens] = useState(1);
  const bouton = useRef<HTMLButtonElement>(null);
  const fenetre = useRef<HTMLDivElement>(null);

  const articles = numero.articles.slice(0, ARTICLES_APERCU);
  const pages: React.ReactNode[] = [
    <div key="couverture" className="relative h-full w-full">
      <Image src={numero.couvertureUrl} unoptimized={!imageOptimisable(numero.couvertureUrl)} alt={`${t.couverture} : ${numero.titre}`} fill sizes="(min-width: 640px) 480px, 90vw" className="object-cover" />
    </div>,
    <div key="sommaire" className="flex h-full flex-col overflow-hidden p-6 sm:p-8">
      <p className="font-titre text-[11px] font-semibold uppercase tracking-[0.3em] text-or-fonce">{numero.mois}</p>
      <h3 className="mt-2 font-titre text-2xl font-bold leading-tight tracking-tight">{numero.titre}</h3>
      {numero.edito && <p className="mt-4 line-clamp-6 font-serif text-[15px] leading-relaxed text-texte-doux">{numero.edito}</p>}
      <p className="mt-6 border-b-2 border-or pb-1 font-titre text-xs font-semibold uppercase tracking-[0.2em]">{t.auSommaire}</p>
      <ol className="mt-3 min-h-0 flex-1 space-y-2 overflow-hidden text-sm">
        {numero.articles.map((a, i) => (
          <li key={a.slug} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2">
            <span className="font-titre font-bold text-or-fonce">{String(i + 1).padStart(2, "0")}</span>
            <span className="line-clamp-1 font-medium">{a.titre}</span>
          </li>
        ))}
      </ol>
    </div>,
    ...articles.map((a) => (
      <div key={a.slug} className="flex h-full flex-col">
        <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-fond-2">
          {a.imageUneUrl && (
            <Image src={a.imageUneUrl} unoptimized={!imageOptimisable(a.imageUneUrl)} alt="" fill sizes="(min-width: 640px) 480px, 90vw" className="object-cover" style={{ objectPosition: positionFocale(a.imageUnePoint) }} />
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col p-6">
          <p className="font-titre text-[10px] font-semibold uppercase tracking-[0.2em] text-or-fonce">{a.rubrique}</p>
          <h3 className="mt-2 line-clamp-3 font-titre text-xl font-bold leading-tight tracking-tight">{a.titre}</h3>
          <p className="mt-3 line-clamp-4 font-serif text-sm leading-relaxed text-texte-doux">{a.chapeau}</p>
          <Link href={lien(lang, `/article/${a.slug}`)} className="mt-auto pt-3 text-sm font-semibold text-or-fonce hover:text-encre">
            {t.lireArticle} →
          </Link>
        </div>
      </div>
    )),
  ];
  const total = pages.length;
  const aller = (p: number) => {
    const cible = Math.min(Math.max(p, 0), total - 1);
    if (cible === page) return;
    setSens(cible > page ? 1 : -1);
    setPage(cible);
  };

  useEffect(() => {
    if (!ouvert) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fenetre.current?.focus();
    const loupe = bouton.current;
    return () => {
      document.body.style.overflow = avant;
      loupe?.focus();
    };
  }, [ouvert]);

  const surTouche = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setOuvert(false);
    if (e.key === "ArrowRight") aller(page + 1);
    if (e.key === "ArrowLeft") aller(page - 1);
  };

  const apercu = (
    <AnimatePresence>
      {ouvert && (
        <motion.div className="fixed inset-0 z-[60] grid place-items-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <button type="button" aria-label={t.fermer} onClick={() => setOuvert(false)} className="absolute inset-0 bg-black/80" />
          <div
            ref={fenetre}
            role="dialog"
            aria-modal="true"
            aria-label={t.apercuNumero(numero.titre)}
            tabIndex={-1}
            onKeyDown={surTouche}
            className="relative flex w-full max-w-[480px] flex-col items-center outline-none"
          >
            <button type="button" onClick={() => setOuvert(false)} aria-label={t.fermer} className="mb-3 grid size-10 place-items-center self-end text-white hover:text-or">
              <X className="size-6" aria-hidden />
            </button>
            {/* Page : elle tourne autour de sa tranche gauche, comme une page de magazine. */}
            <div className="relative aspect-[3/4] max-h-[72vh] w-full [perspective:1600px]">
              <AnimatePresence initial={false} custom={sens} mode="popLayout">
                <motion.div
                  key={page}
                  custom={sens}
                  className="absolute inset-0 origin-left overflow-hidden bg-fond text-encre shadow-[0_30px_70px_rgba(0,0,0,0.55)] [backface-visibility:hidden]"
                  variants={{
                    entre: (s: number) => (reduit ? { opacity: 0 } : s > 0 ? { opacity: 1, rotateY: 0, x: 24 } : { opacity: 0, rotateY: -80, x: 0 }),
                    visible: { opacity: 1, rotateY: 0, x: 0 },
                    sort: (s: number) => (reduit ? { opacity: 0 } : s > 0 ? { opacity: 0, rotateY: -80, zIndex: 2 } : { opacity: 1, x: 24, zIndex: 0 }),
                  }}
                  initial="entre"
                  animate="visible"
                  exit="sort"
                  transition={{ duration: reduit ? 0.15 : 0.55, ease: [0.22, 1, 0.36, 1] }}
                  drag={reduit ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) aller(page + 1);
                    else if (info.offset.x > 60) aller(page - 1);
                  }}
                >
                  {pages[page]}
                  {/* Ombre de la reliure */}
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/15 to-transparent" />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-4 flex w-full items-center justify-between gap-3 text-white">
              <button type="button" onClick={() => aller(page - 1)} disabled={page === 0} aria-label={t.pagePrecedente} className="grid size-11 place-items-center border border-white/30 transition-colors hover:border-or hover:bg-or hover:text-noir disabled:pointer-events-none disabled:opacity-30">
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <p className="text-sm text-white/80" aria-live="polite">{t.pageSur(page + 1, total)}</p>
              {page < total - 1 ? (
                <button type="button" onClick={() => aller(page + 1)} aria-label={t.pageSuivante} className="grid size-11 place-items-center border border-white/30 transition-colors hover:border-or hover:bg-or hover:text-noir">
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              ) : numero.pdfUrl ? (
                <a href={numero.pdfUrl} target="_blank" rel="noopener" className="inline-flex h-11 items-center gap-2 bg-or px-4 font-titre text-sm font-semibold uppercase tracking-[0.1em] text-noir hover:bg-white">
                  <FileDown className="size-4" aria-hidden /> {t.telechargerPdf}
                </a>
              ) : (
                <button type="button" onClick={() => setOuvert(false)} className="inline-flex h-11 items-center bg-or px-4 font-titre text-sm font-semibold uppercase tracking-[0.1em] text-noir hover:bg-white">
                  {t.voirSommaireComplet}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        ref={bouton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setPage(0);
          setOuvert(true);
        }}
        className={cn(className)}
      >
        {children ?? (
          <>
            <BookOpen className="size-5" aria-hidden /> {t.feuilleter}
          </>
        )}
      </button>
      {monte && createPortal(apercu, document.body)}
    </>
  );
}
