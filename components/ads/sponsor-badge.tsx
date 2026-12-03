// Mention « présenté(e) par » / « offerte par » + logo du sponsor (HP-03, HP-06, HP-08, HP-09, RUB-01).
// Composant de présentation, sans état : utilisé tel quel pour un sponsor fixe (fiche rubrique) et par
// BadgeParrainage pour une campagne du back-office. Logo 120 × 40 (100 × 34 sur mobile).
import Image from "next/image";
import { cn } from "@/lib/cn";
import { dico, type Langue } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";

export type Sponsor = { nom: string; logoUrl?: string | null; lien?: string | null; alt?: string };
/** presentee : « présentée par » · presente : « présenté par » · offerte : « offerte par » · rubrique : « Rubrique présentée par ». */
export type Formulation = "presentee" | "presente" | "offerte" | "rubrique";
/** Fond sur lequel le badge est posé. */
export type TonBadge = "clair" | "sombre" | "or";

const TONS: Record<TonBadge, string> = {
  clair: "text-texte-doux",
  sombre: "text-white/70",
  or: "text-noir/70",
};

export function SponsorBadge({
  sponsor,
  wording = "presentee",
  lang,
  ton = "clair",
  bandeau = false,
  ref,
  className,
}: {
  sponsor: Sponsor;
  wording?: Formulation;
  lang: Langue;
  ton?: TonBadge;
  /** Bandeau pleine largeur sous l'en-tête d'une page rubrique (RUB-01). */
  bandeau?: boolean;
  ref?: React.Ref<HTMLSpanElement>;
  className?: string;
}) {
  const t = dico(lang);
  const mention = { presentee: t.presenteePar, presente: t.presentePar, offerte: t.offertePar, rubrique: t.rubriquePresenteePar }[wording];
  const logo = sponsor.logoUrl ? (
    <Image
      src={sponsor.logoUrl}
      unoptimized={!imageOptimisable(sponsor.logoUrl)}
      alt={sponsor.alt || sponsor.nom}
      width={240}
      height={80}
      sizes="120px"
      className="h-[34px] w-auto max-w-[100px] object-contain md:h-10 md:max-w-[120px]"
    />
  ) : null;
  const contenu = (
    <>
      {logo}
      {(!logo || bandeau) && <strong className={cn("font-semibold", bandeau && "text-encre")}>{sponsor.nom}</strong>}
    </>
  );
  const lien = sponsor.lien && (sponsor.lien.startsWith("/api/pub/") || /^https?:\/\//i.test(sponsor.lien)) ? sponsor.lien : null;
  const badge = (
    <span ref={ref} className={cn("encart inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", TONS[ton], !bandeau && className)}>
      <span className="font-titre uppercase tracking-[0.16em]">{mention}</span>
      {lien ? (
        <a href={lien} target="_blank" rel="sponsored noopener noreferrer" className="inline-flex items-center gap-3 hover:opacity-80">
          {contenu}
        </a>
      ) : (
        <span className="inline-flex items-center gap-3">{contenu}</span>
      )}
    </span>
  );
  if (!bandeau) return badge;
  return (
    <div className={cn("border-b border-ligne bg-fond-2", className)}>
      <div className="mx-auto flex max-w-7xl items-center px-4 py-3">{badge}</div>
    </div>
  );
}
