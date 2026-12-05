// Blocs de mise en page de l'éditeur d'article : image réglable, colonnes, encadré.
// Le HTML produit dans l'éditeur porte les mêmes classes et attributs que le rendu du site
// (components/site/texte-riche.tsx) : la feuille de styles commune (globals.css) donne le même aspect.

import { Extension, Node, mergeAttributes, type Editor } from "@tiptap/react";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import ImageExt from "@tiptap/extension-image";
import type { Node as PmNode } from "@tiptap/pm/model";
import {
  CONTENU_INTERNE,
  lireAlignement,
  lireFormat,
  lirePoint,
  lireRepartition,
  lireStyleEncadre,
  lireTaille,
  nombreColonnes,
  type RepartitionColonnes,
  type StyleEncadre,
  REGLAGES_TEXTE,
  lireReglageTexte,
} from "@/lib/blocs";

/** Attribut enregistré dans le JSON et reporté en data-* dans le HTML de l'éditeur. */
function attribut(nom: string, defaut: string | null, lire?: (v: unknown) => string) {
  return {
    default: defaut,
    parseHTML: (el: HTMLElement) => el.getAttribute(`data-${nom}`) ?? defaut,
    renderHTML: (attrs: Record<string, unknown>) => {
      const v = attrs[nom];
      if (v === null || v === undefined || v === "") return {};
      return { [`data-${nom}`]: lire ? lire(v) : String(v) };
    },
  };
}

/** Image : taille, placement, cadrage, point de cadrage, crédit (la légende reste l'attribut « title »). */
export const ImageMiseEnPage = ImageExt.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      taille: attribut("taille", "pleine", lireTaille),
      alignement: attribut("alignement", "centre", lireAlignement),
      format: attribut("format", "original", lireFormat),
      point: attribut("point", "centre", lirePoint),
      credit: attribut("credit", null),
    };
  },
}).configure({ HTMLAttributes: { class: "max-w-full" } });

export const Colonne = Node.create({
  name: "colonne",
  content: CONTENU_INTERNE,
  isolating: true,
  parseHTML() {
    return [{ tag: "div[data-colonne]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-colonne": "", class: "bloc-colonne" }), 0];
  },
});

export const Colonnes = Node.create({
  name: "colonnes",
  group: "block",
  content: "colonne{2,3}",
  isolating: true,
  defining: true,
  addAttributes() {
    return { repartition: attribut("repartition", "1-1", lireRepartition) };
  },
  parseHTML() {
    return [{ tag: "div[data-colonnes]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-colonnes": "", class: "bloc-colonnes" }), 0];
  },
});

export const Encadre = Node.create({
  name: "encadre",
  group: "block",
  content: CONTENU_INTERNE,
  defining: true,
  addAttributes() {
    return { style: attribut("style", "or", lireStyleEncadre) };
  },
  parseHTML() {
    return [{ tag: "aside[data-encadre]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-encadre": "", class: "bloc-encadre" }), 0];
  },
});

/** Taille, alignement, style et couleur des paragraphes et intertitres (attributs data-*, comme sur le site). */
const StyleTexte = Extension.create({
  name: "styleTexte",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: Object.fromEntries(
          REGLAGES_TEXTE.map((r) => [
            r.attribut,
            {
              default: null,
              parseHTML: (el: HTMLElement) => lireReglageTexte(r.options, el.getAttribute(r.data)),
              renderHTML: (attrs: Record<string, unknown>) => {
                const v = lireReglageTexte(r.options, attrs[r.attribut]);
                return v ? { [r.data]: v } : {};
              },
            },
          ]),
        ),
      },
    ];
  },
});

export const BLOCS_MISE_EN_PAGE = [ImageMiseEnPage, Colonnes, Colonne, Encadre, StyleTexte];
// DeplacementBlocs est défini plus bas (raccourcis clavier) et ajouté à la liste des extensions par l'éditeur.

// ——— Commandes ———

/** Bloc « colonnes » ou « encadre » qui contient le curseur (le plus proche). */
export function blocParent(editor: Editor, nom: "colonnes" | "encadre"): { pos: number; node: PmNode } | null {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === nom) return { pos: $from.before(d), node };
  }
  return null;
}

const colonneVide = () => ({ type: "colonne", content: [{ type: "paragraph" }] });

export function insererColonnes(editor: Editor, repartition: RepartitionColonnes) {
  editor
    .chain()
    .focus()
    .insertContent({ type: "colonnes", attrs: { repartition }, content: Array.from({ length: nombreColonnes(repartition) }, colonneVide) })
    .run();
}

export function insererEncadre(editor: Editor, style: StyleEncadre) {
  editor
    .chain()
    .focus()
    .insertContent({
      type: "encadre",
      attrs: { style },
      content: [
        { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "À retenir" }] },
        { type: "paragraph" },
      ],
    })
    .run();
}

/**
 * Change la répartition des colonnes. Passer de 3 à 2 colonnes verse le contenu de la troisième à la fin de
 * la deuxième : rien n'est perdu.
 */
export function changerRepartition(editor: Editor, repartition: RepartitionColonnes) {
  const bloc = blocParent(editor, "colonnes");
  if (!bloc) return;
  const { schema } = editor.state;
  const colonnes: PmNode[] = [];
  bloc.node.forEach((c) => colonnes.push(c));
  const voulu = nombreColonnes(repartition);
  while (colonnes.length < voulu) colonnes.push(schema.nodes.colonne.create(null, schema.nodes.paragraph.create()));
  while (colonnes.length > voulu) {
    const derniere = colonnes.pop()!;
    const precedente = colonnes.pop()!;
    colonnes.push(precedente.copy(precedente.content.append(derniere.content)));
  }
  const nouveau = schema.nodes.colonnes.create({ ...bloc.node.attrs, repartition }, colonnes);
  editor.view.dispatch(editor.state.tr.replaceWith(bloc.pos, bloc.pos + bloc.node.nodeSize, nouveau));
}

export function changerStyleEncadre(editor: Editor, style: StyleEncadre) {
  const bloc = blocParent(editor, "encadre");
  if (!bloc) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(bloc.pos, undefined, { ...bloc.node.attrs, style }));
}

/** Supprime le bloc entier (colonnes ou encadré) qui contient le curseur. */
export function supprimerBloc(editor: Editor, nom: "colonnes" | "encadre") {
  const bloc = blocParent(editor, nom);
  if (!bloc) return;
  editor.chain().focus().deleteRange({ from: bloc.pos, to: bloc.pos + bloc.node.nodeSize }).run();
}

/** Ajoute un paragraphe vide après le bloc et y place le curseur (sortir d'un bloc en fin d'article). */
export function paragrapheApres(editor: Editor, nom: "colonnes" | "encadre") {
  const bloc = blocParent(editor, nom);
  if (!bloc) return;
  const apres = bloc.pos + bloc.node.nodeSize;
  editor.chain().focus().insertContentAt(apres, { type: "paragraph" }).setTextSelection(apres + 1).run();
}

// ——— Déplacement des blocs ———

/** Bloc de premier niveau qui contient la sélection (paragraphe, image, colonnes, encadré…). */
function blocCourant(state: EditorState): { pos: number; node: PmNode; index: number } | null {
  const sel = state.selection;
  if (sel instanceof NodeSelection && sel.$from.depth === 0) {
    return { pos: sel.from, node: sel.node, index: sel.$from.index(0) };
  }
  if (sel.$from.depth < 1) return null;
  return { pos: sel.$from.before(1), node: sel.$from.node(1), index: sel.$from.index(0) };
}

/**
 * Échange le bloc courant avec son voisin (sens -1 : vers le haut, 1 : vers le bas). Le curseur ou l'image
 * sélectionnée suivent le bloc déplacé.
 */
export function deplacerBloc(state: EditorState, dispatch: ((tr: Transaction) => void) | undefined, sens: -1 | 1): boolean {
  const bloc = blocCourant(state);
  if (!bloc) return false;
  const voisinIndex = bloc.index + sens;
  if (voisinIndex < 0 || voisinIndex >= state.doc.childCount) return false;
  if (!dispatch) return true;
  const voisin = state.doc.child(voisinIndex);
  const debut = sens === -1 ? bloc.pos - voisin.nodeSize : bloc.pos;
  const fin = sens === -1 ? bloc.pos + bloc.node.nodeSize : bloc.pos + bloc.node.nodeSize + voisin.nodeSize;
  const decalage = sens === -1 ? -voisin.nodeSize : voisin.nodeSize;
  const tr = state.tr.replaceWith(debut, fin, sens === -1 ? [bloc.node, voisin] : [voisin, bloc.node]);
  const sel = state.selection;
  tr.setSelection(
    sel instanceof NodeSelection ? NodeSelection.create(tr.doc, sel.from + decalage) : TextSelection.create(tr.doc, sel.from + decalage, sel.to + decalage),
  );
  dispatch(tr.scrollIntoView());
  return true;
}

/** Raccourcis Alt+↑ / Alt+↓ : monter ou descendre le bloc courant. */
export const DeplacementBlocs = Extension.create({
  name: "deplacementBlocs",
  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": ({ editor }) => deplacerBloc(editor.state, editor.view.dispatch, -1),
      "Alt-ArrowDown": ({ editor }) => deplacerBloc(editor.state, editor.view.dispatch, 1),
    };
  },
});
