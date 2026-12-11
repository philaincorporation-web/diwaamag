"use client";
// « À lire plus tard » : signet des cartes, compteur de l'en-tête et page « Ma liste ».
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Bookmark, X } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";
import { basculerArticle, retirerArticle, useMaListe, viderListe, type ArticleMisDeCote } from "@/lib/ma-liste";
import { formatDate, lien } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { cn } from "@/lib/cn";

type ArticleSignet = Omit<ArticleMisDeCote, "ajouteLe">;

/** Signet « Lire plus tard ». Variante « carte » : posé sur l'image ; « barre » : avec libellé, dans la barre de partage. */
export function BoutonSignet({ article, variante = "carte", className }: { article: ArticleSignet; variante?: "carte" | "barre"; className?: string }) {
  const { t } = useLangue();
  const liste = useMaListe();
  const reduit = useReducedMotion();
  const [annonce, setAnnonce] = useState("");
  const [impulsion, setImpulsion] = useState(0);
  const garde = liste.some((a) => a.slug === article.slug);

  const basculer = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ajoute = basculerArticle(article);
    setAnnonce(ajoute ? t.ajouteAMaListe : t.retireDeMaListe);
    if (ajoute) setImpulsion((n) => n + 1);
  };

  const icone = (
    <motion.span
      key={impulsion}
      className="grid place-items-center"
      initial={false}
      animate={impulsion && !reduit ? { scale: [1, 1.35, 1] } : undefined}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <Bookmark className={cn(variante === "carte" ? "size-[18px]" : "size-4", garde && "fill-current")} aria-hidden />
    </motion.span>
  );

  return (
    <>
      <button
        type="button"
        onClick={basculer}
        aria-pressed={garde}
        aria-label={garde ? t.retirerDeMaListe : t.lirePlusTard}
        title={garde ? t.retirerDeMaListe : t.lirePlusTard}
        className={cn(
          variante === "carte"
            ? cn(
                "z-10 grid size-9 place-items-center backdrop-blur-sm transition-colors duration-200",
                garde ? "bg-or text-noir" : "bg-black/55 text-white hover:bg-or hover:text-noir",
              )
            : cn(
                "inline-flex h-9 items-center gap-2 border px-3 text-sm font-semibold transition-colors duration-200",
                garde ? "border-or bg-or text-noir" : "border-ligne bg-fond hover:border-or",
              ),
          className,
        )}
      >
        {icone}
        {variante === "barre" && <span>{garde ? t.retirerDeMaListe : t.lirePlusTard}</span>}
      </button>
      <span role="status" className="sr-only">{annonce}</span>
    </>
  );
}

/** Lien « Ma liste » de l'en-tête, avec le nombre d'articles mis de côté. */
export function CompteurMaListe({ className }: { className?: string }) {
  const { lang, t } = useLangue();
  const n = useMaListe().length;
  const reduit = useReducedMotion();
  return (
    <Link href={lien(lang, "/ma-liste")} className={cn("inline-flex items-center gap-1.5 hover:text-or", className)} aria-label={`${t.maListe} (${n})`}>
      <Bookmark className={cn("size-3.5", n > 0 && "fill-or text-or")} aria-hidden />
      <span className="hidden sm:inline">{t.maListe}</span>
      {n > 0 && (
        <motion.span
          key={n}
          initial={reduit ? false : { scale: 1.6 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 18 }}
          className="grid h-4 min-w-4 place-items-center rounded-full bg-or px-1 text-[10px] font-bold leading-none text-noir"
        >
          {n}
        </motion.span>
      )}
    </Link>
  );
}

/** Contenu de la page « Ma liste », lu dans le navigateur. */
export function ListeMisDeCote() {
  const { lang, t } = useLangue();
  const liste = useMaListe();
  if (liste.length === 0) {
    return (
      <div className="mx-auto max-w-xl border border-dashed border-ligne px-6 py-14 text-center">
        <Bookmark className="mx-auto size-8 text-or-fonce" aria-hidden />
        <p className="mt-4 text-texte-doux">{t.maListeVide}</p>
      </div>
    );
  }
  return (
    <>
      <ul className="divide-y divide-ligne">
        {liste.map((a) => (
          <li key={a.slug} className="group grid grid-cols-[minmax(0,2fr)_minmax(0,5fr)_auto] items-start gap-4 py-5 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:gap-6">
            <Link href={lien(lang, `/article/${a.slug}`)} tabIndex={-1} aria-hidden className="relative block aspect-[4/3] overflow-hidden bg-fond-2">
              {a.imageUneUrl && (
                <Image src={a.imageUneUrl} unoptimized={!imageOptimisable(a.imageUneUrl)} alt="" fill sizes="(min-width: 640px) 200px, 30vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
              )}
            </Link>
            <div className="min-w-0">
              <p className="font-titre text-[11px] uppercase tracking-[0.14em] text-or-fonce">{a.rubrique.nom}</p>
              <h2 className="mt-1 font-titre text-base font-semibold leading-snug text-encre sm:text-xl">
                <Link href={lien(lang, `/article/${a.slug}`)} className="hover:text-or-fonce">{a.titre}</Link>
              </h2>
              <p className="mt-1 text-xs text-texte-doux">{t.ajouteLe} {formatDate(lang, new Date(a.ajouteLe))}</p>
            </div>
            <button
              type="button"
              onClick={() => retirerArticle(a.slug)}
              aria-label={`${t.retirerDeMaListe} : ${a.titre}`}
              title={t.retirerDeMaListe}
              className="grid size-9 place-items-center border border-ligne transition-colors duration-200 hover:border-or hover:bg-or hover:text-noir"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-8 border-t border-ligne pt-6 text-right">
        <button type="button" onClick={viderListe} className="text-sm font-semibold text-texte-doux underline-offset-4 hover:text-encre hover:underline">
          {t.viderMaListe}
        </button>
      </div>
    </>
  );
}
