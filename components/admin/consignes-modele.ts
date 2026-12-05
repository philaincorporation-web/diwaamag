// Surligne dans l'éditeur les consignes « [À compléter : …] » des modèles d'article (lib/modeles-article.ts),
// pour qu'aucune ne soit oubliée. Simple affichage : rien n'est ajouté au contenu enregistré.
import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PmNode } from "@tiptap/pm/model";

const cle = new PluginKey<DecorationSet>("consignesModele");
const MOTIF = /\[À compléter[^\]]*\]/g;

function decorations(doc: PmNode) {
  const liste: Decoration[] = [];
  doc.descendants((n, pos) => {
    if (!n.isText || !n.text?.includes("[À compléter")) return;
    for (const m of n.text.matchAll(MOTIF)) {
      liste.push(Decoration.inline(pos + m.index, pos + m.index + m[0].length, { class: "consigne-modele", title: "Consigne du modèle : à remplacer avant de publier" }));
    }
  });
  return DecorationSet.create(doc, liste);
}

export const ConsignesModele = Extension.create({
  name: "consignesModele",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: cle,
        state: {
          init: (_, etat) => decorations(etat.doc),
          apply: (tr, ancien) => (tr.docChanged ? decorations(tr.doc) : ancien),
        },
        props: { decorations: (etat) => cle.getState(etat) },
      }),
    ];
  },
});
