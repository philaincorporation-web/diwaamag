// Styles globaux du texte des articles : réglages partagés par tous les articles (intertitres, chapô, paragraphes,
// citations, légendes, encadrés, « À retenir »), modifiables par un super administrateur.
//
// - Chaque réglage pilote une variable CSS (--sg-…) lue par app/globals.css, dont la valeur par défaut est la valeur
//   actuelle de la charte : tant que rien n'est modifié, le rendu ne change pas. Les tailles et rythmes par défaut sont
//   ceux du référentiel éditorial (--rf-…, app/globals.css et lib/referentiel.ts), qui varient selon l'écran ; les
//   paliers « petite / grande » en sont des multiples, pour rester proportionnés sur chaque écran.
// - Les choix sont des paliers fixes tirés de la charte (polices, couleurs et tailles existantes) : pas de saisie libre,
//   donc pas d'injection CSS possible et pas de nouvelle identité visuelle.
// - Modifier un style global met à jour tous les articles. Un réglage posé sur un bloc (onglet Style de l'éditeur)
//   l'emporte toujours : c'est le « détachement » ; « Revenir au style global » l'efface.

export type OptionStyle = { valeur: string; libelle: string; css: string };
export type ProprieteStyle = { cle: string; libelle: string; variable: string; options: OptionStyle[] };
export type FamilleStyle = { cle: string; libelle: string; description: string; proprietes: ProprieteStyle[] };

/** Valeurs choisies : famille → propriété → valeur (seules les valeurs différentes du défaut sont gardées). */
export type ValeursStyles = Record<string, Record<string, string>>;

/** La première option de chaque propriété est la valeur actuelle de la charte (défaut). */
export const FAMILLES_STYLES: FamilleStyle[] = [
  {
    cle: "intertitre",
    libelle: "Intertitre",
    description: "Titres de partie (niveau 2).",
    proprietes: [
      { cle: "taille", libelle: "Taille", variable: "--sg-h2-taille", options: [{ valeur: "normale", libelle: "Normale", css: "var(--rf-h2)" }, { valeur: "petite", libelle: "Petite", css: "calc(var(--rf-h2) * 0.85)" }, { valeur: "grande", libelle: "Grande", css: "calc(var(--rf-h2) * 1.15)" }] },
      { cle: "police", libelle: "Police", variable: "--sg-h2-police", options: [{ valeur: "titre", libelle: "Police des titres", css: "var(--font-titre)" }, { valeur: "texte", libelle: "Police du texte", css: "var(--font-sans)" }] },
      { cle: "couleur", libelle: "Couleur", variable: "--sg-h2-couleur", options: [{ valeur: "encre", libelle: "Encre", css: "var(--encre)" }, { valeur: "or", libelle: "Or", css: "var(--or-fonce)" }] },
      { cle: "casse", libelle: "Casse", variable: "--sg-h2-casse", options: [{ valeur: "normale", libelle: "Normale", css: "none" }, { valeur: "majuscules", libelle: "Majuscules", css: "uppercase" }] },
      { cle: "avant", libelle: "Espace avant", variable: "--sg-h2-avant", options: [{ valeur: "normal", libelle: "Normal", css: "var(--rf-h2-avant)" }, { valeur: "reduit", libelle: "Réduit", css: "1.5em" }, { valeur: "large", libelle: "Large", css: "2.75em" }] },
    ],
  },
  {
    cle: "sous-intertitre",
    libelle: "Sous-intertitre",
    description: "Titres de sous-partie (niveau 3), hors titres d'encadré.",
    proprietes: [
      { cle: "taille", libelle: "Taille", variable: "--sg-h3-taille", options: [{ valeur: "normale", libelle: "Normale", css: "var(--rf-h3)" }, { valeur: "petite", libelle: "Petite", css: "calc(var(--rf-h3) * 0.9)" }, { valeur: "grande", libelle: "Grande", css: "calc(var(--rf-h3) * 1.1)" }] },
      { cle: "couleur", libelle: "Couleur", variable: "--sg-h3-couleur", options: [{ valeur: "texte", libelle: "Texte", css: "inherit" }, { valeur: "encre", libelle: "Encre", css: "var(--encre)" }, { valeur: "or", libelle: "Or", css: "var(--or-fonce)" }] },
    ],
  },
  {
    cle: "chapo",
    libelle: "Chapô / accroche",
    description: "Paragraphes au style « Accroche » (ouverture, chapô dans le texte).",
    proprietes: [
      { cle: "graisse", libelle: "Graisse", variable: "--sg-chapo-graisse", options: [{ valeur: "semi", libelle: "Demi-gras", css: "600" }, { valeur: "normale", libelle: "Normale", css: "400" }, { valeur: "gras", libelle: "Gras", css: "700" }] },
      { cle: "couleur", libelle: "Couleur", variable: "--sg-chapo-couleur", options: [{ valeur: "encre", libelle: "Encre", css: "var(--encre)" }, { valeur: "or", libelle: "Or", css: "var(--or-fonce)" }, { valeur: "doux", libelle: "Gris doux", css: "var(--texte-doux)" }] },
      { cle: "style", libelle: "Style", variable: "--sg-chapo-style", options: [{ valeur: "droit", libelle: "Droit", css: "normal" }, { valeur: "italique", libelle: "Italique", css: "italic" }] },
    ],
  },
  {
    cle: "paragraphe",
    libelle: "Paragraphe",
    description: "Corps du texte (la taille sert aussi de base aux autres éléments).",
    proprietes: [
      { cle: "taille", libelle: "Taille du texte", variable: "--sg-p-taille", options: [{ valeur: "normale", libelle: "Normale (15 px sur téléphone, 16 px ailleurs)", css: "var(--rf-corps)" }, { valeur: "petite", libelle: "Petite (1 px de moins)", css: "calc(var(--rf-corps) - 1px)" }, { valeur: "grande", libelle: "Grande (1 px de plus)", css: "calc(var(--rf-corps) + 1px)" }] },
      { cle: "interligne", libelle: "Interligne", variable: "--sg-p-interligne", options: [{ valeur: "normal", libelle: "Normal (1,6)", css: "var(--rf-interligne)" }, { valeur: "serre", libelle: "Serré (1,5)", css: "1.5" }, { valeur: "aere", libelle: "Aéré (1,75)", css: "1.75" }] },
      { cle: "alignement", libelle: "Alignement", variable: "--sg-p-align", options: [{ valeur: "justifie", libelle: "Justifié (césure)", css: "justify" }, { valeur: "gauche", libelle: "À gauche", css: "left" }] },
    ],
  },
  {
    cle: "citation",
    libelle: "Citation",
    description: "Citations ordinaires (les exergues gardent leur mise en page).",
    proprietes: [
      { cle: "taille", libelle: "Taille", variable: "--sg-cit-taille", options: [{ valeur: "normale", libelle: "Normale", css: "var(--rf-citation)" }, { valeur: "petite", libelle: "Petite", css: "calc(var(--rf-citation) * 0.9)" }, { valeur: "grande", libelle: "Grande", css: "calc(var(--rf-citation) * 1.1)" }] },
      { cle: "style", libelle: "Style", variable: "--sg-cit-style", options: [{ valeur: "italique", libelle: "Italique", css: "italic" }, { valeur: "droit", libelle: "Droit", css: "normal" }] },
      { cle: "filet", libelle: "Filet", variable: "--sg-cit-filet", options: [{ valeur: "or", libelle: "Or", css: "var(--or)" }, { valeur: "encre", libelle: "Encre", css: "var(--encre)" }] },
      { cle: "fond", libelle: "Fond", variable: "--sg-cit-fond", options: [{ valeur: "creme", libelle: "Crème", css: "var(--fond-2)" }, { valeur: "aucun", libelle: "Sans fond", css: "transparent" }] },
    ],
  },
  {
    cle: "legende",
    libelle: "Légende",
    description: "Légendes et crédits sous les images.",
    proprietes: [
      { cle: "taille", libelle: "Taille", variable: "--sg-leg-taille", options: [{ valeur: "normale", libelle: "Normale", css: "var(--rf-legende)" }, { valeur: "petite", libelle: "Petite", css: "0.8125rem" }, { valeur: "grande", libelle: "Grande", css: "0.9375rem" }] },
      { cle: "alignement", libelle: "Alignement", variable: "--sg-leg-align", options: [{ valeur: "centre", libelle: "Centrée", css: "center" }, { valeur: "gauche", libelle: "À gauche", css: "left" }] },
      { cle: "style", libelle: "Style", variable: "--sg-leg-style", options: [{ valeur: "droit", libelle: "Droit", css: "normal" }, { valeur: "italique", libelle: "Italique", css: "italic" }] },
    ],
  },
  {
    cle: "encadre",
    libelle: "Encadrés",
    description: "Tous les encadrés (doré, fond clair, sombre, filet, chiffre clé, fiche).",
    proprietes: [
      { cle: "taille", libelle: "Taille du texte", variable: "--sg-enc-taille", options: [{ valeur: "normale", libelle: "Normale", css: "0.97em" }, { valeur: "petite", libelle: "Petite", css: "0.9em" }, { valeur: "egale", libelle: "Comme le texte", css: "1em" }] },
      { cle: "titre", libelle: "Titre de l'encadré", variable: "--sg-enc-titre-casse", options: [{ valeur: "capitales", libelle: "Petites capitales", css: "uppercase" }, { valeur: "normale", libelle: "Casse normale", css: "none" }] },
    ],
  },
  {
    cle: "a-retenir",
    libelle: "À retenir (encadré doré)",
    description: "Encadré doré : « À retenir », conseils, points clés.",
    proprietes: [
      { cle: "fond", libelle: "Fond", variable: "--sg-ar-fond", options: [{ valeur: "or", libelle: "Doré clair", css: "var(--or-clair)" }, { valeur: "creme", libelle: "Crème", css: "var(--fond-2)" }] },
      { cle: "filet", libelle: "Filet", variable: "--sg-ar-filet", options: [{ valeur: "or", libelle: "Or", css: "var(--or)" }, { valeur: "or-fonce", libelle: "Or foncé", css: "var(--or-fonce)" }, { valeur: "encre", libelle: "Encre", css: "var(--encre)" }] },
    ],
  },
];

/** Ne garde que les valeurs connues et différentes du défaut (lecture sûre d'un JSON stocké ou envoyé). */
export function lireStyles(v: unknown): ValeursStyles {
  const brut = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const sortie: ValeursStyles = {};
  for (const f of FAMILLES_STYLES) {
    const valeurs = (brut[f.cle] && typeof brut[f.cle] === "object" ? brut[f.cle] : {}) as Record<string, unknown>;
    for (const p of f.proprietes) {
      const choix = p.options.find((o) => o.valeur === valeurs[p.cle]);
      if (choix && choix !== p.options[0]) (sortie[f.cle] ??= {})[p.cle] = choix.valeur;
    }
  }
  return sortie;
}

/** Valeur effective d'une propriété (défaut si non réglée). */
export const valeurStyle = (valeurs: ValeursStyles, famille: FamilleStyle, p: ProprieteStyle) => valeurs[famille.cle]?.[p.cle] ?? p.options[0].valeur;

/** CSS des styles globaux : uniquement des variables, posées sur le corps d'article (site et éditeur). Vide par défaut. */
export function cssStylesGlobaux(valeurs: ValeursStyles): string {
  const declarations: string[] = [];
  for (const f of FAMILLES_STYLES) {
    for (const p of f.proprietes) {
      const v = valeurs[f.cle]?.[p.cle];
      const choix = v ? p.options.find((o) => o.valeur === v) : undefined;
      if (choix && choix !== p.options[0]) declarations.push(`${p.variable}:${choix.css}`);
    }
  }
  return declarations.length ? `.corps-article{${declarations.join(";")}}` : "";
}

/** Toutes les variables (défauts compris), sous un sélecteur donné : aperçu de la page d'administration. */
export function cssStylesComplet(valeurs: ValeursStyles, selecteur: string): string {
  const declarations = FAMILLES_STYLES.flatMap((f) => f.proprietes.map((p) => `${p.variable}:${(p.options.find((o) => o.valeur === valeurStyle(valeurs, f, p)) ?? p.options[0]).css}`));
  return `${selecteur}{${declarations.join(";")}}`;
}

/** Famille de style globale d'un bloc de l'éditeur (pour l'indiquer dans le panneau Propriétés). */
export function familleDuBloc(type: string, attrs: Record<string, unknown>): FamilleStyle | null {
  const cle =
    type === "heading"
      ? Number(attrs.level) === 3
        ? "sous-intertitre"
        : "intertitre"
      : type === "paragraph"
        ? attrs.styleTexte === "accroche"
          ? "chapo"
          : attrs.styleTexte
            ? null
            : "paragraphe"
        : type === "blockquote"
          ? attrs.variante === "exergue"
            ? null
            : "citation"
          : type === "image"
            ? "legende"
            : type === "encadre"
              ? (attrs.style ?? "or") === "or"
                ? "a-retenir"
                : "encadre"
              : null;
  return FAMILLES_STYLES.find((f) => f.cle === cle) ?? null;
}

/** Clé de la table Parametre où sont rangés les styles globaux. */
export const CLE_PARAMETRE_STYLES = "styles-globaux";
