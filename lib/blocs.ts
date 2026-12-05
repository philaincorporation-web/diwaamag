// Blocs de mise en page des articles (image réglable, colonnes, encadré) : options proposées dans l'éditeur et
// reconnues par le rendu du site. Module partagé (serveur et client). Toute valeur inconnue retombe sur la
// valeur par défaut : un ancien article ou une valeur modifiée à la main s'affiche toujours correctement.

type Option<V extends string> = { valeur: V; libelle: string };

function lire<V extends string>(options: readonly Option<V>[], valeur: unknown): V {
  return options.find((o) => o.valeur === valeur)?.valeur ?? options[0].valeur;
}

/** Largeur de l'image dans la colonne de texte. */
export const TAILLES_IMAGE = [
  { valeur: "pleine", libelle: "Toute la largeur du texte" },
  { valeur: "moyenne", libelle: "Moyenne (3/4)" },
  { valeur: "petite", libelle: "Petite (1/2)" },
] as const satisfies readonly Option<string>[];

/** Placement : centrée, ou à gauche / à droite avec le texte qui l'entoure (ordinateur et tablette). */
export const ALIGNEMENTS_IMAGE = [
  { valeur: "centre", libelle: "Centrée" },
  { valeur: "gauche", libelle: "À gauche, texte à droite" },
  { valeur: "droite", libelle: "À droite, texte à gauche" },
] as const satisfies readonly Option<string>[];

/** Cadrage : proportions d'origine, ou recadrage à un format fixe (photos en hauteur trop grandes, etc.). */
export const FORMATS_IMAGE = [
  { valeur: "original", libelle: "Proportions d'origine" },
  { valeur: "paysage", libelle: "Paysage 3:2" },
  { valeur: "large", libelle: "Panoramique 16:9" },
  { valeur: "carre", libelle: "Carré 1:1" },
  { valeur: "portrait", libelle: "Portrait 4:5" },
] as const satisfies readonly Option<string>[];

/** Partie de la photo gardée lors d'un recadrage. */
export const POINTS_IMAGE = [
  { valeur: "centre", libelle: "Centre" },
  { valeur: "haut", libelle: "Haut" },
  { valeur: "bas", libelle: "Bas" },
  { valeur: "gauche", libelle: "Gauche" },
  { valeur: "droite", libelle: "Droite" },
] as const satisfies readonly Option<string>[];

/** Répartition des colonnes (sur ordinateur et tablette ; empilées sur téléphone). */
export const REPARTITIONS_COLONNES = [
  { valeur: "1-1", libelle: "2 colonnes égales" },
  { valeur: "2-1", libelle: "2 colonnes : large + étroite" },
  { valeur: "1-2", libelle: "2 colonnes : étroite + large" },
  { valeur: "1-1-1", libelle: "3 colonnes égales" },
] as const satisfies readonly Option<string>[];

/** Style d'un encadré. */
export const STYLES_ENCADRE = [
  { valeur: "or", libelle: "Doré (à retenir, conseils)" },
  { valeur: "doux", libelle: "Fond clair (repère, définition)" },
  { valeur: "sombre", libelle: "Fond sombre (alerte, chiffre fort)" },
  { valeur: "filet", libelle: "Simple filet (note, sources)" },
] as const satisfies readonly Option<string>[];

export type TailleImage = (typeof TAILLES_IMAGE)[number]["valeur"];
export type AlignementImage = (typeof ALIGNEMENTS_IMAGE)[number]["valeur"];
export type FormatImage = (typeof FORMATS_IMAGE)[number]["valeur"];
export type PointImage = (typeof POINTS_IMAGE)[number]["valeur"];
export type RepartitionColonnes = (typeof REPARTITIONS_COLONNES)[number]["valeur"];
export type StyleEncadre = (typeof STYLES_ENCADRE)[number]["valeur"];

export const lireTaille = (v: unknown): TailleImage => lire(TAILLES_IMAGE, v);
export const lireAlignement = (v: unknown): AlignementImage => lire(ALIGNEMENTS_IMAGE, v);
export const lireFormat = (v: unknown): FormatImage => lire(FORMATS_IMAGE, v);
export const lirePoint = (v: unknown): PointImage => lire(POINTS_IMAGE, v);
export const lireRepartition = (v: unknown): RepartitionColonnes => lire(REPARTITIONS_COLONNES, v);
export const lireStyleEncadre = (v: unknown): StyleEncadre => lire(STYLES_ENCADRE, v);

/** Nombre de colonnes d'une répartition. */
export const nombreColonnes = (r: RepartitionColonnes) => r.split("-").length;

/** Contenu admis dans une colonne ou un encadré : pas de colonnes ni d'encadré imbriqués. */
export const CONTENU_INTERNE = "(paragraph | heading | bulletList | orderedList | blockquote | image | horizontalRule)+";
