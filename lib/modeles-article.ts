// Modèles d'article proposés à la création : une structure toute prête (intertitres, encadrés, colonnes) dont les
// consignes « [À compléter : …] » sont à remplacer. Tant qu'il en reste, la publication est refusée.
import type { TiptapDoc, TiptapNode } from "@/lib/content";
import { texteBrut } from "@/lib/content";

type Type = "ACTUALITE" | "INTERVIEW" | "DOSSIER" | "VIDEO";

export type ModeleArticle = { id: string; nom: string; description: string; type: Type; contenu: () => TiptapDoc };

const CONSIGNE = "[À compléter";
const c = (texte: string) => `${CONSIGNE} : ${texte}]`;

const texte = (t: string, attrs?: Record<string, string>): TiptapNode => ({ type: "paragraph", ...(attrs ? { attrs } : {}), content: [{ type: "text", text: t }] });
const accroche = (t: string) => texte(t, { styleTexte: "accroche", tailleTexte: "grande" });
const inter = (t: string, niveau = 2): TiptapNode => ({ type: "heading", attrs: { level: niveau }, content: [{ type: "text", text: t }] });
const citation = (t: string): TiptapNode => ({ type: "blockquote", content: [texte(t)] });
const puces = (...items: string[]): TiptapNode => ({ type: "bulletList", content: items.map((i) => ({ type: "listItem", content: [texte(i)] })) });
const encadre = (style: string, ...contenu: TiptapNode[]): TiptapNode => ({ type: "encadre", attrs: { style }, content: contenu });
const colonnes = (repartition: string, ...cols: TiptapNode[][]): TiptapNode => ({
  type: "colonnes",
  attrs: { repartition },
  content: cols.map((contenu) => ({ type: "colonne", content: contenu })),
});
const doc = (...content: TiptapNode[]): TiptapDoc => ({ type: "doc", content });

const chiffre = (n: number): TiptapNode[] => [
  texte(c(`chiffre ${n}`), { tailleTexte: "tres-grande", couleurTexte: "or", styleTexte: "accroche", alignTexte: "centre" }),
  texte(c("ce que mesure ce chiffre, et sa source"), { tailleTexte: "petite", alignTexte: "centre" }),
];

export const MODELES_ARTICLE: ModeleArticle[] = [
  {
    id: "actualite",
    nom: "Actualité",
    description: "Accroche, contexte, faits, citation, suite attendue.",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'essentiel en deux phrases : qui, quoi, quand, où")),
        texte(c("le contexte : pourquoi c'est important maintenant")),
        inter(c("intertitre sur les faits")),
        texte(c("les faits, chiffres et réactions")),
        citation(c("une citation forte, avec son auteur")),
        inter("Et maintenant ?"),
        texte(c("les prochaines étapes, dates ou enjeux")),
      ),
  },
  {
    id: "interview",
    nom: "Interview",
    description: "Présentation, encadré « Qui est-ce ? », questions-réponses.",
    type: "INTERVIEW",
    contenu: () =>
      doc(
        accroche(c("présentation de la personne interviewée et de l'enjeu de l'entretien")),
        encadre("doux", inter(c("Qui est … ?"), 3), puces(c("fonction actuelle"), c("parcours en une ligne"), c("une date ou un fait marquant"))),
        ...[1, 2, 3].flatMap((n) => [texte(c(`question ${n}`), { styleTexte: "accroche" }), texte(c(`réponse ${n}`))]),
        citation(c("la phrase à retenir de l'entretien")),
      ),
  },
  {
    id: "portrait",
    nom: "Portrait",
    description: "Récit en colonne large, « En bref » à côté, citation.",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("une scène ou un détail qui fait entrer dans l'histoire de la personne")),
        colonnes(
          "2-1",
          [texte(c("son parcours, ses débuts, ce qui l'a menée là"))],
          [inter("En bref", 3), puces(c("âge ou ville"), c("métier"), c("une réussite"))],
        ),
        inter(c("intertitre : son combat, son projet")),
        texte(c("ce qu'elle fait aujourd'hui et pourquoi c'est important")),
        citation(c("ses mots, entre guillemets")),
        inter(c("intertitre : la suite")),
        texte(c("ses projets, son message aux lectrices")),
      ),
  },
  {
    id: "dossier",
    nom: "Dossier",
    description: "À retenir, trois parties, chiffre fort, sources.",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("la question à laquelle répond le dossier")),
        encadre("or", inter("À retenir", 3), puces(c("point clé 1"), c("point clé 2"), c("point clé 3"))),
        inter(c("partie 1 : l'état des lieux")),
        texte(c("développement")),
        inter(c("partie 2 : les acteurs")),
        texte(c("développement")),
        encadre("sombre", texte(c("un chiffre fort"), { tailleTexte: "tres-grande", couleurTexte: "or", styleTexte: "accroche" }), texte(c("ce qu'il signifie"))),
        inter(c("partie 3 : les solutions")),
        texte(c("développement")),
        encadre("filet", inter("Sources", 3), puces(c("source 1"), c("source 2"))),
      ),
  },
  {
    id: "chiffres",
    nom: "Chiffres clés",
    description: "Trois chiffres en colonnes, puis l'analyse.",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("ce que racontent ces chiffres en une phrase")),
        colonnes("1-1-1", chiffre(1), chiffre(2), chiffre(3)),
        inter(c("intertitre : l'analyse")),
        texte(c("ce que ces chiffres révèlent, avec leur source")),
        inter(c("intertitre : la comparaison")),
        texte(c("ailleurs en Afrique ou l'an dernier")),
      ),
  },
];

export function trouverModele(id: string | undefined) {
  return MODELES_ARTICLE.find((m) => m.id === id);
}

/** Nombre de consignes de modèle encore présentes dans le texte (à remplacer avant de publier). */
export function consignesRestantes(doc: TiptapDoc | null | undefined) {
  return texteBrut(doc).split(CONSIGNE).length - 1;
}
