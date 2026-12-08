// Emplacements publicitaires du back-office : libellés, codes du cahier des charges et formats standards
// (module neutre, serveur et client). Les dimensions sont celles des fichiers à fournir (@2x).
// La position et les formats d'affichage sur le site sont dans config/ads.config.ts.

/** Ciblage d'une campagne : aucun, obligatoire (parrainage d'un bloc) ou facultatif (bannière des rubriques). */
export type CiblagePub = "aucun" | "obligatoire" | "rubrique";

export const EMPLACEMENTS_PUB = {
  HAUT_PAGE: {
    libelle: "HP-01 · Billboard haut de page (toutes les pages)",
    format: "ordinateur et tablette 2500 × 515 px (affiché jusqu'à 1248 × 257) + téléphone 1200 × 300 px (affiché ≈ 330 × 82 à 400 × 100)",
    fichier: "2500 × 515 px (affiché jusqu'à 1248 × 257 sur ordinateur et tablette)",
    fichierMobile: "1200 × 300 px, affiché sur téléphone (≈ 330 × 82 à 400 × 100)",
    mobile: true,
    ciblage: "aucun",
  },
  ACCUEIL: {
    libelle: "HP-05 / HP-07 · Bannières de l'accueil, entre les sections",
    format: "ordinateur 1456 × 180 px (affiché 728 × 90) + téléphone 960 × 300 px (640 × 200 accepté)",
    fichier: "1456 × 180 px (affiché 728 × 90 sur ordinateur et tablette)",
    fichierMobile: "960 × 300 px (640 × 200 accepté), affiché sur téléphone",
    mobile: true,
    ciblage: "aucun",
  },
  BARRE_LATERALE: {
    libelle: "COL-01 · Colonne publicitaire, pavé (accueil, rubriques, articles ; dans le contenu sur téléphone)",
    format: "600 × 500 px (affiché 300 × 250)",
    fichier: "600 × 500 px (affiché 300 × 250 ; même fichier sur téléphone)",
    fichierMobile: null,
    mobile: false,
    ciblage: "aucun",
  },
  DEMI_PAGE: {
    libelle: "HP-04 / ART-03 · Half-page en bas de la colonne publicitaire (ordinateur)",
    format: "600 × 1200 px (affiché 300 × 600)",
    fichier: "600 × 1200 px (affiché 300 × 600, ordinateur uniquement)",
    fichierMobile: null,
    mobile: false,
    ciblage: "aucun",
  },
  PARRAINAGE: {
    libelle: "HP-03 / 06 / 08 / 09 · RUB-01 · Parrainage d'un bloc (logo « présenté par »)",
    format: "logo PNG transparent, 240 × 80 px (affiché 120 × 40)",
    fichier: "logo PNG transparent 240 × 80 px (affiché 120 × 40)",
    fichierMobile: null,
    mobile: false,
    ciblage: "obligatoire",
  },
  ARTICLE_HAUT: {
    libelle: "ART-01 · Article, avant le texte",
    format: "ordinateur 1456 × 180 px (affiché 728 × 90) + téléphone 960 × 300 px (640 × 200 accepté)",
    fichier: "1456 × 180 px (affiché 728 × 90 sur ordinateur et tablette)",
    fichierMobile: "960 × 300 px (640 × 200 accepté), affiché sur téléphone",
    mobile: true,
    ciblage: "aucun",
  },
  ARTICLE_MILIEU: {
    libelle: "ART-02 · Article, bannières de transition dans le texte (au moins 3 par article)",
    format: "ordinateur 1456 × 180 px (affiché 728 × 90) + téléphone 960 × 300 px (640 × 200 accepté)",
    fichier: "1456 × 180 px (affiché 728 × 90 sur ordinateur et tablette)",
    fichierMobile: "960 × 300 px (640 × 200 accepté), affiché sur téléphone",
    mobile: true,
    ciblage: "aucun",
  },
  ARTICLE_BAS: {
    libelle: "ART-04 · Article, bandeau de fin",
    format: "ordinateur 1456 × 180 px (affiché 728 × 90) + téléphone 960 × 300 px (640 × 200 accepté)",
    fichier: "1456 × 180 px (affiché 728 × 90 sur ordinateur et tablette)",
    fichierMobile: "960 × 300 px (640 × 200 accepté), affiché sur téléphone",
    mobile: true,
    ciblage: "aucun",
  },
  RUBRIQUE_LISTE: {
    libelle: "RUB-02 · Rubriques, bannière après le 6e article",
    format: "ordinateur 1456 × 180 px (affiché 728 × 90) + téléphone 960 × 300 px (640 × 200 accepté)",
    fichier: "1456 × 180 px (affiché 728 × 90 sur ordinateur et tablette)",
    fichierMobile: "960 × 300 px (640 × 200 accepté), affiché sur téléphone",
    mobile: true,
    ciblage: "rubrique",
  },
  SPONSORS: {
    libelle: "HP-10 · Mur des partenaires (logo)",
    format: "logo PNG transparent, 400 × 160 px",
    fichier: "logo PNG transparent 400 × 160 px (affiché 200 × 80)",
    fichierMobile: null,
    mobile: false,
    ciblage: "aucun",
  },
  NEWSLETTER: {
    libelle: "Newsletter (en tête de la lettre)",
    format: "1200 × 300 px (affiché 600 × 150)",
    fichier: "1200 × 300 px (affiché 600 × 150 dans l'e-mail)",
    fichierMobile: null,
    mobile: false,
    ciblage: "aucun",
  },
} as const satisfies Record<string, { libelle: string; format: string; fichier: string; fichierMobile: string | null; mobile: boolean; ciblage: CiblagePub }>;
export type CleEmplacement = keyof typeof EMPLACEMENTS_PUB;

/** Blocs parrainables hors rubriques (cible d'un PARRAINAGE). Les rubriques s'écrivent « rubrique:<slug> ». */
export const CIBLES_BLOCS = {
  meteo: "HP-03 · Météo (accueil)",
  videos: "HP-08 · Espace vidéo (accueil)",
  newsletter: "HP-09 · Newsletter (accueil), « offerte par »",
} as const;

/**
 * ART-02 : campagne diffusée seulement là où la rédaction l'a insérée (bloc « Publicité » de l'éditeur),
 * jamais tirée automatiquement dans les autres articles.
 */
export const CIBLE_EPINGLEE = "epinglee";

/** Format accepté pour une cible. */
export const MOTIF_CIBLE = /^(meteo|videos|newsletter|rubrique:[a-z0-9]+(?:-[a-z0-9]+)*)$/;
export const cibleRubrique = (slug: string) => `rubrique:${slug}`;

/** Libellé lisible d'une cible (tableau et bilan du back-office). */
export function libelleCible(cible: string | null, rubriques: { slug: string; nom: string }[] = []) {
  if (!cible) return "";
  if (cible === CIBLE_EPINGLEE) return "Seulement là où la rédaction l'insère";
  if (cible in CIBLES_BLOCS) return CIBLES_BLOCS[cible as keyof typeof CIBLES_BLOCS];
  const slug = cible.replace(/^rubrique:/, "");
  return `Rubrique ${rubriques.find((r) => r.slug === slug)?.nom ?? slug}`;
}

/** Priorités de diffusion, de la plus forte à la plus faible. */
export const PRIORITES_PUB = {
  PREMIUM: { libelle: "Premium", aide: "passe avant toutes les autres : premières places de chaque emplacement" },
  STANDARD: { libelle: "Standard", aide: "après les campagnes Premium" },
  REMPLISSAGE: { libelle: "Remplissage", aide: "seulement s'il reste de la place" },
} as const;
export type ClePrioritePub = keyof typeof PRIORITES_PUB;

export const LANGUES_PUB = {
  TOUTES: "Français et anglais",
  FR: "Version française uniquement (/fr)",
  EN: "Version anglaise uniquement (/en)",
} as const;
export type CleLanguePub = keyof typeof LANGUES_PUB;
