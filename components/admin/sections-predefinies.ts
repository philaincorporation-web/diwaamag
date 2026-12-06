// Sections prédéfinies du panneau « Ajouter un élément » : des compositions toutes prêtes (une section chacune),
// à compléter. Distinctes des modèles d'article complets (lib/modeles-article.ts) et des éléments simples.
import type { JSONContent } from "@tiptap/react";
import { LayoutTemplate } from "lucide-react";
import type { ElementBloc } from "@/components/admin/panneau-elements";

const paragraphe = (): JSONContent => ({ type: "paragraph" });
const texte = (t: string): JSONContent => ({ type: "paragraph", content: [{ type: "text", text: t }] });
const gras = (t: string, suite: string): JSONContent => ({ type: "paragraph", content: [{ type: "text", text: t, marks: [{ type: "bold" }] }, { type: "text", text: suite }] });
const intertitre = (t: string): JSONContent => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: t }] });
const section = (attrs: Record<string, string>, ...content: JSONContent[]): JSONContent => ({ type: "section", attrs, content });
const chiffreCle = (valeur: string): JSONContent => ({ type: "encadre", attrs: { style: "chiffre" }, content: [texte(valeur), texte("Ce que mesure ce chiffre (source).")] });

export const SECTIONS_PREDEFINIES: ElementBloc[] = (
  [
    {
      id: "sp-ouverture",
      libelle: "Ouverture de partie",
      description: "Intertitre, phrase d'accroche en grand, premier paragraphe.",
      contenu: () =>
        section({ nom: "Ouverture" }, intertitre("Intertitre de la partie"), { type: "paragraph", attrs: { styleTexte: "accroche", tailleTexte: "grande" }, content: [{ type: "text", text: "Une phrase d'accroche qui donne envie de lire la suite." }] }, paragraphe()),
    },
    {
      id: "sp-a-retenir",
      libelle: "À retenir",
      description: "Section sur fond doré : titre et liste des points essentiels.",
      contenu: () => section({ nom: "À retenir", fond: "or" }, intertitre("À retenir"), { type: "bulletList", content: ["Premier point essentiel.", "Deuxième point.", "Troisième point."].map((t) => ({ type: "listItem", content: [texte(t)] })) }),
    },
    {
      id: "sp-interview",
      libelle: "Bloc interview",
      description: "Trois questions et leurs réponses.",
      contenu: () =>
        section(
          { nom: "Entretien" },
          ...[1, 2, 3].flatMap((n): JSONContent[] => [{ type: "paragraph", attrs: { styleTexte: "question" }, content: [{ type: "text", text: `Question ${n} ?` }] }, texte("Réponse.")]),
        ),
    },
    {
      id: "sp-chiffres",
      libelle: "Trois chiffres clés",
      description: "Intertitre et trois chiffres côte à côte (empilés sur téléphone).",
      contenu: () => section({ nom: "En chiffres" }, intertitre("En chiffres"), { type: "colonnes", attrs: { repartition: "1-1-1" }, content: ["42 %", "3 M", "1977"].map((v) => ({ type: "colonne", content: [chiffreCle(v)] })) }),
    },
    {
      id: "sp-portrait",
      libelle: "Portrait",
      description: "Fiche bio à gauche, texte du portrait à droite.",
      contenu: () =>
        section(
          { nom: "Portrait" },
          {
            type: "colonnes",
            attrs: { repartition: "1-2" },
            content: [
              { type: "colonne", content: [{ type: "encadre", attrs: { style: "fiche" }, content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Prénom Nom" }] }, { type: "paragraph", attrs: { styleTexte: "accroche" }, content: [{ type: "text", text: "Fonction, organisation" }] }, texte("Né(e) en …, à …")] }] },
              { type: "colonne", content: [texte("Le portrait : parcours, engagements, ce qui le ou la rend singulier(ère).")] },
            ],
          },
        ),
    },
    {
      id: "sp-reperes",
      libelle: "Repères chronologiques",
      description: "Intertitre et chronologie des dates clés.",
      contenu: () =>
        section(
          { nom: "Repères" },
          intertitre("Repères"),
          { type: "bulletList", attrs: { variante: "chronologie" }, content: ["1960", "1990", "2024"].map((a) => ({ type: "listItem", content: [gras(a, " Ce qui s'est passé.")] })) },
        ),
    },
    {
      id: "sp-plus-loin",
      libelle: "Pour aller plus loin",
      description: "Article lié « Lire aussi » et liste des sources.",
      contenu: () =>
        section(
          { nom: "Pour aller plus loin", espacement: "s" },
          intertitre("Pour aller plus loin"),
          { type: "lireAussi" },
          { type: "orderedList", attrs: { variante: "sources" }, content: [{ type: "listItem", content: [texte("Auteur, « Titre », média, date.")] }] },
        ),
    },
  ] as const
).map((e) => ({ ...e, groupe: "Sections prédéfinies", Icone: LayoutTemplate, section: true }));

