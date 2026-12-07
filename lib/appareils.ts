// Réglages par appareil des blocs d'article (onglet « Responsive » de l'éditeur).
// - « cacher » : appareils sur lesquels le bloc n'est pas affiché (ordinateur, tablette, téléphone) ;
// - « appareils » : valeurs propres à la tablette et au téléphone ({ tablette: { tailleTexte: "petite" }, … }).
//   La tablette reprend l'ordinateur, le téléphone reprend la tablette, sauf réglage contraire.
// Le site applique ces réglages selon la largeur de l'écran ; l'éditeur selon l'aperçu choisi (data-apercu).
// Une seule table produit les deux jeux de règles CSS (cssAppareils), pour qu'ils ne divergent jamais.

import { ALIGNEMENTS_TEXTE, HAUTEURS_ESPACEUR, TAILLES_TEXTE } from "@/lib/blocs";

type Option = { valeur: string; libelle: string };

export const APPAREILS = [
  { valeur: "ordinateur", libelle: "Ordinateur", media: "(min-width: 1024px)" },
  { valeur: "tablette", libelle: "Tablette", media: "(min-width: 640px) and (max-width: 1023px)" },
  { valeur: "telephone", libelle: "Téléphone", media: "(max-width: 639px)" },
] as const;
export type Appareil = (typeof APPAREILS)[number]["valeur"];
/** Appareils qui ont leurs propres réglages (l'ordinateur prend ceux de l'onglet Style). */
export type AppareilAdapte = Exclude<Appareil, "ordinateur">;
export const APPAREILS_ADAPTES: AppareilAdapte[] = ["tablette", "telephone"];

/** Écrans concernés par les réglages d'un appareil (ceux de la tablette valent aussi pour le téléphone). */
const MEDIA_REGLAGES: Record<AppareilAdapte, string> = { tablette: "(max-width: 1023px)", telephone: "(max-width: 639px)" };
const APERCUS_REGLAGES: Record<AppareilAdapte, string> = {
  tablette: '.editeur:is([data-apercu="tablette"], [data-apercu="telephone"])',
  telephone: '.editeur[data-apercu="telephone"]',
};

export type ReglageAppareil = { cle: string; data: string; libelle: string; types: string[]; options: readonly Option[] };

export const REGLAGES_APPAREIL: ReglageAppareil[] = [
  { cle: "tailleTexte", data: "data-taille-texte", libelle: "Taille du texte", types: ["paragraph", "heading"], options: TAILLES_TEXTE },
  { cle: "alignTexte", data: "data-align-texte", libelle: "Alignement", types: ["paragraph", "heading"], options: ALIGNEMENTS_TEXTE.filter((o) => o.valeur !== "defaut") },
  { cle: "hauteur", data: "data-hauteur", libelle: "Hauteur", types: ["espaceur"], options: [...HAUTEURS_ESPACEUR, { valeur: "aucune", libelle: "Aucune" }] },
];

export type ValeursAppareils = Partial<Record<AppareilAdapte, Record<string, string>>>;

/** Valeurs par appareil valides seulement (le JSON enregistré peut venir d'ailleurs). */
export function lireAppareils(v: unknown): ValeursAppareils {
  const res: ValeursAppareils = {};
  if (!v || typeof v !== "object") return res;
  for (const a of APPAREILS_ADAPTES) {
    const brut = (v as Record<string, unknown>)[a];
    if (!brut || typeof brut !== "object") continue;
    const valeurs: Record<string, string> = {};
    for (const r of REGLAGES_APPAREIL) {
      const x = (brut as Record<string, unknown>)[r.cle];
      if (typeof x === "string" && r.options.some((o) => o.valeur === x)) valeurs[r.cle] = x;
    }
    if (Object.keys(valeurs).length) res[a] = valeurs;
  }
  return res;
}

/** Appareils sur lesquels le bloc est caché. */
export function lireCacher(v: unknown): Appareil[] {
  const liste = typeof v === "string" ? v.split(/\s+/) : [];
  return APPAREILS.map((a) => a.valeur).filter((a) => liste.includes(a));
}

/** Attributs data-* d'un bloc pour ses réglages par appareil (site et éditeur). */
export function attributsAppareils(attrs: Record<string, unknown> | undefined): Record<string, string> {
  const res: Record<string, string> = {};
  const cacher = lireCacher(attrs?.cacher);
  if (cacher.length) res["data-cacher"] = cacher.join(" ");
  const valeurs = lireAppareils(attrs?.appareils);
  for (const a of APPAREILS_ADAPTES) {
    for (const r of REGLAGES_APPAREIL) {
      const v = valeurs[a]?.[r.cle];
      if (v) res[`${r.data}-${a}`] = v;
    }
  }
  return res;
}

/** Le document a-t-il des réglages par appareil (sinon, inutile d'envoyer leur feuille de styles) ? */
export function utiliseAppareils(n: { attrs?: Record<string, unknown>; content?: unknown[] }): boolean {
  if (n.attrs?.cacher || n.attrs?.appareils || n.attrs?.empilement === "inverse") return true;
  return (n.content ?? []).some((c) => utiliseAppareils(c as { attrs?: Record<string, unknown>; content?: unknown[] }));
}

/** Relit les réglages par appareil depuis le HTML (copier-coller dans l'éditeur). */
export function appareilsDepuisHtml(el: HTMLElement): ValeursAppareils | null {
  const brut: Record<string, Record<string, string>> = {};
  for (const a of APPAREILS_ADAPTES) {
    for (const r of REGLAGES_APPAREIL) {
      const v = el.getAttribute(`${r.data}-${a}`);
      if (v) (brut[a] ??= {})[r.cle] = v;
    }
  }
  const valeurs = lireAppareils(brut);
  return Object.keys(valeurs).length ? valeurs : null;
}

// ——— Feuille de styles ———

/** Déclarations CSS d'une valeur de réglage, par sélecteur (relatif à .corps-article). */
function declarations(cle: string, valeur: string, appareil: AppareilAdapte): [string, string][] {
  if (cle === "alignTexte") {
    const d: Record<string, string> = {
      gauche: "text-align: left",
      centre: "text-align: center",
      droite: "text-align: right",
      justifie: "text-align: justify; text-justify: inter-word; hyphens: auto",
    };
    return d[valeur] ? [["", d[valeur]]] : [];
  }
  if (cle === "hauteur") {
    const h: Record<string, string> = { aucune: "0", s: "1.5rem", m: "3rem", l: "5rem", xl: "8rem" };
    return h[valeur] ? [[".bloc-espaceur", `height: ${h[valeur]}`]] : [];
  }
  if (cle === "tailleTexte") {
    // Tailles « normales » propres à chaque écran (voir globals.css, petits écrans).
    const tel = appareil === "telephone";
    const tailles: Record<string, Record<string, string>> = {
      p: {
        normale: "font-size: 1em; line-height: inherit",
        petite: "font-size: 0.9em",
        grande: "font-size: 1.2em; line-height: 1.65",
        "tres-grande": "font-size: clamp(1.25em, 4.5cqi, 1.5em); line-height: 1.45",
      },
      h2: {
        normale: `font-size: ${tel ? "1.375rem" : "1.625rem"}; line-height: 1.25`,
        petite: "font-size: 1.3rem",
        grande: "font-size: clamp(1.75rem, 6cqi, 2.125rem)",
        "tres-grande": "font-size: clamp(2rem, 8cqi, 2.75rem); line-height: 1.15",
      },
      h3: {
        normale: `font-size: ${tel ? "1.0625rem" : "1.25rem"}; line-height: 1.3`,
        petite: "font-size: 1.0625rem",
        grande: "font-size: clamp(1.375rem, 5cqi, 1.625rem)",
        "tres-grande": "font-size: clamp(1.5rem, 6.5cqi, 2rem); line-height: 1.2",
      },
    };
    return Object.entries(tailles).flatMap(([balise, t]) => (t[valeur] ? [[balise, t[valeur]] as [string, string]] : []));
  }
  return [];
}

/** Ajustements « petits écrans » du site (globals.css), repris dans l'aperçu Téléphone de l'éditeur. */
// Spécificité basse (comme sur le site) : une taille choisie dans l'onglet Style l'emporte toujours.
const T = ':where(.editeur[data-apercu="telephone"]) div.corps-article';
const PETITS_ECRANS_EDITEUR = `
${T} { line-height: 1.75; }
${T} > p, ${T} :where(.bloc-section) > p { text-align: var(--sg-p-align-telephone, left); }
${T} > * + *, ${T} :where(.bloc-section) > * + * { margin-top: 1.1em; }
${T} h2 { font-size: 1.375rem; margin-top: 1.7em; }
${T} h3 { font-size: 1.0625rem; margin-top: 1.5em; }
${T} blockquote { font-size: 1.0625rem; padding: 1em 1.1em 1em 1.25em; margin: 1.6em 0; }`;

/**
 * Règles CSS des réglages par appareil : sur le site selon la largeur de l'écran, dans l'éditeur selon l'aperçu.
 * Les blocs cachés disparaissent du site ; dans l'éditeur, ils restent visibles mais estompés. Les règles du site
 * excluent l'éditeur (.ProseMirror), qui ne suit que l'aperçu choisi.
 */
export function cssAppareils(cible: "site" | "editeur"): string {
  const site: string[] = [];
  const editeur: string[] = [PETITS_ECRANS_EDITEUR];
  for (const a of APPAREILS) {
    site.push(`@media ${a.media} { :root .corps-article:not(.ProseMirror) [data-cacher~="${a.valeur}"] { display: none !important; } }`);
    editeur.push(
      `.editeur[data-apercu="${a.valeur}"] .corps-article [data-cacher~="${a.valeur}"] { opacity: 0.35; outline: 1px dashed var(--texte-doux); outline-offset: 2px; }`,
    );
  }
  for (const a of APPAREILS_ADAPTES) {
    const regles: [string, string][] = [];
    for (const r of REGLAGES_APPAREIL) {
      for (const o of r.options) {
        for (const [balise, decl] of declarations(r.cle, o.valeur, a)) regles.push([`${balise}[${r.data}-${a}="${o.valeur}"]`, decl]);
      }
    }
    site.push(`@media ${MEDIA_REGLAGES[a]} {\n${regles.map(([s, d]) => `  :root .corps-article:not(.ProseMirror) ${s} { ${d}; }`).join("\n")}\n}`);
    editeur.push(regles.map(([s, d]) => `${APERCUS_REGLAGES[a]} .corps-article ${s} { ${d}; }`).join("\n"));
  }
  return `${(cible === "site" ? site : editeur).join("\n")}\n`;
}
