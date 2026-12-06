// Conversion du résultat d'analyse (blocs éditoriaux) vers le format de contenu de l'éditeur
// (Tiptap JSON), celui qu'utilisent déjà l'éditeur du back-office et l'affichage public.
import { inlineMarkdown, type TiptapDoc, type TiptapNode } from "@/lib/content";
import type { Analyse, Bloc } from "./schema";

export type ImageResolue = { url: string; alt: string; legende: string | null; credit: string | null; role?: string | null };

const paragraphe = (texte: string): TiptapNode => {
  const contenu = inlineMarkdown(texte.trim());
  return contenu.length ? { type: "paragraph", content: contenu } : { type: "paragraph" };
};

/** Légende affichée sous l'image : « Légende — Crédit ». */
export function texteLegende(legende: string | null, credit: string | null) {
  return [legende?.trim(), credit?.trim() ? (credit.trim().startsWith("©") ? credit.trim() : `© ${credit.trim()}`) : ""].filter(Boolean).join(" · ");
}

/** Rôle de chaque image (extraite ou recadrée) d'après l'analyse : un portrait se place à côté du texte. */
export function rolesImages(analyse: Pick<Analyse, "images" | "zones">): Map<string, string> {
  return new Map([...analyse.images.map((i) => [i.imageId, i.role] as const), ...analyse.zones.map((z) => [z.id, z.role] as const)]);
}

/** Options de conversion selon le type d'article. */
export const optionsPourType = (type: string): OptionsConversion => ({ interview: type === "INTERVIEW" });

export type OptionsConversion = {
  /** Interview : un paragraphe qui commence par une question en gras devient « question » + réponse. */
  interview?: boolean;
  /** Regroupe chaque intertitre principal et ce qui le suit dans une section (navigateur de structure). */
  sections?: boolean;
};

const texteSimple = (texte: string): TiptapNode[] => [{ type: "text", text: texte.trim() }];

/** « **Question ?** Réponse… » → [question, réponse] ; null si le paragraphe ne commence pas par du gras. */
export function decouperQuestion(texte: string): [string, string] | null {
  const m = /^\s*\*\*([^*]+?)\*\*\s*([\s\S]*)$/.exec(texte);
  if (!m) return null;
  const question = m[1].trim();
  // Une question d'entretien fait au moins quelques mots (évite un simple mot en gras en tête de paragraphe).
  if (question.length < 8 && !question.endsWith("?")) return null;
  return [question, m[2].trim()];
}

function paragraphes(texte: string, options: OptionsConversion): TiptapNode[] {
  const sortie: TiptapNode[] = [];
  for (const morceau of texte.split(/\n{2,}/)) {
    if (!morceau.trim()) continue;
    const qr = options.interview ? decouperQuestion(morceau) : null;
    if (qr) {
      sortie.push({ type: "paragraph", attrs: { styleTexte: "question" }, content: inlineMarkdown(qr[0]) });
      if (qr[1]) sortie.push(paragraphe(qr[1]));
    } else sortie.push(paragraphe(morceau));
  }
  return sortie;
}

/** Regroupe chaque intertitre de niveau 2 et les blocs qui le suivent dans une section nommée d'après lui. */
function enSections(blocs: TiptapNode[]): TiptapNode[] {
  const sortie: TiptapNode[] = [];
  let courante: TiptapNode | null = null;
  for (const b of blocs) {
    if (b.type === "heading" && b.attrs?.level === 2) {
      const nom = (b.content ?? []).map((t) => t.text ?? "").join("").trim().slice(0, 80) || null;
      courante = { type: "section", attrs: { nom, espacement: "s" }, content: [b] };
      sortie.push(courante);
    } else if (courante) courante.content!.push(b);
    else sortie.push(b);
  }
  return sortie;
}

export function blocsVersTiptap(blocs: Bloc[], images: Map<string, ImageResolue>, options: OptionsConversion = {}): TiptapDoc {
  const contenu: TiptapNode[] = [];
  for (const b of blocs) {
    switch (b.type) {
      case "intertitre":
        if (b.texte.trim()) contenu.push({ type: "heading", attrs: { level: b.niveau === 3 ? 3 : 2 }, content: texteSimple(b.texte) });
        break;
      case "paragraphe":
        contenu.push(...paragraphes(b.texte, options));
        break;
      case "citation": {
        // Citation mise en exergue dans le PDF : variante « exergue », auteur en signature.
        if (!b.texte.trim()) break;
        const enfants = [paragraphe(b.texte)];
        if (b.attribution?.trim()) enfants.push({ type: "paragraph", attrs: { styleTexte: "signature" }, content: texteSimple(b.attribution) });
        contenu.push({ type: "blockquote", attrs: { variante: "exergue" }, content: enfants });
        break;
      }
      case "liste": {
        const elements = (b.elements ?? []).filter((e) => e.trim());
        if (!elements.length) break;
        contenu.push({
          type: b.ordonnee ? "orderedList" : "bulletList",
          content: elements.map((e) => ({ type: "listItem", content: [paragraphe(e)] })),
        });
        break;
      }
      case "encadre": {
        if (!b.texte.trim() && !b.titre?.trim()) break;
        const enfants: TiptapNode[] = [];
        if (b.titre?.trim()) enfants.push({ type: "heading", attrs: { level: 3 }, content: texteSimple(b.titre) });
        enfants.push(...paragraphes(b.texte, {}));
        contenu.push({ type: "encadre", attrs: { style: "or" }, content: enfants.length ? enfants : [{ type: "paragraph" }] });
        break;
      }
      case "chiffre": {
        // Chiffre clé : la valeur (titre) en grand, la légende (texte) dessous.
        const valeur = b.titre?.trim();
        if (!valeur) {
          contenu.push(...paragraphes(b.texte, {}));
          break;
        }
        const enfants: TiptapNode[] = [{ type: "paragraph", content: texteSimple(valeur) }];
        if (b.texte.trim()) enfants.push(paragraphe(b.texte));
        contenu.push({ type: "encadre", attrs: { style: "chiffre" }, content: enfants });
        break;
      }
      case "image": {
        const img = b.imageId ? images.get(b.imageId) : undefined;
        if (!img) break;
        const attrs: Record<string, unknown> = { src: img.url, alt: img.alt, title: img.legende?.trim() || null, credit: img.credit?.trim().replace(/^©\s*/, "") || null };
        // Un portrait accompagne le texte : petit, à droite (le texte l'entoure).
        if (img.role === "portrait") Object.assign(attrs, { taille: "petite", alignement: "droite" });
        contenu.push({ type: "image", attrs });
        break;
      }
    }
  }
  const corps = options.sections === false ? contenu : enSections(contenu);
  return { type: "doc", content: corps.length ? corps : [{ type: "paragraph" }] };
}
