// Modèles d'article : une structure toute prête (sections, intertitres, exergues, encadrés, colonnes) dont les
// consignes « [À compléter : …] » sont à remplacer. Tant qu'il en reste, la publication est refusée.
// Proposés à la création d'un article et dans l'éditeur (« Appliquer un modèle »), où ils ne remplacent jamais le texte
// sans confirmation. Compositions originales DIWA MAG : seules des idées de mise en page ont été reprises des
// ressources étudiées (docs/modeles-editoriaux.md), sans code, texte ni image.
import type { TiptapDoc, TiptapNode } from "@/lib/content";
import { texteBrut } from "@/lib/content";

type Type = "ACTUALITE" | "INTERVIEW" | "DOSSIER" | "VIDEO";

export const CATEGORIES_MODELES = ["Information", "Entretien et portrait", "Long format", "Opinion", "Visuel", "Pratique et institutionnel"] as const;
export type CategorieModeleArticle = (typeof CATEGORIES_MODELES)[number];

export type ModeleArticle = { id: string; nom: string; description: string; categorie: CategorieModeleArticle; type: Type; contenu: () => TiptapDoc };

const CONSIGNE = "[À compléter";
const c = (texte: string) => `${CONSIGNE} : ${texte}]`;

const texte = (t: string, attrs?: Record<string, string>): TiptapNode => ({ type: "paragraph", ...(attrs ? { attrs } : {}), content: [{ type: "text", text: t }] });
const accroche = (t: string) => texte(t, { styleTexte: "accroche", tailleTexte: "grande" });
const inter = (t: string, niveau = 2): TiptapNode => ({ type: "heading", attrs: { level: niveau }, content: [{ type: "text", text: t }] });
const puces = (...items: string[]): TiptapNode => ({ type: "bulletList", content: items.map((i) => ({ type: "listItem", content: [texte(i)] })) });
const encadre = (style: string, ...contenu: TiptapNode[]): TiptapNode => ({ type: "encadre", attrs: { style }, content: contenu });
const colonnes = (repartition: string, ...cols: TiptapNode[][]): TiptapNode => ({
  type: "colonnes",
  attrs: { repartition },
  content: cols.map((contenu) => ({ type: "colonne", content: contenu })),
});
const doc = (...content: TiptapNode[]): TiptapDoc => ({ type: "doc", content });


// Blocs magazine (phases 6 et 8).
const section = (nom: string, ...contenu: TiptapNode[]): TiptapNode => ({ type: "section", attrs: { nom }, content: contenu });
const sectionFond = (nom: string, fond: string, ...contenu: TiptapNode[]): TiptapNode => ({ type: "section", attrs: { nom, fond }, content: contenu });
const exergue = (t: string, auteur?: string): TiptapNode => ({
  type: "blockquote",
  attrs: { variante: "exergue" },
  content: [texte(t), ...(auteur ? [texte(auteur, { styleTexte: "signature" })] : [])],
});
const question = (t: string) => texte(t, { styleTexte: "question" });
const signature = (t: string) => texte(t, { styleTexte: "signature" });
const numeros = (...items: string[]): TiptapNode => ({ type: "orderedList", content: items.map((i) => ({ type: "listItem", content: [texte(i)] })) });
const chronologie = (...dates: string[]): TiptapNode => ({
  type: "bulletList",
  attrs: { variante: "chronologie" },
  content: dates.map((d) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: d, marks: [{ type: "bold" }] }, { type: "text", text: ` ${c("ce qui s'est passé")}` }] }] })),
});
const sources = (...items: string[]): TiptapNode => ({ type: "orderedList", attrs: { variante: "sources" }, content: items.map((i) => ({ type: "listItem", content: [texte(i)] })) });
const chiffreCle = (n: number): TiptapNode => encadre("chiffre", texte(c(`chiffre ${n}`)), texte(c("ce qu'il mesure (source)")));
const troisChiffres = () => colonnes("1-1-1", [chiffreCle(1)], [chiffreCle(2)], [chiffreCle(3)]);
const fiche = (titre = c("Prénom Nom")): TiptapNode =>
  encadre("fiche", inter(titre, 3), texte(c("fonction, organisation"), { styleTexte: "accroche" }), texte(c("deux lignes de parcours")));
const lireAussi = (): TiptapNode => ({ type: "lireAussi" });
const photo = (n: number) => texte(c(`photo ${n} : insérez-la depuis la bibliothèque (bouton Image), puis sa légende et son crédit`), { styleTexte: "accroche" });

export const MODELES_ARTICLE: ModeleArticle[] = [
  /* ——— Information ——— */
  {
    id: "actualite",
    nom: "Actualité",
    description: "Accroche, contexte, faits, citation, suite attendue.",
    categorie: "Information",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'essentiel en deux phrases : qui, quoi, quand, où")),
        texte(c("le contexte : pourquoi c'est important maintenant")),
        section("Les faits", inter(c("intertitre sur les faits")), texte(c("les faits, chiffres et réactions")), exergue(c("une citation forte"), c("son auteur, sa fonction"))),
        section("Et maintenant ?", inter("Et maintenant ?"), texte(c("les prochaines étapes, dates ou enjeux"))),
        lireAussi(),
      ),
  },
  {
    id: "classique",
    nom: "Article classique",
    description: "Chapô développé, deux parties, exergue, conclusion, article lié.",
    categorie: "Information",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'idée principale de l'article, en une ou deux phrases")),
        texte(c("le premier paragraphe : le fait, la scène ou la question de départ")),
        section("Première partie", inter(c("intertitre de la première partie")), texte(c("développement")), texte(c("développement, avec un exemple"))),
        exergue(c("la phrase la plus forte de l'article"), c("son auteur")),
        section("Deuxième partie", inter(c("intertitre de la deuxième partie")), texte(c("développement")), texte(c("conclusion : ce qu'il faut retenir, ce qui va suivre"))),
        lireAussi(),
      ),
  },
  {
    id: "chiffres",
    nom: "Chiffres clés",
    description: "Trois chiffres en colonnes, puis l'analyse.",
    categorie: "Information",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("ce que racontent ces chiffres en une phrase")),
        troisChiffres(),
        section("L'analyse", inter(c("intertitre : l'analyse")), texte(c("ce que ces chiffres révèlent, avec leur source"))),
        section("La comparaison", inter(c("intertitre : la comparaison")), texte(c("ailleurs en Afrique ou l'an dernier"))),
        sources(c("source des chiffres")),
      ),
  },
  {
    id: "economie",
    nom: "Article économique",
    description: "Chiffres clés, mécanisme, acteurs, « ce que ça change pour vous », sources.",
    categorie: "Information",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'annonce ou la tendance économique, et son ampleur")),
        troisChiffres(),
        section("Le mécanisme", inter(c("intertitre : comment ça marche")), texte(c("le mécanisme expliqué simplement")), encadre("doux", inter(c("Le mot : …"), 3), texte(c("définition du terme technique")))),
        section("Les acteurs", inter(c("intertitre : qui gagne, qui perd")), texte(c("entreprises, État, ménages : les positions")), exergue(c("l'avis d'un économiste ou d'un acteur"), c("son nom, sa fonction"))),
        encadre("sombre", inter("Ce que ça change pour vous", 3), puces(c("conséquence concrète 1"), c("conséquence concrète 2"))),
        sources(c("rapport, institution, date")),
      ),
  },
  {
    id: "analyse",
    nom: "Analyse / décryptage",
    description: "La question, les clés de lecture en colonnes, les scénarios, notre lecture.",
    categorie: "Information",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("la question que pose l'actualité")),
        colonnes("2-1", [texte(c("le contexte en un paragraphe"))], [encadre("or", inter("En bref", 3), puces(c("clé de lecture 1"), c("clé de lecture 2"), c("clé de lecture 3")))]),
        section("Pourquoi maintenant", inter(c("intertitre : pourquoi maintenant")), texte(c("les causes"))),
        section("Les scénarios", inter(c("intertitre : les scénarios possibles")), numeros(c("scénario 1"), c("scénario 2"), c("scénario 3"))),
        section("Notre lecture", inter("Notre lecture"), texte(c("l'analyse de la rédaction")), exergue(c("l'idée à retenir"))),
        sources(c("source 1"), c("source 2")),
      ),
  },
  {
    id: "evenement",
    nom: "Compte rendu d'événement",
    description: "Fiche de l'événement, temps forts, paroles, chiffres, prochain rendez-vous.",
    categorie: "Information",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("ce qui s'est passé et pourquoi c'était marquant")),
        encadre("doux", inter("L'événement", 3), puces(c("date"), c("lieu"), c("organisateur"), c("public, nombre de participants"))),
        section("Les temps forts", inter("Les temps forts"), texte(c("premier temps fort")), texte(c("deuxième temps fort"))),
        exergue(c("une prise de parole marquante"), c("son auteur")),
        troisChiffres(),
        section("Prochain rendez-vous", inter("Prochain rendez-vous"), texte(c("date et lieu de la prochaine édition, ou suites annoncées"))),
      ),
  },
  /* ——— Entretien et portrait ——— */
  {
    id: "interview",
    nom: "Interview",
    description: "Présentation, fiche bio, questions-réponses, phrase à retenir.",
    categorie: "Entretien et portrait",
    type: "INTERVIEW",
    contenu: () =>
      doc(
        accroche(c("présentation de la personne interviewée et de l'enjeu de l'entretien")),
        colonnes("1-2", [fiche()], [texte(c("le contexte de la rencontre : où, quand, pourquoi maintenant"))]),
        section("Entretien", ...[1, 2, 3, 4].flatMap((n) => [question(c(`question ${n}`)), texte(c(`réponse ${n}`))])),
        exergue(c("la phrase à retenir de l'entretien"), c("Prénom Nom")),
        section("Suite", ...[5, 6].flatMap((n) => [question(c(`question ${n}`)), texte(c(`réponse ${n}`))])),
        signature(c("Propos recueillis par …")),
      ),
  },
  {
    id: "portrait",
    nom: "Portrait",
    description: "Scène d'ouverture, fiche bio à côté du récit, repères, citation.",
    categorie: "Entretien et portrait",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("une scène ou un détail qui fait entrer dans l'histoire de la personne")),
        colonnes("2-1", [texte(c("son parcours, ses débuts, ce qui l'a menée là"))], [fiche()]),
        section("Son combat", inter(c("intertitre : son combat, son projet")), texte(c("ce qu'elle fait aujourd'hui et pourquoi c'est important")), exergue(c("ses mots, entre guillemets"))),
        section("Repères", inter("Repères", 3), chronologie(c("année"), c("année"), c("année"))),
        section("La suite", inter(c("intertitre : la suite")), texte(c("ses projets, son message aux lecteurs"))),
      ),
  },
  /* ——— Long format ——— */
  {
    id: "reportage",
    nom: "Reportage",
    description: "Scène, récit sur place, photos, témoignages, repères, ce qu'il faut comprendre.",
    categorie: "Long format",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("la scène d'ouverture : un lieu, une heure, une personne")),
        texte(c("ce que le reporter est venu voir, et pourquoi")),
        section("Sur place", inter(c("intertitre : sur place")), texte(c("le récit")), photo(1), texte(c("la suite du récit"))),
        exergue(c("le témoignage le plus fort"), c("Prénom, âge, rôle")),
        section("Ce qu'il faut comprendre", inter("Ce qu'il faut comprendre"), texte(c("le contexte, les chiffres, les causes")), encadre("doux", inter("Repères", 3), chronologie(c("date"), c("date")))),
        section("Et demain", inter(c("intertitre : et demain")), texte(c("la fin du reportage : une image, une parole, une question ouverte"))),
      ),
  },
  {
    id: "enquete",
    nom: "Enquête",
    description: "Révélation, à retenir, faits, documents, réponses des intéressés, méthode et sources.",
    categorie: "Long format",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("ce que révèle l'enquête, en deux phrases")),
        encadre("or", inter("À retenir", 3), puces(c("révélation 1"), c("révélation 2"), c("révélation 3"))),
        section("Les faits", inter(c("intertitre : les faits")), texte(c("ce qui a été établi, avec précision"))),
        section("Les documents", inter(c("intertitre : ce que disent les documents")), texte(c("les pièces consultées et ce qu'elles montrent")), exergue(c("un extrait de document ou un témoignage"), c("source"))),
        section("Chronologie", inter("Chronologie", 3), chronologie(c("date"), c("date"), c("date"))),
        section("Les réponses", inter(c("intertitre : les réponses des intéressés")), texte(c("ce qu'ont répondu les personnes mises en cause (ou leur refus de répondre)"))),
        encadre("filet", inter("Notre méthode", 3), texte(c("comment l'enquête a été menée : durée, sources, vérifications"))),
        sources(c("document 1"), c("document 2")),
      ),
  },
  {
    id: "dossier",
    nom: "Dossier",
    description: "À retenir, trois parties, chiffre fort, sources.",
    categorie: "Long format",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("la question à laquelle répond le dossier")),
        encadre("or", inter("À retenir", 3), puces(c("point clé 1"), c("point clé 2"), c("point clé 3"))),
        section("L'état des lieux", inter(c("partie 1 : l'état des lieux")), texte(c("développement"))),
        section("Les acteurs", inter(c("partie 2 : les acteurs")), texte(c("développement")), encadre("chiffre", texte(c("un chiffre fort")), texte(c("ce qu'il signifie")))),
        section("Les solutions", inter(c("partie 3 : les solutions")), texte(c("développement"))),
        sources(c("source 1"), c("source 2")),
        lireAussi(),
      ),
  },
  {
    id: "long-format",
    nom: "Grand récit (long format)",
    description: "Ouverture, « Dans cet article », chapitres, exergues, chiffre, notes de fin.",
    categorie: "Long format",
    type: "DOSSIER",
    contenu: () =>
      doc(
        accroche(c("une ouverture qui installe le récit")),
        encadre("filet", inter("Dans cet article", 3), numeros(c("chapitre 1"), c("chapitre 2"), c("chapitre 3"))),
        section("Chapitre 1", inter(c("chapitre 1")), texte(c("récit")), texte(c("récit"))),
        exergue(c("une phrase qui résume l'enjeu")),
        section("Chapitre 2", inter(c("chapitre 2")), texte(c("récit")), encadre("chiffre", texte(c("un chiffre")), texte(c("ce qu'il mesure")))),
        section("Chapitre 3", inter(c("chapitre 3")), texte(c("récit")), exergue(c("une parole de témoin"), c("son auteur"))),
        texte(c("épilogue")),
        section("Notes", inter("Notes", 3), sources(c("note 1 : précision ou référence"), c("note 2")) ),
      ),
  },
  /* ——— Opinion ——— */
  {
    id: "tribune",
    nom: "Tribune",
    description: "Thèse, arguments, exergue, conclusion, présentation de l'auteur, avertissement.",
    categorie: "Opinion",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("la thèse défendue, en une phrase")),
        signature(c("Par Prénom Nom, fonction")),
        texte(c("le constat de départ")),
        section("Arguments", inter(c("premier argument")), texte(c("développement")), inter(c("deuxième argument")), texte(c("développement"))),
        exergue(c("la phrase-manifeste de la tribune")),
        section("Conclusion", inter(c("ce qu'il faut faire")), texte(c("la proposition, l'appel"))),
        encadre("filet", inter("L'auteur", 3), texte(c("qui est l'auteur, en deux lignes")), texte("Les tribunes publiées n'engagent que leurs auteurs.", { tailleTexte: "petite" })),
      ),
  },
  {
    id: "chronique",
    nom: "Chronique",
    description: "Texte d'auteur court : accroche, développement, exergue, chute, signature.",
    categorie: "Opinion",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'attaque : une anecdote, une image, une question")),
        texte(c("développement")),
        texte(c("développement")),
        exergue(c("le trait d'esprit ou la formule de la chronique")),
        texte(c("la chute")),
        signature(c("Prénom Nom")),
      ),
  },
  /* ——— Visuel ——— */
  {
    id: "galerie",
    nom: "Galerie photo",
    description: "Introduction, photos deux par deux avec légendes, photo finale, crédits.",
    categorie: "Visuel",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("ce que montre ce reportage photo, et qui l'a réalisé")),
        section("Série 1", colonnes("1-1", [photo(1)], [photo(2)]), texte(c("légende commune ou récit de la série"))),
        section("Série 2", colonnes("1-1", [photo(3)], [photo(4)]), texte(c("légende commune ou récit de la série"))),
        photo(5),
        exergue(c("une parole du photographe ou d'une personne photographiée")),
        signature(c("Photos : Prénom Nom")),
      ),
  },
  /* ——— Pratique et institutionnel ——— */
  {
    id: "pedagogique",
    nom: "Article pédagogique",
    description: "La question, définition, explications pas à pas, étapes, à retenir, pour aller plus loin.",
    categorie: "Pratique et institutionnel",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("la question simple à laquelle répond l'article")),
        encadre("doux", inter(c("Définition : …"), 3), texte(c("le terme expliqué en une ou deux phrases"))),
        section("Comprendre", inter(c("1. comprendre le principe")), texte(c("explication avec un exemple concret"))),
        section("En pratique", inter(c("2. en pratique")), numeros(c("étape 1"), c("étape 2"), c("étape 3"))),
        sectionFond("À retenir", "or", inter("À retenir", 3), puces(c("point 1"), c("point 2"), c("point 3"))),
        section("Pour aller plus loin", inter("Pour aller plus loin", 3), lireAussi(), sources(c("ressource utile"))),
      ),
  },
  {
    id: "institutionnel",
    nom: "Article institutionnel",
    description: "Annonce, contexte, parole d'un responsable, chiffres, « À propos », contact.",
    categorie: "Pratique et institutionnel",
    type: "ACTUALITE",
    contenu: () =>
      doc(
        accroche(c("l'annonce : qui, quoi, quand")),
        texte(c("le contexte et les objectifs")),
        exergue(c("la déclaration du ou de la responsable"), c("Prénom Nom, fonction, organisation")),
        troisChiffres(),
        section("Les modalités", inter(c("intertitre : les modalités")), puces(c("calendrier"), c("public concerné"), c("conditions"))),
        encadre("filet", inter(c("À propos de …"), 3), texte(c("présentation de l'organisation en trois lignes")), texte(c("contact presse ou site officiel"))),
      ),
  },
];

/** Nombre de consignes de modèle encore présentes dans le texte (à remplacer avant de publier). */
export function consignesRestantes(doc: TiptapDoc | null | undefined) {
  return texteBrut(doc).split(CONSIGNE).length - 1;
}
