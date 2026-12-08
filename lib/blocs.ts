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
  { valeur: "3-1", libelle: "2 colonnes : 3/4 + 1/4" },
  { valeur: "1-3", libelle: "2 colonnes : 1/4 + 3/4" },
  { valeur: "1-1-1", libelle: "3 colonnes égales" },
  { valeur: "1-2-1", libelle: "3 colonnes : centre large" },
  { valeur: "1-1-1-1", libelle: "4 colonnes égales" },
] as const satisfies readonly Option<string>[];

/** Section : fond pris dans la charte. */
export const FONDS_SECTION = [
  { valeur: "aucun", libelle: "Sans fond" },
  { valeur: "creme", libelle: "Crème" },
  { valeur: "or", libelle: "Doré clair" },
  { valeur: "sombre", libelle: "Sombre" },
] as const satisfies readonly Option<string>[];

/** Section : largeur du contenu dans la colonne de l'article. */
export const LARGEURS_SECTION = [
  { valeur: "normale", libelle: "Toute la colonne" },
  { valeur: "etroite", libelle: "Resserrée (lecture)" },
] as const satisfies readonly Option<string>[];

/** Section : espace autour (et à l'intérieur si elle a un fond). */
export const ESPACEMENTS_SECTION = [
  { valeur: "m", libelle: "Moyen" },
  { valeur: "s", libelle: "Petit" },
  { valeur: "l", libelle: "Grand" },
] as const satisfies readonly Option<string>[];

/** Hauteur d'un espaceur. */
export const HAUTEURS_ESPACEUR = [
  { valeur: "m", libelle: "Moyen" },
  { valeur: "s", libelle: "Petit" },
  { valeur: "l", libelle: "Grand" },
  { valeur: "xl", libelle: "Très grand" },
] as const satisfies readonly Option<string>[];

/** Style d'un encadré. */
export const STYLES_ENCADRE = [
  { valeur: "or", libelle: "Doré (à retenir, conseils)" },
  { valeur: "doux", libelle: "Fond clair (repère, définition)" },
  { valeur: "sombre", libelle: "Fond sombre (alerte, chiffre fort)" },
  { valeur: "filet", libelle: "Simple filet (note, sources)" },
  { valeur: "chiffre", libelle: "Chiffre clé (grand nombre et légende)" },
  { valeur: "fiche", libelle: "Fiche bio (photo, nom, fonction)" },
] as const satisfies readonly Option<string>[];

/** Variantes magazine d'une citation et des listes (attribut « variante »). */
export const VARIANTES_CITATION = [
  { valeur: "normale", libelle: "Citation" },
  { valeur: "exergue", libelle: "Exergue (phrase mise en avant)" },
] as const satisfies readonly Option<string>[];
export const VARIANTES_LISTE = [
  { valeur: "normale", libelle: "Liste" },
  { valeur: "chronologie", libelle: "Chronologie (date en gras, puis le fait)" },
  { valeur: "sources", libelle: "Sources et références" },
] as const satisfies readonly Option<string>[];
export const lireVarianteCitation = (v: unknown) => lire(VARIANTES_CITATION, v);
export const lireVarianteListe = (v: unknown) => lire(VARIANTES_LISTE, v);
/** Attribut data-variante à poser (rien pour la variante normale). */
export function attributVariante(type: string, v: unknown): { "data-variante"?: string } {
  const x = type === "blockquote" ? lireVarianteCitation(v) : type === "bulletList" || type === "orderedList" ? lireVarianteListe(v) : "normale";
  return x === "normale" ? {} : { "data-variante": x };
}

export type TailleImage = (typeof TAILLES_IMAGE)[number]["valeur"];
export type AlignementImage = (typeof ALIGNEMENTS_IMAGE)[number]["valeur"];
export type FormatImage = (typeof FORMATS_IMAGE)[number]["valeur"];
export type PointImage = (typeof POINTS_IMAGE)[number]["valeur"];
export type RepartitionColonnes = (typeof REPARTITIONS_COLONNES)[number]["valeur"];
export type StyleEncadre = (typeof STYLES_ENCADRE)[number]["valeur"];
export type FondSection = (typeof FONDS_SECTION)[number]["valeur"];
export type LargeurSection = (typeof LARGEURS_SECTION)[number]["valeur"];
export type EspacementSection = (typeof ESPACEMENTS_SECTION)[number]["valeur"];
export type HauteurEspaceur = (typeof HAUTEURS_ESPACEUR)[number]["valeur"];

export const lireTaille = (v: unknown): TailleImage => lire(TAILLES_IMAGE, v);
export const lireAlignement = (v: unknown): AlignementImage => lire(ALIGNEMENTS_IMAGE, v);
export const lireFormat = (v: unknown): FormatImage => lire(FORMATS_IMAGE, v);
export const lirePoint = (v: unknown): PointImage => lire(POINTS_IMAGE, v);
export const lireRepartition = (v: unknown): RepartitionColonnes => lire(REPARTITIONS_COLONNES, v);
export const lireStyleEncadre = (v: unknown): StyleEncadre => lire(STYLES_ENCADRE, v);
export const lireFondSection = (v: unknown): FondSection => lire(FONDS_SECTION, v);
export const lireLargeurSection = (v: unknown): LargeurSection => lire(LARGEURS_SECTION, v);
export const lireEspacementSection = (v: unknown): EspacementSection => lire(ESPACEMENTS_SECTION, v);
export const lireHauteurEspaceur = (v: unknown): HauteurEspaceur => lire(HAUTEURS_ESPACEUR, v);

/** Ordre des colonnes une fois empilées (téléphone) : normal, ou inversé (la dernière colonne en premier). */
export const EMPILEMENTS_COLONNES = [
  { valeur: "normal", libelle: "Ordre normal" },
  { valeur: "inverse", libelle: "Ordre inversé" },
] as const satisfies readonly Option<string>[];
export type EmpilementColonnes = (typeof EMPILEMENTS_COLONNES)[number]["valeur"];
export const lireEmpilement = (v: unknown): EmpilementColonnes => lire(EMPILEMENTS_COLONNES, v);

/** Ancre d'une section (lien « #ancre ») : minuscules, chiffres et tirets seulement. */
export function ancreSection(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const a = v
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return a || null;
}

/**
 * Attributs data-* d'une section (site et éditeur). Les valeurs par défaut ne sont pas écrites : une section
 * « sans fond, toute la colonne, espacement moyen » est un simple regroupement, sans effet visible.
 */
export function attributsSection(attrs: Record<string, unknown> | undefined): Record<string, string> {
  const res: Record<string, string> = {};
  const fond = lireFondSection(attrs?.fond);
  const largeur = lireLargeurSection(attrs?.largeur);
  const espacement = lireEspacementSection(attrs?.espacement);
  if (fond !== "aucun") res["data-fond"] = fond;
  if (largeur !== "normale") res["data-largeur"] = largeur;
  if (espacement !== "m") res["data-espacement"] = espacement;
  const ancre = ancreSection(attrs?.ancre);
  if (ancre) res.id = ancre;
  return res;
}

/** Nombre de colonnes d'une répartition. */
export const nombreColonnes = (r: RepartitionColonnes) => r.split("-").length;

/** Contenu admis dans une colonne ou un encadré : pas de colonnes ni d'encadré imbriqués. */
export const CONTENU_INTERNE = "(paragraph | heading | bulletList | orderedList | blockquote | image | horizontalRule | espaceur | lireAussi)+";
/** Une colonne admet aussi un encadré (chiffres clés ou fiches côte à côte) ; un encadré n'en contient pas d'autre. */
export const CONTENU_COLONNE = "(paragraph | heading | bulletList | orderedList | blockquote | image | horizontalRule | espaceur | lireAussi | encadre)+";

/**
 * Hiérarchie de l'article : Section › Colonnes › Colonne › éléments. Une section regroupe des blocs ordinaires
 * (groupe « block ») ; elle n'appartient pas à ce groupe, donc ne peut pas contenir une autre section.
 */
export const CONTENU_DOCUMENT = "(block | section)+";
export const CONTENU_SECTION = "block+";

/* Réglages de texte (paragraphes et intertitres). Paliers fixes : le site reste homogène et lisible sur téléphone.
   Valeur par défaut = attribut absent (rien n'est écrit dans le contenu). */

export const TAILLES_TEXTE = [
  { valeur: "normale", libelle: "Normale" },
  { valeur: "petite", libelle: "Petite" },
  { valeur: "grande", libelle: "Grande" },
  { valeur: "tres-grande", libelle: "Très grande" },
] as const satisfies readonly Option<string>[];

export const ALIGNEMENTS_TEXTE = [
  { valeur: "defaut", libelle: "Par défaut" },
  { valeur: "gauche", libelle: "À gauche" },
  { valeur: "centre", libelle: "Centré" },
  { valeur: "droite", libelle: "À droite" },
  { valeur: "justifie", libelle: "Justifié" },
] as const satisfies readonly Option<string>[];

export const STYLES_TEXTE = [
  { valeur: "normal", libelle: "Normal" },
  { valeur: "accroche", libelle: "Accroche (mis en avant)" },
  { valeur: "majuscules", libelle: "Majuscules espacées" },
  { valeur: "question", libelle: "Question (interview)" },
  { valeur: "signature", libelle: "Signature (auteur d'une citation)" },
] as const satisfies readonly Option<string>[];

export const COULEURS_TEXTE = [
  { valeur: "defaut", libelle: "Par défaut" },
  { valeur: "or", libelle: "Or" },
  { valeur: "doux", libelle: "Gris doux" },
] as const satisfies readonly Option<string>[];

export const INTERLIGNES_TEXTE = [
  { valeur: "normal", libelle: "Normal" },
  { valeur: "serre", libelle: "Serré" },
  { valeur: "aere", libelle: "Aéré" },
] as const satisfies readonly Option<string>[];

export const GRAISSES_TEXTE = [
  { valeur: "normale", libelle: "Normale" },
  { valeur: "semi", libelle: "Demi-gras" },
  { valeur: "gras", libelle: "Gras" },
] as const satisfies readonly Option<string>[];

/** Espace avant ou après un bloc (paliers ; « Par défaut » = rythme normal de l'article). */
export const ESPACES_TEXTE = [
  { valeur: "defaut", libelle: "Défaut" },
  { valeur: "aucun", libelle: "Aucun" },
  { valeur: "s", libelle: "S" },
  { valeur: "m", libelle: "M" },
  { valeur: "l", libelle: "L" },
] as const satisfies readonly Option<string>[];

/** Largeur de lecture : un bloc resserré garde des lignes courtes, centré dans la colonne. */
export const LARGEURS_TEXTE = [
  { valeur: "pleine", libelle: "Normale" },
  { valeur: "etroite", libelle: "Étroite" },
] as const satisfies readonly Option<string>[];

export const CESURES_TEXTE = [
  { valeur: "auto", libelle: "Automatique" },
  { valeur: "non", libelle: "Désactivée" },
] as const satisfies readonly Option<string>[];

export const RETRAITS_TEXTE = [
  { valeur: "non", libelle: "Sans" },
  { valeur: "oui", libelle: "1re ligne" },
] as const satisfies readonly Option<string>[];

/**
 * Attributs du contenu (paragraphe, intertitre) → attribut HTML data-* correspondant.
 * `groupe` range le réglage dans le panneau Propriétés.
 */
export const REGLAGES_TEXTE = [
  { attribut: "tailleTexte", data: "data-taille-texte", options: TAILLES_TEXTE, libelle: "Taille", groupe: "typo" },
  { attribut: "interligne", data: "data-interligne", options: INTERLIGNES_TEXTE, libelle: "Interligne", groupe: "typo" },
  { attribut: "graisse", data: "data-graisse", options: GRAISSES_TEXTE, libelle: "Graisse", groupe: "typo" },
  { attribut: "styleTexte", data: "data-style-texte", options: STYLES_TEXTE, libelle: "Style", groupe: "typo" },
  { attribut: "couleurTexte", data: "data-couleur-texte", options: COULEURS_TEXTE, libelle: "Couleur", groupe: "typo" },
  { attribut: "alignTexte", data: "data-align-texte", options: ALIGNEMENTS_TEXTE, libelle: "Alignement", groupe: "paragraphe" },
  { attribut: "largeurTexte", data: "data-largeur-texte", options: LARGEURS_TEXTE, libelle: "Largeur de lecture", groupe: "paragraphe" },
  { attribut: "cesure", data: "data-cesure", options: CESURES_TEXTE, libelle: "Césure", groupe: "paragraphe" },
  { attribut: "retrait", data: "data-retrait", options: RETRAITS_TEXTE, libelle: "Retrait", groupe: "paragraphe" },
  { attribut: "espaceAvant", data: "data-espace-avant", options: ESPACES_TEXTE, libelle: "Espace avant", groupe: "espaces" },
  { attribut: "espaceApres", data: "data-espace-apres", options: ESPACES_TEXTE, libelle: "Espace après", groupe: "espaces" },
] as const;
export type ReglageTexte = (typeof REGLAGES_TEXTE)[number];

/** Valeur reconnue et différente du défaut (première option), sinon null. */
export function lireReglageTexte(options: readonly Option<string>[], v: unknown): string | null {
  return typeof v === "string" && v !== options[0].valeur && options.some((o) => o.valeur === v) ? v : null;
}

/** Attributs data-* à poser sur un paragraphe ou un intertitre du site. */
export function attributsTexte(attrs: Record<string, unknown> | undefined): Record<string, string> {
  const res: Record<string, string> = {};
  for (const r of REGLAGES_TEXTE) {
    const v = lireReglageTexte(r.options, attrs?.[r.attribut]);
    if (v) res[r.data] = v;
  }
  return res;
}

/* Taille du titre de l'article (champ Article.tailleTitre). Classes complètes, lisibles par Tailwind. */
export const TAILLES_TITRE = [
  // Taille de base : --rf-h1 du référentiel éditorial (app/globals.css), propre à chaque écran ; les autres en sont des multiples.
  { valeur: "normale", libelle: "Normale", classes: "text-(length:--rf-h1)" },
  { valeur: "reduite", libelle: "Réduite (titre long)", classes: "text-[length:calc(var(--rf-h1)*0.85)]" },
  { valeur: "grande", libelle: "Grande", classes: "text-[length:calc(var(--rf-h1)*1.15)]" },
  { valeur: "tres-grande", libelle: "Très grande (titre court)", classes: "text-[length:calc(var(--rf-h1)*1.3)]" },
] as const;
export type TailleTitre = (typeof TAILLES_TITRE)[number]["valeur"];

export function lireTailleTitre(v: unknown): TailleTitre {
  return TAILLES_TITRE.find((t) => t.valeur === v)?.valeur ?? "normale";
}

/** Classes de taille du titre (h1) de la page de l'article. */
export function classesTitre(v: unknown): string {
  return TAILLES_TITRE.find((t) => t.valeur === lireTailleTitre(v))!.classes;
}

/* ——— Cadrage manuel d'une image ———
   « x,y » en pourcentages (0 à 100) : la partie de la photo gardée quand elle est recadrée (format fixe, case d'un
   collage). Réglé en faisant glisser l'image dans l'éditeur ; prioritaire sur le point (haut, bas…). */

export type Cadrage = { x: number; y: number };

export function lireCadrage(v: unknown): Cadrage | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,3}(?:\.\d+)?),(\d{1,3}(?:\.\d+)?)$/.exec(v.trim());
  if (!m) return null;
  const x = Math.round(Number(m[1]));
  const y = Math.round(Number(m[2]));
  return x <= 100 && y <= 100 ? { x, y } : null;
}

export const ecrireCadrage = (c: Cadrage) => `${Math.round(Math.min(100, Math.max(0, c.x)))},${Math.round(Math.min(100, Math.max(0, c.y)))}`;

/** Valeur CSS object-position du cadrage, ou undefined (pas de cadrage manuel). */
export function positionCadrage(v: unknown): string | undefined {
  const c = lireCadrage(v);
  return c ? `${c.x}% ${c.y}%` : undefined;
}

/* ——— Collage photo ———
   Mosaïque de photos (2 à 16) avec, au choix, un texte à côté. Chaque photo remplit sa case (recadrée au besoin,
   cadrage réglable) : les cases sont calculées d'après le nombre de photos, par blocs qui remplissent toujours des
   rangées entières, sur 4 colonnes (ordinateur, tablette) comme sur 2 (téléphone) : jamais de trou. */

export const COTES_COLLAGE = [
  { valeur: "gauche", libelle: "Texte à gauche" },
  { valeur: "droite", libelle: "Texte à droite" },
  { valeur: "aucun", libelle: "Sans texte" },
] as const satisfies readonly Option<string>[];
export type CoteCollage = (typeof COTES_COLLAGE)[number]["valeur"];
export const lireCoteCollage = (v: unknown): CoteCollage => lire(COTES_COLLAGE, v);

export const MAX_PHOTOS_COLLAGE = 16;

export type PhotoCollage = { src: string; alt: string; cadrage?: string | null; largeur?: number | null; hauteur?: number | null };

/** Photos valides d'un collage (adresse https ou du site), dans l'ordre. */
export function lirePhotosCollage(v: unknown): PhotoCollage[] {
  let liste: unknown = v;
  if (typeof v === "string") {
    try {
      liste = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(liste)) return [];
  const dim = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n > 0 && n < 100_000 ? n : null);
  return liste
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object")
    .map((p) => ({
      src: typeof p.src === "string" ? p.src : "",
      alt: typeof p.alt === "string" ? p.alt.slice(0, 300) : "",
      cadrage: lireCadrage(p.cadrage) ? String(p.cadrage) : null,
      largeur: dim(p.largeur),
      hauteur: dim(p.hauteur),
    }))
    .filter((p) => /^(https:\/\/|\/(?!\/))/.test(p.src))
    .slice(0, MAX_PHOTOS_COLLAGE);
}

/** Case d'une photo : grande (2×2), large (2×1), petite (1×1), ou toute la mosaïque (photo seule). */
export type FormeCase = "pleine" | "grande" | "large" | "petite";

const BLOCS_CASES: Record<number, [FormeCase[], FormeCase[]]> = {
  2: [["grande", "grande"], ["grande", "grande"]],
  3: [["grande", "large", "large"], ["large", "grande", "large"]],
  4: [["grande", "petite", "petite", "large"], ["petite", "petite", "grande", "large"]],
  5: [["grande", "petite", "petite", "petite", "petite"], ["petite", "petite", "grande", "petite", "petite"]],
};

/** Cases des `n` photos, dans l'ordre : blocs de 2 à 5 photos, la grande photo alternant à gauche et à droite. */
export function casesCollage(n: number): FormeCase[] {
  if (n <= 0) return [];
  if (n === 1) return ["pleine"];
  const blocs = n <= 5 ? 1 : Math.ceil(n / 4);
  const base = Math.floor(n / blocs);
  const reste = n % blocs;
  const cases: FormeCase[] = [];
  for (let b = 0; b < blocs; b++) cases.push(...BLOCS_CASES[base + (b < reste ? 1 : 0)][b % 2]);
  return cases;
}

/** Contenu du texte d'un collage : titres et paragraphes. */
export const CONTENU_COLLAGE = "(heading | paragraph)+";

/* ——— Galerie bento (disposition « bento » du collage) ———
   Par groupe de 4 photos, sur 2 colonnes et 3 rangées : grande verticale à gauche (2 rangées), horizontale en haut à
   droite, petite horizontale en bas à gauche, grande verticale à droite (2 rangées). Les mêmes 2 colonnes sur tous
   les écrans (jamais de liste verticale). Les positions sont explicites : la grille ne les devine pas. */

export const DISPOSITIONS_COLLAGE = [
  { valeur: "mosaique", libelle: "Mosaïque" },
  { valeur: "bento", libelle: "Bento (agrandissement au clic)" },
] as const satisfies readonly Option<string>[];
export type DispositionCollage = (typeof DISPOSITIONS_COLLAGE)[number]["valeur"];
export const lireDisposition = (v: unknown): DispositionCollage => lire(DISPOSITIONS_COLLAGE, v);

/** Largeur maximale de la galerie dans la colonne de texte. */
export const LARGEURS_GALERIE = [
  { valeur: "pleine", libelle: "Toute la colonne", max: null },
  { valeur: "moyenne", libelle: "Moyenne (640 px)", max: 640 },
  { valeur: "etroite", libelle: "Resserrée (480 px)", max: 480 },
] as const;
export type LargeurGalerie = (typeof LARGEURS_GALERIE)[number]["valeur"];
export const lireLargeurGalerie = (v: unknown): LargeurGalerie => LARGEURS_GALERIE.find((l) => l.valeur === v)?.valeur ?? "pleine";
export const largeurMaxGalerie = (v: unknown): number | null => LARGEURS_GALERIE.find((l) => l.valeur === lireLargeurGalerie(v))!.max;

/** Place de la photo n° `i` sur `n` dans la galerie bento (lignes de grille CSS, à partir de 1). */
export function placementBento(i: number, n: number): { gridColumn: string; gridRow: string } {
  const groupe = Math.floor(i / 4);
  const r = 1 + groupe * 3;
  const k = i % 4;
  const dansGroupe = Math.min(4, n - groupe * 4);
  if (dansGroupe === 1) return { gridColumn: "1 / -1", gridRow: `${r} / span 2` };
  if (dansGroupe === 2) return { gridColumn: `${k + 1}`, gridRow: `${r} / span 2` };
  if (dansGroupe === 3) {
    // Grande verticale à gauche, deux horizontales empilées à droite (une rangée et demie chacune).
    if (k === 0) return { gridColumn: "1", gridRow: `${r} / span 3` };
    return k === 1 ? { gridColumn: "2", gridRow: `${r} / span 2` } : { gridColumn: "2", gridRow: `${r + 2}` };
  }
  return [
    { gridColumn: "1", gridRow: `${r} / span 2` },
    { gridColumn: "2", gridRow: `${r}` },
    { gridColumn: "1", gridRow: `${r + 2}` },
    { gridColumn: "2", gridRow: `${r + 1} / span 2` },
  ][k];
}
