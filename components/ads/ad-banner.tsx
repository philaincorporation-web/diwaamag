"use client";
// Un encart affichant la `decalage`-ième campagne de l'emplacement dans l'ordre de diffusion (priorité),
// ou la campagne `epinglee` choisie par la rédaction (ART-02), si elle est en cours.
// Sans campagne (ou si l'image ne se charge pas), la campagne interne `repli` prend la place.

import { useState } from "react";
import { cn } from "@/lib/cn";
import { useLangue } from "@/components/i18n/contexte";
import type { PubliciteAffichee } from "@/lib/data";
import { CADRES, LARGEURS, type FormeEncart } from "@/components/ads/cadres";
import { Creation } from "@/components/ads/creation";
import { SponsoredLabel } from "@/components/ads/sponsored-label";
import { choisir, enCours, texteAlt, useImpression, useTirage } from "@/components/ads/use-pub";

export function AdBanner({
  pubs,
  forme,
  decalage = 0,
  epinglee = null,
  exclure,
  repli = null,
  className,
}: {
  pubs: PubliciteAffichee[];
  forme: FormeEncart;
  decalage?: number;
  /** Campagne imposée pour cet encart (choix de la rédaction dans l'article). */
  epinglee?: string | null;
  /** Campagnes déjà imposées ailleurs sur la page : écartées du choix automatique. */
  exclure?: string[];
  repli?: React.ReactNode;
  className?: string;
}) {
  const { lang } = useLangue();
  const t = useTirage();
  const [erreur, setErreur] = useState<string | null>(null);
  const imposee = t && epinglee ? (pubs.find((p) => p.id === epinglee && enCours(p, t.maintenant)) ?? null) : null;
  const tiree = t ? (imposee ?? choisir(exclure?.length ? pubs.filter((p) => !exclure.includes(p.id)) : pubs, t.hasard, t.maintenant, decalage)) : null;
  const pub = tiree && tiree.id !== erreur ? tiree : null;
  const ref = useImpression(pub ? [pub.id] : []);
  // Bannières et billboards en image : toute la largeur, hauteur selon la création (pas de cadre fixe).
  const naturel = Boolean(pub) && (forme === "banner" || forme === "billboard") && !/\.(mp4|webm)(\?.*)?$/i.test(pub!.imageUrl);

  // Avant le tirage (rendu serveur, hydratation) : cadre réservé, sans contenu.
  if (!t) {
    return (
      <div aria-hidden className={className}>
        <span className="block h-[10px]" />
        <div className={cn(CADRES[forme], "mt-1.5 bg-fond-2")} />
      </div>
    );
  }
  if (!pub) return repli ? <>{repli}</> : null;

  return (
    <aside ref={ref} aria-label={texteAlt(pub, lang)} className={cn("encart", naturel && "pb-4", className)}>
      <div className={cn(LARGEURS[forme], "mb-1.5 flex justify-end")}>
        <SponsoredLabel lang={lang} />
      </div>
      <a
        href={`/api/pub/${pub.id}/clic`}
        target="_blank"
        rel="sponsored noopener noreferrer"
        title={pub.annonceur}
        className={cn(
          naturel ? LARGEURS[forme] : CADRES[forme],
          "group block overflow-hidden bg-fond-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-or",
        )}
      >
        <Creation pub={pub} forme={forme} lang={lang} naturel={naturel} onErreur={() => setErreur(pub.id)} />
      </a>
    </aside>
  );
}
