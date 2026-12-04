"use client";
// Bloc « Publicité » de l'éditeur d'article : marque l'emplacement d'une transition publicitaire (ART-02).
// Enregistré dans le contenu sous la forme { type: "encartPub", attrs: { publicite: <id> | null } } :
// null = campagne choisie automatiquement selon la priorité, sinon la campagne imposée par la rédaction.

import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type ReactNodeViewProps } from "@tiptap/react";
import { GripVertical, Megaphone, Trash2 } from "lucide-react";

export type CampagneTransition = { id: string; nom: string; annonceur: string; enLigne: boolean };

function VueEncartPub({ node, updateAttributes, deleteNode, selected, extension }: ReactNodeViewProps) {
  const campagnes = (extension.options as { campagnes: CampagneTransition[] }).campagnes;
  const valeur = (node.attrs.publicite as string | null) ?? "";
  const inconnue = valeur && !campagnes.some((c) => c.id === valeur);
  return (
    <NodeViewWrapper
      contentEditable={false}
      className={`not-prose my-6 flex flex-wrap items-center gap-3 border-2 border-dashed px-4 py-3 ${selected ? "border-or bg-or-clair/40" : "border-or/50 bg-fond-2"}`}
    >
      <span data-drag-handle className="cursor-grab text-texte-doux" title="Glisser pour déplacer">
        <GripVertical className="size-4" aria-hidden />
      </span>
      <Megaphone className="size-5 shrink-0 text-or-fonce" aria-hidden />
      <span className="font-titre text-xs uppercase tracking-[0.18em] text-or-fonce">Publicité · transition</span>
      <select
        value={valeur}
        onChange={(e) => updateAttributes({ publicite: e.target.value || null })}
        className="h-9 min-w-0 flex-1 border border-ligne bg-fond px-2 text-sm outline-none focus:border-or"
        aria-label="Campagne affichée à cet endroit"
      >
        <option value="">Automatique, selon la priorité des campagnes</option>
        {inconnue && <option value={valeur}>Campagne supprimée (remplacée automatiquement)</option>}
        {campagnes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.annonceur} : {c.nom}
            {c.enLigne ? "" : " (pas en ligne)"}
          </option>
        ))}
      </select>
      <button type="button" onClick={deleteNode} className="grid size-9 place-items-center text-danger hover:bg-danger hover:text-white" title="Retirer cette publicité" aria-label="Retirer cette publicité">
        <Trash2 className="size-4" />
      </button>
    </NodeViewWrapper>
  );
}

export const EncartPub = Node.create<{ campagnes: CampagneTransition[] }>({
  name: "encartPub",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addOptions() {
    return { campagnes: [] };
  },
  addAttributes() {
    return {
      publicite: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-publicite") || null,
        renderHTML: (attrs) => (attrs.publicite ? { "data-publicite": attrs.publicite } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-encart-pub]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-encart-pub": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(VueEncartPub);
  },
});
