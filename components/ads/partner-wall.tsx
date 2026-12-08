"use client";
// HP-10 — Mur des partenaires : logos fixes (200 × 80, 160 × 64 sur mobile), grille centrée sur
// tablette et ordinateur, défilement horizontal sur mobile. Logos en couleurs d'origine, sans effet au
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
        <ul className="-mx-4 flex snap-x snap-mandatory items-center gap-6 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:justify-center md:gap-x-10 md:gap-y-6 md:overflow-visible md:px-0 md:pb-0">
          {visibles.map((p) => (
            <li key={p.id} className="shrink-0 snap-start">
              <a
                href={`/api/pub/${p.id}/clic`}
                target="_blank"
                rel="sponsored noopener noreferrer"
                title={p.annonceur}
                className={`${CASE} focus-visible:outline-2 focus-visible:outline-or`}
              >
                <Image
                  src={p.imageUrl}
                  unoptimized={!imageOptimisable(p.imageUrl)}
                  alt={texteAlt(p, lang) || p.annonceur}
                  width={400}
                  height={160}
                  sizes="200px"
                  loading="lazy"
                  className="max-h-full w-auto max-w-full object-contain"
                />
              </a>
            </li>
          ))}
          {fixesSeuls.map((p) => (
            <li key={p.logo} className="shrink-0 snap-start">
              <LogoFixe p={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Logo en couleurs d'origine ; en mode sombre, posé sur une pastille claire pour garder les textes sombres lisibles. */
function LogoFixe({ p }: { p: PartenaireFixe }) {
  const logo = (
    <span className="relative block size-full">
      <Image src={p.logo} alt={p.nom} title={p.nom} fill sizes="200px" loading="lazy" className="object-contain" />
    </span>
  );
  const cadre = `${CASE} p-1.5 dark:rounded-sm dark:bg-white`;
  return p.lien ? (
    <a href={p.lien} target="_blank" rel="noopener" className={`${cadre} focus-visible:outline-2 focus-visible:outline-or`}>
      {logo}
    </a>
  ) : (
    <span className={cadre}>{logo}</span>
  );
}

/** Nom simplifié pour repérer un même partenaire (« Mairie de Libreville » = « MAIRIE DE LIBREVILLE »). */
const cle = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
