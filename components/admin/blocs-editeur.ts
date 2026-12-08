// Blocs de mise en page de l'éditeur d'article : section, image réglable, colonnes, encadré, espaceur.
// Le HTML produit dans l'éditeur porte les mêmes classes et attributs que le rendu du site
// (components/site/texte-riche.tsx) : la feuille de styles commune (globals.css) donne le même aspect.

import { Extension, Node, ReactNodeViewRenderer, mergeAttributes, type Editor } from "@tiptap/react";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import ImageExt from "@tiptap/extension-image";
import type { Node as PmNode } from "@tiptap/pm/model";
import { VueImage, attributsFigure } from "@/components/admin/image-editeur";
import {
  CONTENU_INTERNE,
  CONTENU_COLONNE,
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
  CONTENU_DOCUMENT,
  CONTENU_SECTION,
  lireFondSection,
  lireLargeurSection,
  lireEspacementSection,
  lireHauteurEspaceur,
  lireEmpilement,
  attributVariante,
  lireCadrage,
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

/**
 * Image : taille, placement, cadrage, point de cadrage, cadrage manuel (« x,y »), crédit (la légende reste
 * l'attribut « title »). Affichée comme sur le site, légende et crédit modifiables sous l'image (image-editeur.tsx).
 */
export const ImageMiseEnPage = ImageExt.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      taille: attribut("taille", "pleine", lireTaille),
      alignement: attribut("alignement", "centre", lireAlignement),
      format: attribut("format", "original", lireFormat),
      point: attribut("point", "centre", lirePoint),
      cadrage: attribut("cadrage", null, (v) => (lireCadrage(v) ? String(v) : "")),
      credit: attribut("credit", null),
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(VueImage, { as: "figure", className: "bloc-image", attrs: attributsFigure });
  },
}).configure({ HTMLAttributes: { class: "max-w-full" } });

export const Colonne = Node.create({
  name: "colonne",
  content: CONTENU_COLONNE,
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
  content: "colonne{2,4}",
  isolating: true,
  defining: true,
  addAttributes() {
    return {
      repartition: attribut("repartition", "1-1", lireRepartition),
      empilement: { ...attribut("empilement", "normal", lireEmpilement), renderHTML: (a: Record<string, unknown>) => (lireEmpilement(a.empilement) === "inverse" ? { "data-empilement": "inverse" } : {}) },
    };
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

/** Racine de l'article : des blocs ordinaires et des sections (remplace le document de StarterKit). */
export const DocumentArticle = Node.create({
  name: "doc",
  topNode: true,
  content: CONTENU_DOCUMENT,
});

/**
 * Section : regroupe des blocs (colonnes comprises) sous un fond, une largeur et un espacement communs.
 * Son nom ne sert qu'à l'éditeur (plan de l'article) ; les valeurs par défaut ne sont pas écrites dans le HTML.
 */
export const Section = Node.create({
  name: "section",
  group: "section",
  content: CONTENU_SECTION,
  defining: true,
  isolating: true,
  addAttributes() {
    return {
      nom: attribut("nom", null),
      ancre: attribut("ancre", null),
      fond: { ...attribut("fond", "aucun", lireFondSection), renderHTML: (a: Record<string, unknown>) => (lireFondSection(a.fond) === "aucun" ? {} : { "data-fond": lireFondSection(a.fond) }) },
      largeur: { ...attribut("largeur", "normale", lireLargeurSection), renderHTML: (a: Record<string, unknown>) => (lireLargeurSection(a.largeur) === "normale" ? {} : { "data-largeur": lireLargeurSection(a.largeur) }) },
      espacement: { ...attribut("espacement", "m", lireEspacementSection), renderHTML: (a: Record<string, unknown>) => (lireEspacementSection(a.espacement) === "m" ? {} : { "data-espacement": lireEspacementSection(a.espacement) }) },
    };
  },
  parseHTML() {
    return [{ tag: "section[data-section]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["section", mergeAttributes(HTMLAttributes, { "data-section": "", class: "bloc-section" }), 0];
  },
});

/** Espaceur : un blanc vertical de hauteur réglable (paliers). */
export const Espaceur = Node.create({
  name: "espaceur",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return { hauteur: attribut("hauteur", "m", lireHauteurEspaceur) };
  },
  parseHTML() {
    return [{ tag: "div[data-espaceur]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-espaceur": "", class: "bloc-espaceur", "aria-hidden": "true" })];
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

/** Variantes magazine : exergue (citation), chronologie et sources (listes). */
const variante = (type: string) => ({
  variante: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-variante"),
    renderHTML: (attrs: Record<string, unknown>) => attributVariante(type, attrs.variante),
  },
});
const Variantes = Extension.create({
  name: "variantes",
  addGlobalAttributes() {
    return [
      { types: ["blockquote"], attributes: variante("blockquote") },
      { types: ["bulletList", "orderedList"], attributes: variante("bulletList") },
    ];
  },
});

/**
 * « Lire aussi » : carte vers un autre article publié (choisi dans le panneau Propriétés). Le titre, l'image et la
 * rubrique sont copiés au moment du choix : la carte s'affiche sans requête supplémentaire.
 */
export const LireAussi = Node.create({
  name: "lireAussi",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      slug: attribut("slug", null),
      titre: attribut("titre", null),
      image: attribut("image", null),
      rubrique: attribut("rubrique", null),
    };
  },
  parseHTML() {
    return [{ tag: "aside[data-lire-aussi]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const titre = node.attrs.titre ? String(node.attrs.titre) : "Choisissez l'article dans le panneau Propriétés (onglet Contenu)";
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-lire-aussi": "", class: "bloc-lire-aussi" }),
      ...(node.attrs.image ? [["img", { src: String(node.attrs.image), alt: "", class: "bloc-lire-aussi-image" }]] : []),
      [
        "span",
        { class: "bloc-lire-aussi-texte" },
        ["span", { class: "bloc-lire-aussi-libelle" }, node.attrs.rubrique ? `Lire aussi · ${node.attrs.rubrique}` : "Lire aussi"],
        ["span", { class: "bloc-lire-aussi-titre" }, titre],
      ],
    ];
  },
});

export const BLOCS_MISE_EN_PAGE = [DocumentArticle, Section, Espaceur, ImageMiseEnPage, Colonnes, Colonne, Encadre, StyleTexte, Variantes, LireAussi];
// DeplacementBlocs est défini plus bas (raccourcis clavier) et ajouté à la liste des extensions par l'éditeur.

// ——— Commandes ———

/** Bloc « colonnes » ou « encadre » qui contient le curseur (le plus proche). */
export function blocParent(editor: Editor, nom: "colonnes" | "encadre" | "section"): { pos: number; node: PmNode } | null {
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
export function changerRepartition(editor: Editor, repartition: RepartitionColonnes, bloc = blocParent(editor, "colonnes")) {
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

/** Change un réglage de la section qui contient le curseur (nom, fond, largeur, espacement). */
export function changerSection(editor: Editor, attrs: Record<string, string | null>) {
  const bloc = blocParent(editor, "section");
  if (!bloc) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(bloc.pos, undefined, { ...bloc.node.attrs, ...attrs }));
}

/** Retire la section qui contient le curseur en gardant son contenu à la même place. */
export function retirerSection(editor: Editor, bloc = blocParent(editor, "section")) {
  if (!bloc) return;
  editor.view.dispatch(editor.state.tr.replaceWith(bloc.pos, bloc.pos + bloc.node.nodeSize, bloc.node.content));
  editor.view.focus();
}

export function changerStyleEncadre(editor: Editor, style: StyleEncadre) {
  const bloc = blocParent(editor, "encadre");
  if (!bloc) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(bloc.pos, undefined, { ...bloc.node.attrs, style }));
}

/** Supprime le bloc entier (colonnes ou encadré) qui contient le curseur. */
export function supprimerBloc(editor: Editor, nom: "colonnes" | "encadre" | "section") {
  const bloc = blocParent(editor, nom);
  if (!bloc) return;
  editor.chain().focus().deleteRange({ from: bloc.pos, to: bloc.pos + bloc.node.nodeSize }).run();
}

/** Ajoute un paragraphe vide après le bloc et y place le curseur (sortir d'un bloc en fin d'article). */
export function paragrapheApres(editor: Editor, nom: "colonnes" | "encadre" | "section") {
  const bloc = blocParent(editor, nom);
  if (!bloc) return;
  const apres = bloc.pos + bloc.node.nodeSize;
  editor.chain().focus().insertContentAt(apres, { type: "paragraph" }).setTextSelection(apres + 1).run();
}

// ——— Déplacement des blocs ———

/**
 * Bloc qui contient la sélection, au niveau de l'article ou, dans une section, au niveau de la section
 * (paragraphe, image, colonnes, encadré…). Une section sélectionnée entière se déplace dans l'article.
 */
function blocCourant(state: EditorState): { pos: number; node: PmNode; index: number; parent: PmNode } | null {
  const sel = state.selection;
  const $f = sel.$from;
  const dansSection = $f.depth >= 1 && $f.node(1).type.name === "section";
  if (sel instanceof NodeSelection && ($f.depth === 0 || ($f.depth === 1 && dansSection))) {
    return { pos: sel.from, node: sel.node, index: $f.index($f.depth), parent: $f.parent };
  }
  const d = dansSection ? 2 : 1;
  if ($f.depth < d) return null;
  return { pos: $f.before(d), node: $f.node(d), index: $f.index(d - 1), parent: $f.node(d - 1) };
}

/**
 * Échange le bloc courant avec son voisin (sens -1 : vers le haut, 1 : vers le bas). Le curseur ou l'image
 * sélectionnée suivent le bloc déplacé.
 */
export function deplacerBloc(state: EditorState, dispatch: ((tr: Transaction) => void) | undefined, sens: -1 | 1): boolean {
  const bloc = blocCourant(state);
  if (!bloc) return false;
  const voisinIndex = bloc.index + sens;
  if (voisinIndex < 0 || voisinIndex >= bloc.parent.childCount) return false;
  if (!dispatch) return true;
  const voisin = bloc.parent.child(voisinIndex);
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
