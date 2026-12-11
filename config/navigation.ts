// Architecture de la navigation (cahier des charges du 2026-12-11).
// Les rubriques et sous-rubriques vivent en base (back-office › Rubriques) ; ce fichier ne fixe que leur place
// dans la barre : l'ordre du menu principal et le contenu du menu « Plus ».
// Une rubrique principale qui n'est citée ni ici ni dans « Plus » s'ajoute d'elle-même à la fin de « Plus ».

/** Rubriques du menu principal, dans l'ordre (après « Accueil »). Chacune ouvre un Mega Menu au survol. */
export const MENU_PRINCIPAL = [
  "gabon",
  "afrique-monde",
  "tech-innovation",
  "entrepreneuriat",
  "femmes-leadership",
  "economie-finance",
  "societe-impact",
] as const;

/** Entrées du menu « Plus », dans l'ordre : une rubrique (par son slug) ou une page du site. */
export const MENU_PLUS = [
  { rubrique: "tribune" },
  { rubrique: "dossiers-enquetes" },
  { rubrique: "agenda" },
  { page: "/interviews", cle: "interviews" },
  { page: "/videos", cle: "videos" },
  { page: "/veille", cle: "veille" },
  { page: "/numeros", cle: "numeros" },
] as const;

/** Rubriques qui reprennent aussi automatiquement tous les articles d'un type de contenu. */
export const RUBRIQUES_PAR_TYPE: Record<string, "DOSSIER" | "INTERVIEW"> = {
  "dossiers-enquetes": "DOSSIER",
};

/** Nombre d'articles chargés par rubrique pour le Mega Menu (le panneau en montre 5, filtrables par sous-rubrique). */
export const ARTICLES_PAR_PANNEAU = 8;
