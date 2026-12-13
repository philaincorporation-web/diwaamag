"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, House, Languages, Mail, Menu, Search, X } from "lucide-react";
import { Logo } from "@/components/site/logo";
import { ReseauxSociaux } from "@/components/site/reseaux";
import { BoutonTheme } from "@/components/site/theme";
import { MeteoCompacte } from "@/components/site/meteo";
import { PanneauMegaMenu } from "@/components/site/mega-menu";
import { CompteurMaListe } from "@/components/site/ma-liste";
import { RechercheInstantanee } from "@/components/site/recherche-instantanee";
import { useLangue } from "@/components/i18n/contexte";
import { cheminSansLangue, formatDate, lien, type Langue } from "@/lib/i18n";
import { useValeurNavigateur } from "@/lib/hooks";
import { imageOptimisable } from "@/lib/images";
import { positionFocale } from "@/lib/point-focal";
import { cn } from "@/lib/cn";
import type { Navigation } from "@/lib/data";

type ProprietesEnTete = { navigation: Navigation; numeroCourant?: { titre: string; slug: string } | null };

function DateDuJour({ lang }: { lang: Langue }) {
  // Date lue dans le navigateur : la page reste pré-rendue de façon statique.
  const texte = useValeurNavigateur(() => formatDate(lang, new Date(), "jour"), "");
  return <span className="hidden min-w-40 md:inline">{texte}</span>;
}

/** Lien vers la même page dans l'autre langue. */
function ChoixLangue({ chemin, className }: { chemin: string; className?: string }) {
  const { lang, t } = useLangue();
  const autre: Langue = lang === "fr" ? "en" : "fr";
  const cible = lien(autre, chemin ? cheminSansLangue(chemin).reste : "/");
  return (
    <Link
      href={cible}
      hrefLang={autre}
      lang={autre}
      aria-label={`${t.langue} : ${t.autreLangue}`}
      title={t.autreLangue}
      className={cn("inline-flex items-center gap-1 font-semibold uppercase hover:text-or", className)}
    >
      <Languages className="size-4" aria-hidden />
      <span className={cn(lang === "fr" && "text-or")}>FR</span>
      <span aria-hidden className="text-white/40">/</span>
      <span className={cn(lang === "en" && "text-or")}>EN</span>
    </Link>
  );
}

/** En-tête qui connaît la page courante (rubrique active, fermeture du menu, langue). À placer dans <Suspense>. */
export function EnTeteNavigation(props: ProprietesEnTete) {
  return <EnTete {...props} chemin={usePathname()} />;
}

/** En-tête complet ; sans chemin, il sert de version statique pré-rendue. */
export function EnTete({ navigation, numeroCourant, chemin = "" }: ProprietesEnTete & { chemin?: string }) {
  const { lang, t } = useLangue();
  const L = (p: string) => lien(lang, p);
  const reste = chemin ? cheminSansLangue(chemin).reste : "";
  // Menus liés à la page où ils ont été ouverts : ils se referment d'eux-mêmes au changement de page.
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  const ouvert = ouvertSur === chemin;
  const setOuvert = (v: boolean) => setOuvertSur(v ? chemin : null);
  const [panneau, setPanneau] = useState<{ cle: string; chemin: string } | null>(null);
  const actifMenu = panneau?.chemin === chemin ? panneau.cle : null;
  const [compact, setCompact] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { principales, plus } = navigation;

  useEffect(() => {
    const surDefilement = () => setCompact(window.scrollY > 180);
    surDefilement();
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => window.removeEventListener("scroll", surDefilement);
  }, []);
  useEffect(() => {
    document.body.style.overflow = ouvert ? "hidden" : "";
  }, [ouvert]);
  // Mega Menu ouvert : fermeture à la touche Échap et au clic en dehors de la barre et du panneau.
  useEffect(() => {
    if (!actifMenu) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setPanneau(null);
    const dehors = (e: PointerEvent) => !zone.current?.contains(e.target as Node) && setPanneau(null);
    document.addEventListener("keydown", echap);
    document.addEventListener("pointerdown", dehors);
    return () => {
      document.removeEventListener("keydown", echap);
      document.removeEventListener("pointerdown", dehors);
    };
  }, [actifMenu]);
  useEffect(() => () => clearTimeout(minuteur.current), []);

  // Petit délai à l'ouverture (un passage rapide du curseur n'ouvre rien) et à la fermeture (le trajet entre la
  // barre et le panneau ne referme pas le menu).
  const ouvrir = (cle: string | null, delai = 90) => {
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setPanneau(cle ? { cle, chemin } : null), actifMenu ? 0 : delai);
  };
  const quitter = () => {
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setPanneau(null), 220);
  };
  const fermer = () => {
    clearTimeout(minuteur.current);
    setPanneau(null);
  };

  const actif = (p: string) => reste === p || reste.startsWith(p + "/");
  const rubriqueActive = (slug: string, sous: { slug: string }[]) =>
    actif(`/rubrique/${slug}`) || sous.some((s) => actif(`/rubrique/${s.slug}`));
  const panneauOuvert = principales.find((r) => r.slug === actifMenu) ?? null;

  return (
    <>
      {/* Barre supérieure : date, météo, liens, langue, réseaux */}
      <div className="relative z-50 bg-noir text-[12px] text-white/75">
        <div className="mx-auto flex h-10 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-4">
            <DateDuJour lang={lang} />
            <span className="hidden h-3 w-px bg-white/20 md:block" />
            <MeteoCompacte />
            <span className="hidden h-3 w-px bg-white/20 lg:block" />
            <Link href={L("/a-propos")} className="hidden hover:text-or lg:block">{t.aPropos}</Link>
            <Link href={L("/contact")} className="hidden hover:text-or lg:block">{t.contact}</Link>
          </div>
          <div className="flex items-center gap-4">
            <ReseauxSociaux className="hidden sm:flex" />
            <CompteurMaListe className={cn("font-semibold", actif("/ma-liste") && "text-or")} />
            <ChoixLangue chemin={chemin} />
            <Link href={`${L("/")}#newsletter`} className="hidden items-center gap-1.5 font-semibold text-or hover:text-white sm:inline-flex">
              <Mail className="size-3.5" aria-hidden /> {t.newsletter}
            </Link>
          </div>
        </div>
      </div>

      {/* Bandeau logo */}
      <div className="border-b border-ligne bg-fond">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-4 sm:py-6 md:justify-between">
          <Logo taille="md" href={L("/")} slogan={t.slogan} prioritaire />
          <p className="hidden max-w-sm text-right font-serif text-sm italic leading-snug text-texte-doux lg:block">{t.accroche}</p>
          {numeroCourant && (
            <Link
              href={L(`/numeros/${numeroCourant.slug}`)}
              className="group hidden items-center gap-3 border border-ligne px-4 py-3 transition-colors hover:border-or md:flex"
            >
              <span className="font-titre text-xs uppercase tracking-[0.18em] text-or-fonce">{t.leNumero}</span>
              <span className="max-w-48 truncate text-sm font-semibold">{numeroCourant.titre.split(/\s[—–:]\s/)[0]}</span>
              <span className="text-or transition-transform group-hover:translate-x-1">→</span>
            </Link>
          )}
        </div>
      </div>

      {/* Navigation principale, collante ; le Mega Menu se déroule dessous */}
      <nav
        aria-label={lang === "fr" ? "Navigation principale" : "Main navigation"}
        className={cn("sticky top-0 z-40 bg-noir text-white transition-shadow", compact && "shadow-[0_6px_20px_rgba(0,0,0,0.25)]")}
      >
        <div ref={zone} onMouseLeave={quitter}>
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4">
            <button type="button" onClick={() => setOuvert(true)} className="grid size-10 place-items-center hover:text-or lg:hidden" aria-label={t.ouvrirMenu} aria-expanded={ouvert}>
              <Menu className="size-6" />
            </button>
            <AnimatePresence>
              {compact && (
                <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="mr-3 hidden xl:block">
                  <Logo clair taille="sm" href={L("/")} slogan={t.slogan} />
                </motion.div>
              )}
            </AnimatePresence>
            <ul className="hidden h-full min-w-0 items-stretch lg:flex">
              {/* Page défilée (xl et plus) : le petit logo remplace « Accueil », qui mène au même endroit, pour garder la place. */}
              <LienNav href={L("/")} actif={reste === "/"} onMouseEnter={() => ouvrir(null, 0)} titre={t.accueil} className={compact ? "xl:hidden" : undefined}>
                <House className="size-[18px] xl:hidden" aria-hidden />
                <span className="sr-only xl:not-sr-only">{t.accueil}</span>
              </LienNav>
              {principales.map((r) => (
                <LienNav
                  key={r.slug}
                  href={L(`/rubrique/${r.slug}`)}
                  actif={rubriqueActive(r.slug, r.sous)}
                  ouvert={actifMenu === r.slug}
                  onMouseEnter={() => ouvrir(r.slug)}
                  onFocus={() => ouvrir(r.slug, 0)}
                  onClick={fermer}
                >
                  {r.nom}
                </LienNav>
              ))}
              <li className="relative flex">
                <button
                  type="button"
                  aria-expanded={actifMenu === "plus"}
                  aria-haspopup="true"
                  onMouseEnter={() => ouvrir("plus")}
                  onClick={() => (actifMenu === "plus" ? fermer() : ouvrir("plus", 0))}
                  className={cn("flex items-center gap-1 transition-colors duration-200 hover:text-or", CLASSES_LIEN_NAV, actifMenu === "plus" && "text-or")}
                >
                  {t.plus}
                  <ChevronDown className={cn("size-3.5 transition-transform duration-200", actifMenu === "plus" && "rotate-180")} aria-hidden />
                </button>
                <AnimatePresence>
                  {actifMenu === "plus" && (
                    <motion.ul
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 top-full w-72 bg-fond py-2 text-encre shadow-[0_24px_48px_rgba(40,32,8,0.18)]"
                    >
                      {plus.map((p) => (
                        <li key={p.href}>
                          <Link href={L(p.href)} onClick={fermer} aria-current={actif(p.href) ? "page" : undefined} className="block px-4 py-2.5 transition-colors duration-200 hover:bg-fond-2">
                            <span className={cn("block text-sm font-semibold", actif(p.href) && "text-or-fonce")}>{p.nom}</span>
                            {p.description && <span className="mt-0.5 block text-xs text-texte-doux">{p.description}</span>}
                          </Link>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </li>
            </ul>
            <div className="ml-auto flex shrink-0 items-center">
              <BoutonTheme />
              <RechercheInstantanee />
            </div>
          </div>
          <div className="h-[3px] bg-gradient-to-r from-or via-or-clair to-or" />
          <PanneauMegaMenu rubrique={panneauOuvert} fermer={fermer} />
        </div>
      </nav>

      {/* Menu mobile et tablette : rubriques extensibles au toucher, avec sous-rubriques et derniers articles */}
      <AnimatePresence>
        {ouvert && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" aria-label={t.fermerMenu} className="absolute inset-0 bg-black/60" onClick={() => setOuvert(false)} />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="absolute inset-y-0 left-0 flex w-[90%] max-w-md flex-col overflow-y-auto bg-noir text-white"
            >
              <div className="flex items-center justify-between border-b border-white/10 p-4">
                <Logo clair taille="sm" href={L("/")} slogan={t.slogan} />
                <button type="button" onClick={() => setOuvert(false)} className="grid size-10 place-items-center hover:text-or" aria-label={t.fermerMenu}>
                  <X className="size-6" />
                </button>
              </div>
              <form action={L("/recherche")} className="border-b border-white/10 p-4">
                <label className="flex items-center gap-2 bg-white/10 px-3">
                  <Search className="size-4 text-white/60" aria-hidden />
                  <input name="q" placeholder={t.placeholderRecherche} aria-label={t.rechercher} className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-white/50" />
                </label>
              </form>
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-sm">
                <ChoixLangue chemin={chemin} />
                <BoutonTheme />
              </div>
              <MenuMobile navigation={navigation} rubriqueActive={rubriqueActive} actif={actif} accueilActif={reste === "/"} />
              <ReseauxSociaux className="mt-auto border-t border-white/10 p-4" />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function MenuMobile({
  navigation,
  rubriqueActive,
  actif,
  accueilActif,
}: {
  navigation: Navigation;
  rubriqueActive: (slug: string, sous: { slug: string }[]) => boolean;
  actif: (p: string) => boolean;
  accueilActif: boolean;
}) {
  const { lang, t } = useLangue();
  const L = (p: string) => lien(lang, p);
  // La rubrique de la page courante est dépliée à l'ouverture du menu.
  const [deplie, setDeplie] = useState<string | null>(() => navigation.principales.find((r) => rubriqueActive(r.slug, r.sous))?.slug ?? null);
  return (
    <div className="pb-4">
      <Link href={L("/")} className={cn("flex min-h-13 items-center border-b border-white/10 px-4 font-titre text-lg font-semibold tracking-tight hover:text-or", accueilActif && "text-or")}>
        {lang === "fr" ? "Accueil" : "Home"}
      </Link>
      {navigation.principales.map((r) => {
        const ouvert = deplie === r.slug;
        const idPanneau = `menu-${r.slug}`;
        return (
          <div key={r.slug} className="border-b border-white/10">
            <div className="flex items-stretch">
              <Link
                href={L(`/rubrique/${r.slug}`)}
                className={cn("flex min-h-13 flex-1 items-center px-4 font-titre text-lg font-semibold tracking-tight hover:text-or", rubriqueActive(r.slug, r.sous) && "text-or")}
              >
                {r.nom}
              </Link>
              <button
                type="button"
                onClick={() => setDeplie(ouvert ? null : r.slug)}
                aria-expanded={ouvert}
                aria-controls={idPanneau}
                aria-label={t.deplierRubrique(r.nom)}
                className="grid w-13 place-items-center text-white/70 hover:text-or"
              >
                <ChevronDown className={cn("size-5 transition-transform duration-200", ouvert && "rotate-180")} aria-hidden />
              </button>
            </div>
            <AnimatePresence initial={false}>
              {ouvert && (
                <motion.div
                  id={idPanneau}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden bg-white/[0.04]"
                >
                  <div className="px-4 pb-5 pt-1">
                    {r.sous.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5 pt-2" aria-label={t.sousRubriques}>
                        {r.sous.map((s) => (
                          <li key={s.slug}>
                            <Link
                              href={L(`/rubrique/${s.slug}`)}
                              className={cn("inline-flex min-h-8 items-center bg-white/10 px-2.5 text-xs font-medium hover:bg-or hover:text-noir", actif(`/rubrique/${s.slug}`) && "bg-or text-noir")}
                            >
                              {s.nom}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    {r.articles.length > 0 ? (
                      <ul className="mt-1">
                        {r.articles.slice(0, 3).map((a) => (
                          <li key={a.slug}>
                            <Link href={L(`/article/${a.slug}`)} className="group grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3 pt-3.5">
                              <div className="relative aspect-[4/3] overflow-hidden bg-white/10">
                                {a.image && (
                                  <Image src={a.image} unoptimized={!imageOptimisable(a.image)} alt="" fill sizes="72px" className="object-cover" style={{ objectPosition: positionFocale(a.point) }} />
                                )}
                              </div>
                              <span className="min-w-0">
                                <span className="line-clamp-3 text-[13px] font-semibold leading-snug group-hover:text-or">{a.titre}</span>
                                <span className="mt-0.5 block text-[11px] text-white/60">{a.date}</span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3.5 text-[13px] text-white/60">{t.rubriqueSansArticle}</p>
                    )}
                    <Link href={L(`/rubrique/${r.slug}`)} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-or hover:text-white">
                      {t.voirToutRubrique} →
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      <p className="mb-1 mt-6 px-4 font-titre text-xs uppercase tracking-[0.2em] text-or">{t.plus}</p>
      <ul className="grid grid-cols-2 px-2">
        {navigation.plus.map((p) => (
          <li key={p.href}>
            <Link href={L(p.href)} className={cn("block px-2 py-2.5 text-[15px] font-medium hover:text-or", actif(p.href) && "text-or")}>
              {p.nom}
            </Link>
          </li>
        ))}
        <li><Link href={L("/a-propos")} className="block px-2 py-2.5 text-[15px] font-medium hover:text-or">{t.aPropos}</Link></li>
        <li><Link href={L("/contact")} className="block px-2 py-2.5 text-[15px] font-medium hover:text-or">{t.contact}</Link></li>
      </ul>
    </div>
  );
}

/** Liens du menu principal : texte plus petit et « Accueil » en icône entre 1024 et 1279 px (DIWAA RESPONSIVE GUARD). */
// Pas de taille plus grande au-delà de xl : la barre est plafonnée à 1280 px (max-w-7xl), la place n'augmente plus.
const CLASSES_LIEN_NAV = "whitespace-nowrap px-1.5 font-titre text-[12px] font-semibold tracking-[0.01em] xl:px-2.5 xl:text-[13px]";

function LienNav({
  href,
  actif,
  ouvert = false,
  children,
  className,
  titre,
  onMouseEnter,
  onFocus,
  onClick,
}: {
  href: string;
  actif: boolean;
  ouvert?: boolean;
  children: React.ReactNode;
  className?: string;
  titre?: string;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  onClick?: () => void;
}) {
  return (
    <li className={cn("relative flex", className)}>
      <Link
        href={href}
        title={titre}
        aria-current={actif ? "page" : undefined}
        onMouseEnter={onMouseEnter}
        onFocus={onFocus}
        onClick={onClick}
        className={cn("flex items-center whitespace-nowrap transition-colors duration-200 hover:text-or", CLASSES_LIEN_NAV, (actif || ouvert) && "text-or")}
      >
        {children}
      </Link>
      {actif && <motion.span layoutId="nav-actif" className="absolute inset-x-1.5 bottom-0 h-[3px] bg-or xl:inset-x-2.5" />}
      {!actif && ouvert && <span className="absolute inset-x-1.5 bottom-0 h-[3px] bg-or/60 xl:inset-x-2.5" />}
    </li>
  );
}
