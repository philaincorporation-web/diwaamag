// Transitions publicitaires automatiques montrées dans l'éditeur : le site complète les blocs « Publicité » placés par
// la rédaction jusqu'au minimum (lib/plan-encarts.ts). L'éditeur les affiche aux mêmes endroits, en pointillés gris,
// avec un bouton « Fixer ici » qui les transforme en vrai bloc « Publicité ». Rien n'est ajouté au contenu enregistré.
import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Node as PmNode } from "@tiptap/pm/model";
import type { TiptapNode } from "@/lib/content";
import { planEncarts } from "@/lib/plan-encarts";

const cle = new PluginKey<DecorationSet>("transitionsAuto");

/**
 * Positions (fin du bloc) où le site ajoutera une transition automatique. Comme sur le site (blocsAPlat), les blocs
 * d'une section comptent comme ceux de l'article ; les blocs masqués sont ignorés.
 */
export function positionsTransitionsAuto(doc: PmNode, minimum: number) {
  const blocs: TiptapNode[] = [];
  const fins: number[] = [];
  // Les blocs masqués ne sont pas publiés : ils ne comptent pas.
  doc.forEach((n, decalage) => {
    if (n.attrs.masque) return;
    if (n.type.name === "section") {
      n.forEach((c, d) => {
        if (c.attrs.masque) return;
        blocs.push({ type: c.type.name, attrs: { styleTexte: c.attrs.styleTexte } });
        fins.push(decalage + 1 + d + c.nodeSize);
      });
      return;
    }
    blocs.push({ type: n.type.name, attrs: { styleTexte: n.attrs.styleTexte } });
    fins.push(decalage + n.nodeSize);
  });
  return planEncarts(blocs, minimum)
    .transitions.filter((t) => !t.marqueur)
    .map((t) => fins[t.i]);
}

function fantome(view: EditorView, getPos: () => number | undefined) {
  const boite = document.createElement("div");
  boite.contentEditable = "false";
  boite.dataset.transitionAuto = "";
  boite.className = "not-prose flex flex-wrap items-center gap-3 border-2 border-dashed border-texte-doux/40 bg-fond-2/60 px-4 py-3 text-sm text-texte-doux select-none";
  const texte = document.createElement("span");
  texte.className = "min-w-0 flex-1";
  texte.innerHTML =
    '<strong class="font-titre text-xs uppercase tracking-[0.18em]">Publicité automatique</strong><br />' +
    "<span class=\"text-xs\">Ajoutée ici par le site (minimum 3 transitions, sauf contenu partenaire). Fixez-la pour la déplacer ou choisir la campagne.</span>";
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = "Fixer ici";
  bouton.className = "h-8 shrink-0 border border-or px-3 text-xs font-semibold text-encre hover:bg-or hover:text-noir";
  bouton.addEventListener("mousedown", (e) => e.preventDefault());
  bouton.addEventListener("click", () => {
    const pos = getPos();
    const type = view.state.schema.nodes.encartPub;
    if (pos === undefined || !type) return;
    view.dispatch(view.state.tr.insert(pos, type.create()).scrollIntoView());
    view.focus();
  });
  boite.append(texte, bouton);
  return boite;
}

function decorations(doc: PmNode, minimum: number) {
  if (minimum <= 0) return DecorationSet.empty;
  return DecorationSet.create(
    doc,
    positionsTransitionsAuto(doc, minimum).map((pos, k) =>
      Decoration.widget(pos, fantome, { side: 1, key: `transition-auto-${k}-${pos}`, ignoreSelection: true, stopEvent: () => true }),
    ),
  );
}

export const TransitionsAuto = Extension.create<{ minimum: number }>({
  name: "transitionsAuto",
  addOptions() {
    return { minimum: 0 };
  },
  addProseMirrorPlugins() {
    const minimum = this.options.minimum;
    return [
      new Plugin<DecorationSet>({
        key: cle,
        state: {
          init: (_, etat) => decorations(etat.doc, minimum),
          apply: (tr, ancien) => (tr.docChanged ? decorations(tr.doc, minimum) : ancien),
        },
        props: {
          decorations: (etat) => cle.getState(etat),
        },
      }),
    ];
  },
});
