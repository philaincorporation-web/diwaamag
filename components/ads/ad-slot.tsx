// AdSlot — point d'insertion d'un emplacement publicitaire (composant serveur).
// Lit la configuration (config/ads.config.ts) et les campagnes en cache, filtre selon la langue de la page,
// réserve l'espace du format, masque l'encart sur les appareils sans format, et prévoit la campagne
// interne de repli. Le choix de la campagne se fait dans le navigateur : les pages restent en cache.
import { adSlots, type CodeEmplacement, type ConfigEmplacement } from "@/config/ads.config";
import { getPublicites, type PubliciteAffichee } from "@/lib/data";
import type { Langue } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { Banniere, SlideAwards } from "@/components/site/banniere";
import { classesVisibilite, type FormeEncart } from "@/components/ads/cadres";
import { AdBanner } from "@/components/ads/ad-banner";
import { AdCarousel } from "@/components/ads/ad-carousel";
import { PartnerWall } from "@/components/ads/partner-wall";
import { BadgeParrainage } from "@/components/ads/badge-parrainage";
import { SponsorBadge, type Formulation, type Sponsor, type TonBadge } from "@/components/ads/sponsor-badge";
import { BandeauPartenaires, HouseAd, maisonsDisponibles } from "@/components/ads/house-ads";

const pourLangue = (pubs: PubliciteAffichee[], lang: Langue) => pubs.filter((p) => p.langue === "TOUTES" || p.langue === (lang === "fr" ? "FR" : "EN"));

const FORMES: Partial<Record<ConfigEmplacement["type"], Exclude<FormeEncart, "billboard">>> = { banner: "banner", rectangle: "rectangle", halfpage: "halfpage" };
// HP-04 et ART-03 n'ont pas de campagne interne : sans annonceur, la colonne reste telle quelle.

export async function AdSlot({
  code,
  lang,
  decalage = 0,
  cible,
  className,
}: {
  code: CodeEmplacement;
  lang: Langue;
  /** Différencie plusieurs encarts du même emplacement sur une page (campagne et repli différents). */
  decalage?: number;
  /** RUB-02 : rubrique de la page (« rubrique:<slug> »). */
  cible?: string;
  className?: string;
}) {
  const conf: ConfigEmplacement = adSlots[code];
  if (!conf.emplacement || conf.type === "sponsor") return null; // parrainages : <SponsorSlot>
  const toutes = await getPublicites();
  let pubs = pourLangue(toutes[conf.emplacement], lang);
  const visibilite = classesVisibilite(conf.formats);

  if (conf.emplacement === "RUBRIQUE_LISTE") {
    // Exclusivité : une rubrique parrainée n'affiche que les bannières qui la ciblent (celles de son sponsor).
    const ciblees = pubs.filter((p) => p.cible === cible);
    const parrainee = toutes.PARRAINAGE.some((p) => p.cible === cible);
    pubs = ciblees.length || parrainee ? ciblees : pubs.filter((p) => !p.cible);
  }

  if (conf.type === "logos") {
    const repli = maisonsDisponibles(conf.maisons).length ? <BandeauPartenaires lang={lang} /> : null;
    return pubs.length ? <PartnerWall partners={pubs} repli={repli} /> : repli;
  }

  if (conf.type === "carousel") {
    // Sans annonceur, le visuel Awards garde son format d'origine ; avec annonceurs, il devient la
    // première diapositive du billboard.
    if (!pubs.length) return <Banniere lang={lang} />;
    return (
      <AdCarousel
        pubs={pubs}
        maison={<SlideAwards lang={lang} />}
        interval={conf.interval}
        maxItems={conf.maxItems}
        className={cn("mx-auto w-full max-w-7xl px-4 pt-4", visibilite, className)}
      />
    );
  }

  const forme = FORMES[conf.type] ?? "banner";
  const maisons = maisonsDisponibles(conf.maisons);
  const maison = maisons.length ? maisons[decalage % maisons.length] : null;
  const repli = maison ? <HouseAd maison={maison} forme={forme} lang={lang} className={cn(visibilite, className)} /> : null;
  if (!pubs.length) return repli;
  return <AdBanner pubs={pubs} forme={forme} decalage={decalage} repli={repli} className={cn(visibilite, className)} />;
}

/**
 * SponsorSlot — mention « présenté par » d'un bloc (HP-03, HP-06, HP-08, HP-09, RUB-01).
 * Campagne PARRAINAGE du back-office ciblant ce bloc ; à défaut, sponsor fixe saisi sur la rubrique ;
 * sinon rien (pas de campagne interne pour un parrainage).
 */
export async function SponsorSlot({
  code,
  cible,
  lang,
  wording,
  ton,
  bandeau,
  fixe,
  className,
}: {
  code: Extract<CodeEmplacement, "HP-03" | "HP-06" | "HP-08" | "HP-09" | "RUB-01">;
  cible: string;
  lang: Langue;
  wording?: Formulation;
  ton?: TonBadge;
  bandeau?: boolean;
  /** Sponsor saisi sur la fiche de la rubrique (back-office › Rubriques). */
  fixe?: Sponsor | null;
  className?: string;
}) {
  const conf: ConfigEmplacement = adSlots[code];
  const repli = fixe ? <SponsorBadge sponsor={fixe} wording={wording} ton={ton} bandeau={bandeau} lang={lang} className={className} /> : null;
  if (conf.emplacement !== "PARRAINAGE") return repli;
  const pubs = pourLangue((await getPublicites()).PARRAINAGE, lang).filter((p) => p.cible === cible);
  if (!pubs.length) return repli;
  return <BadgeParrainage pubs={pubs} wording={wording} ton={ton} bandeau={bandeau} className={className} repli={repli} />;
}
