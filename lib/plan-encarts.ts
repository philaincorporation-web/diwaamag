// Placement des encarts publicitaires dans le corps d'un article : partagé par le site (components/site/texte-riche.tsx)
// et l'éditeur (transitions automatiques montrées en fantôme), pour que l'aperçu corresponde exactement au site.
import type { TiptapNode } from "@/lib/content";

/**
 * Blocs du corps « à plat » : le contenu de chaque section remplace la section. Les encarts se placent ainsi entre
 * les blocs d'une section comme entre ceux de l'article ; un article sans section est inchangé.
 */
export function blocsAPlat(blocs: TiptapNode[]): TiptapNode[] {
  return blocs.flatMap((b) => (b.type === "section" ? (b.content ?? []) : [b]));
}

/** Nombre minimal de transitions publicitaires dans un article (complétées automatiquement). */
export const TRANSITIONS_MINIMUM = 3;

/**
 * Plan des encarts du corps :
 * - transitions (ART-02) : les blocs « Publicité » placés par la rédaction, complétés jusqu'au minimum par
 *   des transitions automatiques réparties régulièrement après des paragraphes (jamais en toute fin de texte,
 *   jamais collées à une autre) ;
 * - pavés mobiles (COL-01) : un pavé entre deux transitions éloignées, et un après la dernière.
 */
export function planEncarts(blocs: TiptapNode[], minimum: number) {
  const marqueurs = blocs.flatMap((b, i) => (b.type === "encartPub" ? [i] : []));
  const occupes = [...marqueurs];
  const libre = (i: number) => occupes.every((j) => Math.abs(j - i) >= 2);
  // Insertion après un paragraphe, à partir du 2e bloc, jamais après le dernier, ni entre une question
  // d'interview et sa réponse.
  const candidats = blocs.flatMap((b, i) => (b.type === "paragraph" && b.attrs?.styleTexte !== "question" && i >= 1 && i < blocs.length - 1 ? [i] : []));

  const automatiques: number[] = [];
  const manque = Math.max(0, minimum - marqueurs.length);
  for (let k = 1; k <= manque; k++) {
    const vise = Math.round((k * candidats.length) / (manque + 1)) - 1;
    for (const d of [0, 1, -1, 2, -2, 3, -3]) {
      const c = candidats[vise + d];
      if (c !== undefined && libre(c)) {
        automatiques.push(c);
        occupes.push(c);
        break;
      }
    }
  }

  // Transitions dans l'ordre du texte (un marqueur occupe son bloc, une automatique suit le sien).
  const transitions = [...marqueurs.map((i) => ({ i, marqueur: true })), ...automatiques.map((i) => ({ i, marqueur: false }))].sort((a, b) => a.i - b.i);

  const mobiles: number[] = [];
  const bornes = [...transitions.map((t) => t.i), blocs.length - 1];
  for (let k = 0; k < transitions.length; k++) {
    const [debut, fin] = [bornes[k], bornes[k + 1]];
    if (fin - debut < 4) continue;
    const milieu = Math.round((debut + fin) / 2);
    const c = candidats.filter((i) => i > debut + 1 && i < fin - 1).sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))[0];
    if (c !== undefined && libre(c)) {
      mobiles.push(c);
      occupes.push(c);
    }
  }
  return { transitions, mobiles };
}
