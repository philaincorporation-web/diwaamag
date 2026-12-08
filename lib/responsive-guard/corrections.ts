// DIWAA RESPONSIVE GUARD : corrections proposées pour les alertes du contrôle multi-écrans.
// Module neutre (navigateur et serveur). À partir des alertes et du contenu enregistré de l'article, il propose
// des changements de réglages sûrs (jamais de texte réécrit) que le rédacteur valide avant qu'ils soient appliqués.
// Une alerte sans correction sûre garde seulement son conseil.

import type { CodeRegle } from "@/lib/responsive-guard/regles";
import { lireAlignement, lireFormat, lireRepartition, lireTaille, lireTailleTitre, type TailleTitre } from "@/lib/blocs";

export type NoeudContenu = { type?: string; attrs?: Record<string, unknown>; content?: NoeudContenu[]; text?: string };

/** Changement d'attributs d'un bloc (null = retour au réglage par défaut), ou d'un champ de l'article. */
export type Changement =
  | { cible: "bloc"; bloc: string; attrs: Record<string, string | null> }
  | { cible: "tailleTitre"; valeur: TailleTitre };

export type Correction = {
  /** Clé de l'alerte corrigée (règle + bloc), comme pour les exceptions. */
  cle: string;
  code: CodeRegle;
  bloc: string | null;
  /** Ce qui sera fait, en clair. */
  libelle: string;
  changement: Changement;
  /** Texte modifiable par le rédacteur avant validation (texte alternatif proposé). */
  texte?: { attribut: string; valeur: string; libelle: string };
};

/** Bloc désigné par son repère (« 3 » ou « 3.2 »), avec la même numérotation que l'aperçu. */
export function blocParRepere(doc: NoeudContenu, repere: string): NoeudContenu | null {
  const [a, b] = repere.split(".").map(Number);
  const haut = doc.content?.[a];
  if (!haut) return null;
  return b === undefined ? haut : (haut.content?.[b] ?? null);
}

const texteDe = (n: NoeudContenu): string => (n.text ?? "") + (n.content ?? []).map(texteDe).join("");
const extrait = (n: NoeudContenu) => {
  const t = texteDe(n).replace(/\s+/g, " ").trim();
  return t.length > 40 ? `« ${t.slice(0, 40)}… »` : t ? `« ${t} »` : "";
};

const REPARTITION_EGALE: Record<number, string> = { 2: "1-1", 3: "1-1-1", 4: "1-1-1-1" };

/** Propose une correction par alerte (règle + bloc) quand elle est sûre ; les doublons d'écrans comptent une fois. */
export function proposerCorrections(
  problemes: { code: CodeRegle; bloc: string | null; element: string }[],
  doc: NoeudContenu,
  article: { titre: string; tailleTitre: string | null },
): Correction[] {
  const res = new Map<string, Correction>();
  const ajouter = (c: Omit<Correction, "cle">) => {
    const cle = `${c.code}@${c.bloc ?? ""}`;
    if (!res.has(cle)) res.set(cle, { ...c, cle });
  };

  for (const p of problemes) {
    // Titre de l'article (h1, hors du texte) : une taille plus petite.
    if (p.code === "TITRE_MORCELE" && !p.bloc && p.element.startsWith("h1")) {
      const t = lireTailleTitre(article.tailleTitre);
      const plusPetite: Record<TailleTitre, TailleTitre | null> = { "tres-grande": "grande", grande: "normale", normale: "reduite", reduite: null };
      const v = plusPetite[t];
      if (v) ajouter({ code: p.code, bloc: null, libelle: `Titre de l'article : taille « ${v === "reduite" ? "réduite" : v} »`, changement: { cible: "tailleTitre", valeur: v } });
      continue;
    }
    if (!p.bloc) continue;
    const n = blocParRepere(doc, p.bloc);
    if (!n) continue;
    const a = n.attrs ?? {};
    const texte = n.type === "paragraph" || n.type === "heading";
    const quoi = texte ? `${n.type === "heading" ? "Intertitre" : "Paragraphe"} ${extrait(n)}` : "";
    const bloc = (attrs: Record<string, string | null>, libelle: string, extra?: Pick<Correction, "texte">) =>
      ajouter({ code: p.code, bloc: p.bloc, libelle, changement: { cible: "bloc", bloc: p.bloc!, attrs }, ...extra });

    switch (p.code) {
      case "PETIT_TEXTE":
        if (texte && a.tailleTexte === "petite") bloc({ tailleTexte: null }, `${quoi} : taille « Normale » au lieu de « Petite »`);
        break;
      case "INTERLIGNE_SERRE":
        if (texte && a.interligne === "serre") bloc({ interligne: null }, `${quoi} : interligne « Normal » au lieu de « Serré »`);
        break;
      case "TEXTE_DEBORDEMENT":
        if (texte && a.cesure === "non") bloc({ cesure: null }, `${quoi} : césure automatique (les mots longs se coupent)`);
        break;
      case "TITRE_MORCELE":
        if (n.type === "heading" && (a.tailleTexte === "grande" || a.tailleTexte === "tres-grande")) bloc({ tailleTexte: null }, `${quoi} : taille « Normale »`);
        break;
      case "IMAGE_DEFORMEE":
      case "IMAGE_RECADREE":
        if (n.type === "image" && lireFormat(a.format) !== "original") bloc({ format: null, point: null }, "Image : proportions d'origine (montrée en entier, sans déformation)");
        break;
      case "IMAGE_COUPEE":
        if (n.type === "image") bloc({ format: null, point: null, alignement: null, taille: null }, "Image : pleine largeur, centrée, proportions d'origine (plus rien n'est masqué)");
        break;
      case "IMAGE_DEBORDEMENT":
      case "BLOC_DEBORDEMENT":
        if (n.type === "image" && (lireAlignement(a.alignement) !== "centre" || lireTaille(a.taille) !== "pleine")) {
          bloc({ alignement: null, taille: null }, "Image : pleine largeur, centrée (elle ne dépasse plus de la colonne)");
        }
        break;
      case "COLONNE_ETROITE": {
        const nb = n.content?.length ?? 0;
        const egale = REPARTITION_EGALE[nb];
        if (n.type === "colonnes" && egale && lireRepartition(a.repartition) !== egale) bloc({ repartition: egale }, `Colonnes : ${nb} colonnes égales`);
        break;
      }
      case "IMAGE_ALT":
        if (n.type === "image") {
          const proposition = String(a.title ?? "").trim() || `Illustration de l'article « ${article.titre} »`;
          bloc({ alt: proposition.slice(0, 250) }, "Image : texte alternatif", {
            texte: { attribut: "alt", valeur: proposition.slice(0, 250), libelle: "Texte alternatif proposé (modifiable)" },
          });
        }
        break;
    }
  }
  return [...res.values()];
}

/** Attributs modifiables par une correction (liste fermée, vérifiée côté serveur). */
export const ATTRIBUTS_CORRIGEABLES = ["tailleTexte", "interligne", "cesure", "format", "point", "alignement", "taille", "repartition", "alt"] as const;

/** Valeurs acceptées par attribut (« alt » : texte libre). null = retour au réglage par défaut. */
export const VALEURS_CORRIGEABLES: Record<Exclude<(typeof ATTRIBUTS_CORRIGEABLES)[number], "alt">, readonly string[]> = {
  tailleTexte: [],
  interligne: [],
  cesure: [],
  format: [],
  point: [],
  alignement: [],
  taille: [],
  repartition: ["1-1", "1-1-1", "1-1-1-1"],
};

/**
 * Applique des changements de blocs à un document (copie) ; renvoie le nombre de blocs modifiés.
 * `types` : type attendu de chaque bloc (le contenu a pu changer depuis le contrôle) ; un bloc d'un autre type
 * est laissé tel quel.
 */
export function appliquerChangements(
  doc: NoeudContenu,
  changements: Extract<Changement, { cible: "bloc" }>[],
  types?: Map<string, string | undefined>,
): { doc: NoeudContenu; modifies: number } {
  const copie = structuredClone(doc);
  let modifies = 0;
  for (const c of changements) {
    const n = blocParRepere(copie, c.bloc);
    if (!n || (types && types.get(c.bloc) !== n.type)) continue;
    const attrs = { ...(n.attrs ?? {}) };
    for (const [k, v] of Object.entries(c.attrs)) {
      if (!(ATTRIBUTS_CORRIGEABLES as readonly string[]).includes(k)) continue;
      if (v === null) delete attrs[k];
      else attrs[k] = v;
    }
    n.attrs = attrs;
    modifies++;
  }
  return { doc: copie, modifies };
}
