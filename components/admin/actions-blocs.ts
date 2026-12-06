// Actions sur un bloc désigné par sa position : utilisées par le plan de l'article (Navigator), le menu du clic
// droit et le panneau Propriétés. Le presse-papiers des blocs et des styles est gardé dans le navigateur, si bien
// qu'un bloc copié dans un article peut être collé dans un autre.

import type { Editor } from "@tiptap/react";
import { Fragment, type Node as PmNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { REGLAGES_TEXTE } from "@/lib/blocs";

export function noeudA(editor: Editor, pos: number): PmNode | null {
  try {
    return editor.state.doc.nodeAt(pos);
  } catch {
    return null;
  }
}

/** Le bloc ou l'un de ses parents est-il verrouillé ? */
export function estVerrouille(editor: Editor, pos: number): boolean {
  const noeud = noeudA(editor, pos);
  if (noeud?.attrs.verrouille) return true;
  const $p = editor.state.doc.resolve(pos);
  for (let d = $p.depth; d > 0; d--) if ($p.node(d).attrs.verrouille) return true;
  return false;
}

/**
 * Première position, à partir de `pos` puis en remontant après les blocs parents, où `noeud` peut être inséré
 * (une section ne se place qu'au premier niveau ; une colonne seulement dans des colonnes).
 */
export function positionValide(doc: PmNode, pos: number, noeud: PmNode): number | null {
  let p = pos;
  for (;;) {
    const $p = doc.resolve(p);
    const i = $p.index();
    if ($p.parent.canReplace(i, i, Fragment.from(noeud))) return p;
    if ($p.depth === 0) return null;
    p = $p.after($p.depth);
  }
}

/** Place le curseur dans le bloc (ou le sélectionne) et le fait défiler à l'écran. */
export function allerAuBloc(editor: Editor, pos: number, defiler = true) {
  const noeud = noeudA(editor, pos);
  if (!noeud) return;
  const { doc } = editor.state;
  const selection = noeud.isTextblock
    ? TextSelection.create(doc, pos + 1 + noeud.content.size)
    : noeud.isAtom || noeud.isLeaf
      ? NodeSelection.create(doc, pos)
      : TextSelection.near(doc.resolve(pos + 1));
  editor.view.dispatch(editor.state.tr.setSelection(selection));
  editor.view.focus();
  if (!defiler) return;
  const dom = editor.view.nodeDOM(pos);
  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "center", behavior: "smooth" });
}

/** Insère `noeud` après le bloc à `pos` (ou après son parent s'il ne peut pas y aller) et y place le curseur. */
function insererApres(editor: Editor, pos: number, noeud: PmNode) {
  const cible = noeudA(editor, pos);
  if (!cible) return false;
  const ou = positionValide(editor.state.doc, pos + cible.nodeSize, noeud);
  if (ou === null) return false;
  const avant = editor.state.doc;
  editor.view.dispatch(editor.state.tr.insert(ou, noeud).scrollIntoView());
  if (editor.state.doc === avant) return false;
  allerAuBloc(editor, ou, false);
  return true;
}

/** Copie sans verrou ni identifiant (le plugin des identifiants en donne de nouveaux). */
function copieLibre(editor: Editor, noeud: PmNode): PmNode {
  const json = noeud.toJSON() as { attrs?: Record<string, unknown> };
  if (json.attrs) json.attrs = { ...json.attrs, bid: null, verrouille: false };
  return editor.schema.nodeFromJSON(json);
}

export function dupliquerBloc(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  if (noeud) insererApres(editor, pos, copieLibre(editor, noeud));
}

/** Supprime le bloc ; le conteneur (article, section, colonne) garde toujours au moins un paragraphe. */
export function supprimerBlocA(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  if (!noeud) return;
  const $p = editor.state.doc.resolve(pos);
  const tr = editor.state.tr;
  if ($p.parent.childCount === 1) tr.replaceWith(pos, pos + noeud.nodeSize, editor.schema.nodes.paragraph.create());
  else tr.delete(pos, pos + noeud.nodeSize);
  editor.view.dispatch(tr);
  editor.view.focus();
}

export function paragrapheApresA(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  if (!noeud) return;
  const ou = positionValide(editor.state.doc, pos + noeud.nodeSize, editor.schema.nodes.paragraph.create());
  if (ou === null) return;
  editor.chain().focus().insertContentAt(ou, { type: "paragraph" }).setTextSelection(ou + 1).run();
}

/** Peut-on monter (-1) ou descendre (1) le bloc parmi ses voisins ? */
export function peutDeplacer(editor: Editor, pos: number, sens: -1 | 1) {
  const $p = editor.state.doc.resolve(pos);
  const i = $p.index() + sens;
  return i >= 0 && i < $p.parent.childCount;
}

/** Échange le bloc avec son voisin du dessus (-1) ou du dessous (1). */
export function deplacerA(editor: Editor, pos: number, sens: -1 | 1) {
  const noeud = noeudA(editor, pos);
  if (!noeud || !peutDeplacer(editor, pos, sens)) return;
  const $p = editor.state.doc.resolve(pos);
  const voisin = $p.parent.child($p.index() + sens);
  const debut = sens === -1 ? pos - voisin.nodeSize : pos;
  const fin = pos + noeud.nodeSize + (sens === 1 ? voisin.nodeSize : 0);
  const tr = editor.state.tr.replaceWith(debut, fin, sens === -1 ? [noeud, voisin] : [voisin, noeud]);
  const avant = editor.state.doc;
  editor.view.dispatch(tr);
  if (editor.state.doc !== avant) allerAuBloc(editor, sens === -1 ? debut : debut + voisin.nodeSize);
}

export type Emplacement = "avant" | "apres" | "dedans";

/**
 * Déplace le bloc `source` avant, après ou à la fin de (« dedans ») du bloc `cible`. Refusé si la place ne
 * convient pas (une section dans une section, un bloc dans lui-même) ou si un verrou l'empêche.
 */
export function deplacerVers(editor: Editor, source: number, cible: number, ou: Emplacement): boolean {
  const { doc } = editor.state;
  const noeud = noeudA(editor, source);
  const noeudCible = noeudA(editor, cible);
  if (!noeud || !noeudCible) return false;
  const insertion = ou === "avant" ? cible : ou === "apres" ? cible + noeudCible.nodeSize : cible + noeudCible.nodeSize - 1;
  if (insertion >= source && insertion <= source + noeud.nodeSize) return false;
  const $i = doc.resolve(insertion);
  if (!$i.parent.canReplace($i.index(), $i.index(), Fragment.from(noeud))) return false;
  const $s = doc.resolve(source);
  // Des colonnes gardent au moins deux colonnes : on ne sort pas une colonne d'un bloc de deux.
  if ($s.parent.type.name === "colonnes" && $s.parent.childCount <= 2 && $s.parent !== $i.parent) return false;
  const tr = editor.state.tr.insert(insertion, noeud);
  const debut = tr.mapping.map(source);
  if ($s.parent.childCount === 1) tr.replaceWith(debut, debut + noeud.nodeSize, editor.schema.nodes.paragraph.create());
  else tr.delete(debut, debut + noeud.nodeSize);
  const arrivee = tr.mapping.slice(1).map(insertion, -1);
  editor.view.dispatch(tr.scrollIntoView());
  if (editor.state.doc === doc) return false;
  allerAuBloc(editor, arrivee, false);
  return true;
}

/** Masque (sur le site) ou verrouille le bloc, ou l'inverse. */
export function basculer(editor: Editor, pos: number, attribut: "masque" | "verrouille") {
  const noeud = noeudA(editor, pos);
  if (!noeud) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, [attribut]: !noeud.attrs[attribut] }));
}

// ——— Presse-papiers (navigateur) ———

const CLE_BLOC = "diwa:presse-papiers:bloc";
const CLE_STYLE = "diwa:presse-papiers:style";

function lire<T>(cle: string): T | null {
  try {
    const v = localStorage.getItem(cle);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

function ecrire(cle: string, valeur: unknown) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Stockage plein ou refusé : la copie est simplement perdue.
  }
}

export function copierBloc(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  if (noeud) ecrire(CLE_BLOC, noeud.toJSON());
}

/** Nom du bloc dans le presse-papiers, ou null s'il est vide. */
export function blocCopie(): string | null {
  const json = lire<{ type?: string }>(CLE_BLOC);
  return json?.type ?? null;
}

export function collerApres(editor: Editor, pos: number) {
  const json = lire<object>(CLE_BLOC);
  if (!json) return;
  try {
    insererApres(editor, pos, copieLibre(editor, editor.schema.nodeFromJSON(json)));
  } catch {
    // Bloc d'un format inconnu : ignoré.
  }
}

/** Réglages « de style » de chaque type de bloc (copiés et collés ensemble). */
const ATTRS_STYLE: Record<string, string[]> = {
  paragraph: REGLAGES_TEXTE.map((r) => r.attribut),
  heading: REGLAGES_TEXTE.map((r) => r.attribut),
  section: ["fond", "largeur", "espacement"],
  image: ["taille", "alignement", "format", "point"],
  encadre: ["style"],
  espaceur: ["hauteur"],
};

/** Famille de style : un paragraphe et un intertitre partagent leurs réglages de texte. */
const famille = (type: string) => (type === "heading" ? "paragraph" : type);

export function aDuStyle(type: string) {
  return type in ATTRS_STYLE;
}

export function copierStyle(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  const attrs = noeud && ATTRS_STYLE[noeud.type.name];
  if (!noeud || !attrs) return;
  ecrire(CLE_STYLE, { famille: famille(noeud.type.name), attrs: Object.fromEntries(attrs.map((a) => [a, noeud.attrs[a] ?? null])) });
}

/** Le style copié peut-il s'appliquer à ce type de bloc ? */
export function styleCompatible(type: string) {
  return lire<{ famille: string }>(CLE_STYLE)?.famille === famille(type);
}

export function collerStyle(editor: Editor, pos: number) {
  const noeud = noeudA(editor, pos);
  const style = lire<{ famille: string; attrs: Record<string, unknown> }>(CLE_STYLE);
  if (!noeud || !style || style.famille !== famille(noeud.type.name)) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, ...style.attrs }));
}
