// Référentiel éditorial responsive de DiwaaMag (docs/referentiel-editorial.md).
//
// Valeurs relevées sur la démo JNews « Bloomnews » (styles calculés, 7 décembre 2026), avec les polices et couleurs
// DIWA. Le CSS (variables --rf-… de app/globals.css) est la source appliquée par le site et l'éditeur ; ce module en est
// le miroir lisible par le code : contrôle qualité (lib/responsive-guard/regles.ts), documentation, tests. Les deux
// sont tenus identiques par tests/referentiel.test.ts : modifier une valeur, c'est la modifier aux deux endroits.

/** Paliers d'écran, alignés sur les points de rupture Tailwind existants (sm = 640 px, lg = 1024 px). */
export const PALIERS = [
  { cle: "telephone", libelle: "Téléphone", min: 0 },
  { cle: "tablette", libelle: "Tablette", min: 640 },
  { cle: "ordinateur", libelle: "Ordinateur", min: 1024 },
] as const;
export type Palier = (typeof PALIERS)[number]["cle"];

/** Variables du référentiel : valeur CSS par palier (le palier supérieur reprend la valeur précédente s'il n'en a pas). */
export const JETONS = {
  "--rf-corps": { role: "Texte courant", telephone: "0.9375rem", tablette: "1rem" },
  "--rf-interligne": { role: "Interligne du texte", telephone: "1.6", tablette: "1.6" },
  "--rf-espace-paragraphe": { role: "Espace entre paragraphes", telephone: "1em", tablette: "1em", ordinateur: "1.25em" },
  "--rf-h1": { role: "Titre de l'article (taille normale)", telephone: "1.5rem", tablette: "2.1rem", ordinateur: "2.625rem" },
  "--rf-h1-interligne": { role: "Interligne du titre", telephone: "1.2", tablette: "1.2" },
  "--rf-chapo": { role: "Chapô", telephone: "1rem", tablette: "1.125rem", ordinateur: "1.25rem" },
  "--rf-h2": { role: "Intertitre", telephone: "1.3125rem", tablette: "1.703rem", ordinateur: "1.953rem" },
  "--rf-h2-avant": { role: "Espace avant un intertitre", telephone: "0.83em", tablette: "0.83em" },
  "--rf-h3": { role: "Sous-intertitre", telephone: "1.125rem", tablette: "1.35rem", ordinateur: "1.563rem" },
  "--rf-h3-avant": { role: "Espace avant un sous-intertitre", telephone: "1em", tablette: "1em" },
  "--rf-titre-apres": { role: "Espace entre un intertitre et le texte qui suit", telephone: "0.75em", tablette: "0.75em" },
  "--rf-citation": { role: "Citation", telephone: "0.9375rem", tablette: "1.1875rem" },
  "--rf-exergue": { role: "Citation en exergue", telephone: "1rem", tablette: "1.2rem", ordinateur: "1.5rem" },
  "--rf-legende": { role: "Légende", telephone: "0.8125rem", tablette: "0.875rem" },
  "--rf-credit": { role: "Crédit photo", telephone: "0.75rem", tablette: "0.75rem" },
  "--rf-lettrine": { role: "Lettrine", telephone: "3.4em", tablette: "4.2em" },
  "--rf-marge-page": { role: "Marge latérale de la page", telephone: "0.9375rem", tablette: "0.9375rem" },
} as const satisfies Record<string, { role: string; telephone: string; tablette: string; ordinateur?: string }>;
export type Jeton = keyof typeof JETONS;

/** Valeur d'un jeton sur un palier (héritée du palier inférieur si elle n'y change pas). */
export function valeurJeton(jeton: Jeton, palier: Palier): string {
  const j: { telephone: string; tablette: string; ordinateur?: string } = JETONS[jeton];
  if (palier === "ordinateur") return j.ordinateur ?? j.tablette;
  return j[palier];
}

/** Palier d'une largeur d'écran (px). */
export const palierDe = (largeur: number): Palier => (largeur >= 1024 ? "ordinateur" : largeur >= 640 ? "tablette" : "telephone");

/** Valeur en pixels d'une longueur simple du référentiel (rem ou px ; les em et clamp() ne sont pas convertis). */
export function enPixels(v: string): number | null {
  const m = /^(-?[\d.]+)(rem|px)$/.exec(v.trim());
  if (!m) return null;
  return Number(m[1]) * (m[2] === "rem" ? 16 : 1);
}

/**
 * Lisibilité : cibles du texte courant, utilisées par le contrôle qualité. Une ligne de 45 à 80 caractères (espaces
 * compris) se lit sans effort ; au-delà de 90, l'œil peine à retrouver la ligne suivante. L'interligne du texte est de
 * 1,6 ; sous 1,4 (plancher des réglages « serré » des blocs : 1,45), le texte devient compact et fatigant.
 */
export const LISIBILITE = {
  caracteresParLigneIdeal: [45, 80] as const,
  caracteresParLigneMax: 90,
  interligneMin: 1.4,
  /** Taille minimale d'un texte de lecture (paragraphe), px. */
  tailleParagraphe: 15,
  /** Taille minimale de tout texte (mentions, crédits), px. */
  taillePetitTexte: 12,
} as const;
