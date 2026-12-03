"use client";
// Parrainage d'un bloc vendu dans le back-office (emplacement PARRAINAGE) : la campagne est choisie dans
// le navigateur (dates, poids), son affichage est compté (50 % visible pendant 1 s) et le clic passe par
// /api/pub/<id>/clic. Avant le tirage, ou sans campagne en cours, `repli` est affiché (sponsor fixe de la
// rubrique, ou rien).

import { useLangue } from "@/components/i18n/contexte";
import type { PubliciteAffichee } from "@/lib/data";
import { SponsorBadge, type Formulation, type TonBadge } from "@/components/ads/sponsor-badge";
import { choisir, texteAlt, useImpression, useTirage } from "@/components/ads/use-pub";

export function BadgeParrainage({
  pubs,
  wording,
  ton,
  bandeau,
  className,
  repli = null,
}: {
  pubs: PubliciteAffichee[];
  wording?: Formulation;
  ton?: TonBadge;
  bandeau?: boolean;
  className?: string;
  repli?: React.ReactNode;
}) {
  const { lang } = useLangue();
  const t = useTirage();
  const pub = t ? choisir(pubs, t.hasard, t.maintenant) : null;
  const ref = useImpression<HTMLSpanElement>(pub ? [pub.id] : []);
  if (!pub) return <>{repli}</>;
  return (
    <SponsorBadge
      ref={ref}
      sponsor={{ nom: pub.annonceur, logoUrl: pub.imageUrl, lien: `/api/pub/${pub.id}/clic`, alt: texteAlt(pub, lang) }}
      wording={wording}
      ton={ton}
      bandeau={bandeau}
      lang={lang}
      className={className}
    />
  );
}
