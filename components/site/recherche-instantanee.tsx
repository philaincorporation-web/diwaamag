"use client";
// Piste 6 : la loupe de l'en-tête ouvre une recherche instantanée (Ctrl + K ou ⌘ + K).
// Les résultats viennent de l'API publique /api/articles?q= ; la page « Recherche » reste pour la liste complète.
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";
import { formatDate, lien } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { useMonte } from "@/lib/hooks";
import { cn } from "@/lib/cn";

type Resultat = {
  slug: string;
  titre: string;
  imageUneUrl: string | null;
  datePublication: string | null;
  rubrique: { nom: string };
};

const MAX_RESULTATS = 8;

/** Met en évidence (or) les occurrences du terme, sans tenir compte de la casse. */
function Surligne({ texte, terme }: { texte: string; terme: string }) {
  if (terme.length < 2) return <>{texte}</>;
  const morceaux = texte.split(new RegExp(`(${terme.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return (
    <>
      {morceaux.map((m, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-or/35 text-inherit">{m}</mark>
        ) : (
          <Fragment key={i}>{m}</Fragment>
        ),
      )}
    </>
  );
}

export function RechercheInstantanee({ className }: { className?: string }) {
  const { lang, t } = useLangue();
  const router = useRouter();
  const reduit = useReducedMotion();
  const monte = useMonte();
  const idListe = useId();
  const [ouvert, setOuvert] = useState(false);
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [chargement, setChargement] = useState(false);
  const [selection, setSelection] = useState(0);
  const bouton = useRef<HTMLButtonElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const terme = q.trim();

  // Raccourci clavier global.
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOuvert((o) => !o);
      }
    };
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, []);

  // Fenêtre ouverte : page figée, focus dans le champ ; à la fermeture, retour du focus sur la loupe.
  useEffect(() => {
    if (!ouvert) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focus = requestAnimationFrame(() => champ.current?.focus());
    const loupe = bouton.current;
    return () => {
      cancelAnimationFrame(focus);
      document.body.style.overflow = avant;
      loupe?.focus();
    };
  }, [ouvert]);

  // Recherche pendant la frappe (200 ms après la dernière touche ; la requête précédente est annulée).
  useEffect(() => {
    if (!ouvert || terme.length < 2) return;
    const controleur = new AbortController();
    const minuteur = setTimeout(async () => {
      setChargement(true);
      try {
        const r = await fetch(`/api/articles?q=${encodeURIComponent(terme)}&lang=${lang}&limite=${MAX_RESULTATS}`, { signal: controleur.signal });
        const json = (await r.json()) as { articles?: Resultat[] };
        setResultats(json.articles ?? []);
        setSelection(0);
      } catch {
        if (!controleur.signal.aborted) setResultats([]);
      } finally {
        if (!controleur.signal.aborted) setChargement(false);
      }
    }, 200);
    return () => {
      clearTimeout(minuteur);
      controleur.abort();
    };
  }, [terme, lang, ouvert]);

  const fermer = () => setOuvert(false);
  const pageComplete = lien(lang, `/recherche?q=${encodeURIComponent(terme)}`);
  const visibles = terme.length < 2 ? [] : resultats;

  const surToucheChamp = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return fermer();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelection((s) => Math.min(s + 1, visibles.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelection((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter" && terme.length >= 2) {
      e.preventDefault();
      const cible = visibles[selection];
      router.push(cible ? lien(lang, `/article/${cible.slug}`) : pageComplete);
      fermer();
    }
  };

  const fenetre = (
    <AnimatePresence>
      {ouvert && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[8vh] sm:px-6 sm:pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <button type="button" aria-label={t.fermer} onClick={fermer} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.rechercheRapide}
            initial={reduit ? false : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[80vh] w-full max-w-2xl flex-col bg-fond text-encre shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center gap-3 border-b-[3px] border-or px-4">
              {chargement ? <Loader2 className="size-5 shrink-0 animate-spin text-or-fonce" aria-hidden /> : <Search className="size-5 shrink-0 text-or-fonce" aria-hidden />}
              <input
                ref={champ}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={surToucheChamp}
                placeholder={t.placeholderRecherche}
                aria-label={t.rechercher}
                role="combobox"
                aria-expanded={visibles.length > 0}
                aria-controls={idListe}
                aria-activedescendant={visibles[selection] ? `${idListe}-${selection}` : undefined}
                autoComplete="off"
                enterKeyHint="search"
                className="h-14 w-full bg-transparent text-base outline-none placeholder:text-texte-doux sm:h-16 sm:text-lg"
              />
              <kbd className="hidden shrink-0 border border-ligne px-1.5 py-0.5 font-sans text-[11px] text-texte-doux sm:block">{lang === "fr" ? "Échap" : "Esc"}</kbd>
              <button type="button" onClick={fermer} aria-label={t.fermer} className="grid size-9 shrink-0 place-items-center hover:text-or-fonce sm:hidden">
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {terme.length < 2 ? (
                <p className="px-5 py-8 text-sm text-texte-doux">{t.tapezDeuxLettres}</p>
              ) : visibles.length === 0 ? (
                <p className="px-5 py-8 text-sm text-texte-doux" role="status">{chargement ? t.rechercheEnCours : t.aucunArticleContient(terme)}</p>
              ) : (
                <ul id={idListe} role="listbox" aria-label={t.rechercher} className="py-2">
                  {visibles.map((r, i) => (
                    <li key={r.slug} id={`${idListe}-${i}`} role="option" aria-selected={i === selection}>
                      <Link
                        href={lien(lang, `/article/${r.slug}`)}
                        onClick={fermer}
                        onMouseEnter={() => setSelection(i)}
                        className={cn("grid grid-cols-[64px_minmax(0,1fr)] items-center gap-4 px-4 py-2.5 transition-colors duration-150", i === selection && "bg-fond-2")}
                      >
                        <span className="relative block aspect-[4/3] overflow-hidden bg-fond-2">
                          {r.imageUneUrl && <Image src={r.imageUneUrl} unoptimized={!imageOptimisable(r.imageUneUrl)} alt="" fill sizes="64px" className="object-cover" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-titre text-[10px] font-semibold uppercase tracking-[0.16em] text-or-fonce">{r.rubrique.nom}</span>
                          <span className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug">
                            <Surligne texte={r.titre} terme={terme} />
                          </span>
                          {r.datePublication && <span className="mt-0.5 block text-xs text-texte-doux">{formatDate(lang, new Date(r.datePublication))}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {terme.length >= 2 && (
              <Link
                href={pageComplete}
                onClick={fermer}
                className={cn(
                  "flex items-center justify-between gap-3 border-t border-ligne px-5 py-3.5 text-sm font-semibold transition-colors duration-150 hover:bg-fond-2",
                  selection === visibles.length && visibles.length > 0 && "bg-fond-2",
                )}
              >
                {t.voirTousResultats}
                <ArrowRight className="size-4 text-or-fonce" aria-hidden />
              </Link>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={t.rechercher}
        aria-keyshortcuts="Control+K Meta+K"
        aria-haspopup="dialog"
        title={`${t.rechercher} (${t.raccourciRecherche})`}
        className={cn("grid size-10 place-items-center hover:text-or", className)}
      >
        <Search className="size-5" aria-hidden />
      </button>
      {monte && createPortal(fenetre, document.body)}
    </>
  );
}
