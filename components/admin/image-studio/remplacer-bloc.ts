// Remplacement de l'image d'UN bloc par une version retouchée (les autres blocs et articles sont inchangés).
import type { Editor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import { lirePointFocal } from "@/lib/point-focal";
import type { PointImage } from "@/lib/blocs";
import type { ImageRetouchee } from "@/components/admin/image-studio/studio";

/** Position du bloc image sélectionné, notée à l'ouverture du studio. */
export function positionImageSelectionnee(editor: Editor): number | null {
  const s = editor.state.selection;
  return s instanceof NodeSelection && s.node.type.name === "image" ? s.from : null;
}

/** Point focal → réglage « partie gardée » des blocs image (5 positions). */
export function pointBloc(v: string | null): PointImage | null {
  const p = lirePointFocal(v);
  if (!p) return null;
  if (p.y <= 33) return "haut";
  if (p.y >= 67) return "bas";
  if (p.x <= 33) return "gauche";
  if (p.x >= 67) return "droite";
  return "centre";
}

/**
 * Remplace l'image du bloc. Le studio a pu rester ouvert longtemps : si le document a changé, le bloc est retrouvé par
 * son ancienne adresse (premier bloc qui l'utilise encore). Annulable par Ctrl+Z comme toute modification.
 */
export function remplacerImageBloc(editor: Editor, pos: number | null, srcInitial: string, i: ImageRetouchee) {
  const doc = editor.state.doc;
  let cible: number | null = null;
  const noeud = pos != null ? doc.nodeAt(pos) : null;
  if (noeud?.type.name === "image" && noeud.attrs.src === srcInitial) cible = pos;
  else
    doc.descendants((n, p) => {
      if (cible != null) return false;
      if (n.type.name === "image" && n.attrs.src === srcInitial) cible = p;
    });
  if (cible == null) return false;
  const actuel = doc.nodeAt(cible)!;
  const point = pointBloc(i.pointFocal);
  editor.view.dispatch(
    editor.state.tr.setNodeMarkup(cible, undefined, {
      ...actuel.attrs,
      src: i.url,
      alt: i.alt || actuel.attrs.alt,
      title: i.legende || actuel.attrs.title,
      credit: i.credit || actuel.attrs.credit,
      ...(point && { point }),
    }),
  );
  return true;
}
