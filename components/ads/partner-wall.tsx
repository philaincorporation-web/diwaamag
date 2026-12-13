"use client";
// HP-10 — Mur des partenaires : logos fixes (200 × 80, 160 × 64 sur mobile), en bande qui défile :
// une seule sur tablette et ordinateur, deux en sens opposés sur téléphone. Logos en couleurs d'origine, sans effet au
// survol. Les campagnes SPONSORS du back-office passent en premier, puis les partenaires fixes
// (config/partenaires.ts) qui n'ont pas déjà une campagne. Sans aucun logo : `repli`.

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PartenaireFixe } from "@/config/partenaires";
import { lien } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { useLangue } from "@/components/i18n/contexte";
import type { PubliciteAffichee } from "@/lib/data";
import { SponsoredLabel } from "@/components/ads/sponsored-label";
import { enCours, texteAlt, useImpression, useTirage } from "@/components/ads/use-pub";

type ElementMur = { cle: string; rendu: (copie: boolean) => React.ReactNode };

/**
 * Bande défilante (téléphone) : la liste est répétée deux fois et glisse de la moitié de sa largeur,
 * pour une boucle sans saut. Pause au toucher ; immobile (et défilable au doigt) si l'utilisateur
 * a demandé de réduire les animations.
 */
function Bande({ elements, sens, large = false }: { elements: ElementMur[]; sens: "gauche" | "droite"; large?: boolean }) {
  const espace = large ? "mr-12" : "mr-4";
  return (
    <div className="bande-partenaires overflow-hidden motion-reduce:overflow-x-auto">
      <ul
        className="bande-partenaires-piste flex w-max items-center"
        data-sens={sens}
        style={{ animationDuration: `${Math.max(20, elements.length * (large ? 5 : 4))}s` }}
      >
        {[false, true].map((copie) =>
          elements.map((e) => (
            <li key={`${e.cle}${copie ? "-copie" : ""}`} className={copie ? `${espace} shrink-0 motion-reduce:hidden` : `${espace} shrink-0`}>
              {e.rendu(copie)}
            </li>
          )),
        )}
      </ul>
    </div>
  );
}

const CASE = "grid h-16 w-40 place-items-center md:h-20 md:w-[200px]";

export function PartnerWall({
  partners,
  fixes = [],
  repli = null,
}: {
  partners: PubliciteAffichee[];
  fixes?: PartenaireFixe[];
  repli?: React.ReactNode;
}) {
  const { lang, t: d } = useLangue();
  const t = useTirage();
  const visibles = t ? partners.filter((p) => enCours(p, t.maintenant)) : partners;
  const ref = useImpression<HTMLElement>(t ? visibles.map((p) => p.id) : []);
  // Un partenaire présent à la fois en campagne et dans la liste fixe n'apparaît qu'une fois.
  const annonceurs = visibles.map((p) => cle(p.annonceur)).filter(Boolean);
  const fixesSeuls = fixes.filter((f) => !annonceurs.some((a) => a.includes(cle(f.nom)) || cle(f.nom).includes(a)));
  if (!visibles.length && !fixesSeuls.length) return repli ? <>{repli}</> : null;
  // `copie` : doublon d'une bande défilante, masqué aux lecteurs d'écran et hors tabulation.
  const elements: ElementMur[] = [
    ...visibles.map((p) => ({
      cle: p.id,
      rendu: (copie: boolean) => (
        <a
          href={`/api/pub/${p.id}/clic`}
          target="_blank"
          rel="sponsored noopener noreferrer"
          title={p.annonceur}
          {...(copie && { "aria-hidden": true, tabIndex: -1 })}
          className={`${CASE} focus-visible:outline-2 focus-visible:outline-or`}
        >
          <Image
            src={p.imageUrl}
            unoptimized={!imageOptimisable(p.imageUrl)}
            alt={copie ? "" : texteAlt(p, lang) || p.annonceur}
            width={400}
            height={160}
            sizes="200px"
            loading="lazy"
            className="max-h-full w-auto max-w-full object-contain"
          />
        </a>
      ),
    })),
    ...fixesSeuls.map((p) => ({ cle: p.logo, rendu: (copie: boolean) => <LogoFixe p={p} copie={copie} /> })),
  ];
  return (
    <section ref={ref} aria-label={d.nosPartenaires} className="encart border-t border-ligne bg-fond">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="font-titre text-sm uppercase tracking-[0.2em] text-encre">{d.nosPartenaires}</h2>
          {visibles.length ? (
            <SponsoredLabel lang={lang} />
          ) : (
            <Link href={lien(lang, "/annonceurs")} className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-or-fonce hover:text-encre">
              {d.devenirPartenaire} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        {/* Ordinateur et tablette : une bande qui défile, bords estompés ; pause au survol. */}
        <div className="hidden [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)] md:block">
          <Bande sens="gauche" elements={elements} large />
        </div>
        {/* Téléphone : deux bandes qui défilent en sens opposés (une seule s'il y a peu de logos). */}
        <div className="-mx-4 space-y-3 md:hidden">
          {(elements.length < 4 ? [elements] : [elements.filter((_, i) => i % 2 === 0), elements.filter((_, i) => i % 2 === 1)]).map((rang, n) => (
            <Bande key={n} sens={n === 0 ? "gauche" : "droite"} elements={rang} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** Logo en couleurs d'origine ; en mode sombre, posé sur une pastille claire pour garder les textes sombres lisibles. */
function LogoFixe({ p, copie = false }: { p: PartenaireFixe; copie?: boolean }) {
  const logo = (
    <span className="relative block size-full">
      <Image src={p.logo} alt={copie ? "" : p.nom} title={p.nom} fill sizes="200px" loading="lazy" className="object-contain" />
    </span>
  );
  const cadre = `${CASE} p-1.5 dark:rounded-sm dark:bg-white`;
  return p.lien ? (
    <a href={p.lien} target="_blank" rel="noopener" {...(copie && { "aria-hidden": true, tabIndex: -1 })} className={`${cadre} focus-visible:outline-2 focus-visible:outline-or`}>
      {logo}
    </a>
  ) : (
    <span className={cadre} aria-hidden={copie || undefined}>{logo}</span>
  );
}

/** Nom simplifié pour repérer un même partenaire (« Mairie de Libreville » = « MAIRIE DE LIBREVILLE »). */
const cle = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
