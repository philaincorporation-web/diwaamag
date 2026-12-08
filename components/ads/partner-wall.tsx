"use client";
// HP-10 — Mur des partenaires : logos fixes (200 × 80, 160 × 64 sur mobile), grille centrée sur
// tablette et ordinateur, défilement horizontal sur mobile. Logos toujours monochromes, sans effet au
// survol. Les campagnes SPONSORS du back-office passent en premier, puis les partenaires fixes
// (config/partenaires.ts). Sans aucun logo : `repli`.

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
  if (!visibles.length && !fixes.length) return repli ? <>{repli}</> : null;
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
                  className="max-h-full w-auto max-w-full object-contain opacity-80 mix-blend-multiply grayscale dark:opacity-90 dark:mix-blend-normal dark:invert"
                />
              </a>
            </li>
          ))}
          {fixes.map((p) => (
            <li key={p.logo} className="shrink-0 snap-start">
              <LogoFixe p={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Logo monochrome : le PNG sert de masque et prend la couleur d'encre du thème. */
function LogoFixe({ p }: { p: PartenaireFixe }) {
  const logo = (
    <span
      role="img"
      aria-label={p.nom}
      title={p.nom}
      className="block size-full bg-encre/75"
      style={{
        maskImage: `url("${p.logo}")`,
        WebkitMaskImage: `url("${p.logo}")`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
  return p.lien ? (
    <a href={p.lien} target="_blank" rel="noopener" className={`${CASE} p-1 focus-visible:outline-2 focus-visible:outline-or`}>
      {logo}
    </a>
  ) : (
    <span className={`${CASE} p-1`}>{logo}</span>
  );
}
