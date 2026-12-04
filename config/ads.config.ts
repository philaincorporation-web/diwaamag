// Configuration centralisée des encarts publicitaires (cahier des charges « encarts publicitaires », §5 et §7.2).
// Un emplacement = un code (HP-xx, ART-xx, RUB-xx), un emplacement en base (EmplacementPub), des formats
// par appareil (absent = non rendu sur cet appareil) et une phase de déploiement.
// Points de rupture : ceux du site (Tailwind md = 768 px, lg = 1024 px), identiques au cahier.

import type { EmplacementPublicite } from "@/lib/data";

export const breakpoints = { tablet: 768, desktop: 1024 } as const;

export type Appareil = "desktop" | "tablet" | "mobile";
export type FormatPub = { w: number; h: number; fluid?: boolean };
export type TypeEmplacement = "carousel" | "banner" | "rectangle" | "halfpage" | "logos" | "sponsor";
export type EmplacementBase = EmplacementPublicite;

/** Campagne interne affichée quand l'emplacement n'est pas vendu (jamais de cadre vide). */
export type CampagneMaison = "digiewomen-awards" | "devenir-partenaire" | "newsletter" | "whatsapp";

export type ConfigEmplacement = {
  libelle: string;
  page: "toutes" | "accueil" | "article" | "rubrique";
  type: TypeEmplacement;
  /** Emplacement en base ; null = pas encore créé (phase 3). */
  emplacement: EmplacementBase | null;
  formats: Partial<Record<Appareil, FormatPub>>;
  phase: 1 | 2 | 3;
  interval?: number;
  maxItems?: number;
  houseAd?: CampagneMaison;
  /** Campagnes internes de repli, tirées au hasard. */
  maisons?: CampagneMaison[];
  mobileOrder?: string;
};

const BANNIERE: ConfigEmplacement["formats"] = {
  desktop: { w: 728, h: 90 }, // 970 × 90 accepté ; fichier source 1456 × 180
  tablet: { w: 728, h: 90 },
  mobile: { w: 320, h: 100, fluid: true }, // fichier source 640 × 200
};
const RECTANGLE: ConfigEmplacement["formats"] = {
  desktop: { w: 300, h: 250 },
  tablet: { w: 300, h: 250 },
  mobile: { w: 300, h: 250, fluid: true },
};

export const adSlots = {
  // ── Page d'accueil ───────────────────────────────────────────────────────────────────────
  "HP-01": {
    libelle: "Billboard premium (sous la navigation, toutes les pages)",
    page: "toutes",
    type: "carousel",
    emplacement: "HAUT_PAGE",
    interval: 7000,
    maxItems: 3,
    formats: { desktop: { w: 970, h: 250 }, tablet: { w: 728, h: 180 }, mobile: { w: 320, h: 100, fluid: true } },
    houseAd: "digiewomen-awards",
    phase: 1,
  },
  "HP-02": {
    libelle: "Rectangle latéral",
    page: "accueil",
    type: "rectangle",
    emplacement: "BARRE_LATERALE",
    formats: RECTANGLE,
    // La newsletter et WhatsApp ont déjà leur bloc juste en dessous dans la colonne latérale.
    maisons: ["devenir-partenaire"],
    mobileOrder: "after-latest-3",
    phase: 1,
  },
  "HP-03": { libelle: "Météo présentée par (cible « meteo »)", page: "accueil", type: "sponsor", emplacement: "PARRAINAGE", formats: { desktop: { w: 120, h: 40 }, tablet: { w: 120, h: 40 }, mobile: { w: 100, h: 34 } }, phase: 2 },
  "HP-04": { libelle: "Half-page latéral", page: "accueil", type: "halfpage", emplacement: "DEMI_PAGE", formats: { desktop: { w: 300, h: 600 } }, phase: 2 },
  "HP-05": {
    libelle: "Bannière inter-sections 1",
    page: "accueil",
    type: "banner",
    emplacement: "ACCUEIL",
    formats: BANNIERE,
    maisons: ["newsletter"],
    phase: 1,
  },
  "HP-06": { libelle: "Sponsor de rubrique sur l'accueil (Femmes du numérique, Innovation)", page: "accueil", type: "sponsor", emplacement: "PARRAINAGE", formats: { desktop: { w: 120, h: 40 }, tablet: { w: 120, h: 40 }, mobile: { w: 100, h: 34 } }, phase: 2 },
  // 2e bannière d'accueil (emplacement ACCUEIL, décalage 1), entre « Femmes du numérique » et « Innovation ».
  // Ordinateur et tablette uniquement (densité mobile).
  "HP-07": {
    libelle: "Bannière inter-sections 2",
    page: "accueil",
    type: "banner",
    emplacement: "ACCUEIL",
    formats: { desktop: BANNIERE.desktop, tablet: BANNIERE.tablet },
    phase: 2,
  },
  "HP-08": { libelle: "Espace vidéo présenté par (cible « videos »)", page: "accueil", type: "sponsor", emplacement: "PARRAINAGE", formats: { desktop: { w: 120, h: 40 }, tablet: { w: 120, h: 40 }, mobile: { w: 100, h: 34 } }, phase: 2 },
  "HP-09": { libelle: "Newsletter offerte par (cible « newsletter »)", page: "accueil", type: "sponsor", emplacement: "PARRAINAGE", formats: { desktop: { w: 120, h: 40 }, tablet: { w: 120, h: 40 }, mobile: { w: 100, h: 34 } }, phase: 2 },
  "HP-10": {
    libelle: "Mur des partenaires",
    page: "toutes",
    type: "logos",
    emplacement: "SPONSORS",
    formats: { desktop: { w: 200, h: 80 }, tablet: { w: 200, h: 80 }, mobile: { w: 160, h: 64 } },
    maisons: ["devenir-partenaire"],
    phase: 1,
  },

  // ── Articles ─────────────────────────────────────────────────────────────────────────────
  // ART-01 : emplacement « avant le texte » déjà en service, conservé (format bannière standard).
  "ART-01": { libelle: "Bannière d'ouverture", page: "article", type: "banner", emplacement: "ARTICLE_HAUT", formats: BANNIERE, phase: 2 },
  "ART-02": {
    libelle: "Bannières de transition dans le texte (au moins 3 ; placées par la rédaction, sinon réparties automatiquement)",
    page: "article",
    type: "banner",
    emplacement: "ARTICLE_MILIEU",
    formats: BANNIERE,
    // Une campagne interne par transition non vendue (1re, 2e), puis rien. « Devenir partenaire » est
    // déjà le repli du bandeau de fin d'article (ART-04).
    maisons: ["newsletter", "whatsapp"],
    phase: 1,
  },
  "ART-03": { libelle: "Colonne latérale sticky", page: "article", type: "halfpage", emplacement: "DEMI_PAGE", formats: { desktop: { w: 300, h: 600 } }, phase: 2 },
  "ART-04": {
    libelle: "Bandeau de fin d'article",
    page: "article",
    type: "banner",
    emplacement: "ARTICLE_BAS",
    formats: BANNIERE,
    maisons: ["devenir-partenaire"],
    phase: 1,
  },

  // ── Colonne publicitaire (accueil, rubriques, articles) ───────────────────────────────────
  // Sur ordinateur, pavés 300 × 250 empilés par ordre de priorité, puis le half-page qui suit la lecture
  // (<ColonnePub>). Sur téléphone et tablette, les mêmes pavés sont répartis dans le contenu (COL-01).
  "COL-01": {
    libelle: "Pavé de la colonne publicitaire, dans le contenu sur téléphone et tablette",
    page: "toutes",
    type: "rectangle",
    emplacement: "BARRE_LATERALE",
    formats: { tablet: RECTANGLE.tablet, mobile: RECTANGLE.mobile },
    phase: 1,
  },

  // ── Rubriques ────────────────────────────────────────────────────────────────────────────
  "RUB-01": { libelle: "Bandeau sponsor de rubrique (cible « rubrique:<slug> »)", page: "rubrique", type: "sponsor", emplacement: "PARRAINAGE", formats: { desktop: { w: 120, h: 40 }, tablet: { w: 120, h: 40 }, mobile: { w: 100, h: 34 } }, phase: 2 },
  "RUB-02": {
    libelle: "Bannière dans la liste (après le 6e article ; exclusivité du sponsor de la rubrique)",
    page: "rubrique",
    type: "banner",
    emplacement: "RUBRIQUE_LISTE",
    formats: BANNIERE,
    maisons: ["newsletter"],
    phase: 2,
  },
} satisfies Record<string, ConfigEmplacement>;

export type CodeEmplacement = keyof typeof adSlots;

/** Colonne publicitaire : nombre maximal de pavés 300 × 250 empilés (ordinateur). */
export const colonnePub = { pavesMax: 8 } as const;

/** Densité maximale d'encarts display visibles sur la page d'accueil. */
export const densite = { desktop: 4, mobile: 3 } as const;
