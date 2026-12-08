// Comparaison de deux versions d'un article : bloc par bloc (plus longue sous-suite commune), puis mot par mot à
// l'intérieur d'un bloc modifié. Calcul pur, utilisé par la page « Comparer » de l'historique des versions.
import type { TiptapDoc, TiptapNode } from "@/lib/content";
import { texteBrut } from "@/lib/content";

export type LigneBloc = { nom: string; texte: string };

const NOMS: Record<string, string> = {
  paragraph: "Paragraphe",
  blockquote: "Citation",
  bulletList: "Liste",
  orderedList: "Liste numérotée",
  horizontalRule: "Séparateur",
  image: "Image",
  youtube: "Vidéo",
  encartPub: "Publicité",
  espaceur: "Espaceur",
  lireAussi: "Lire aussi",
  collage: "Collage photo",
};

function nomBloc(n: TiptapNode) {
  if (n.type === "heading") return Number(n.attrs?.level) === 3 ? "Sous-intertitre" : "Intertitre";
  return NOMS[n.type] ?? n.type;
}

/** Blocs de l'article à plat : le contenu des sections, colonnes et encadrés est déplié, avec leur nom en préfixe. */
export function lignesBlocs(doc: TiptapDoc | null | undefined, prefixe = ""): LigneBloc[] {
  const lignes: LigneBloc[] = [];
  for (const n of (doc?.content ?? []) as TiptapNode[]) {
    if (n.type === "colonnes") {
      (n.content ?? []).forEach((col, k) => lignes.push(...lignesBlocs(col as TiptapDoc, `${prefixe}Colonne ${k + 1} · `)));
    } else if (n.type === "section") {
      lignes.push(...lignesBlocs(n as TiptapDoc, `${prefixe}Section${n.attrs?.nom ? ` « ${n.attrs.nom} »` : ""} · `));
    } else if (n.type === "encadre") {
      lignes.push(...lignesBlocs(n as TiptapDoc, `${prefixe}Encadré · `));
    } else {
      let texte = texteBrut(n);
      if (n.type === "image") texte = String(n.attrs?.title || n.attrs?.alt || n.attrs?.src || "");
      if (n.type === "youtube") texte = String(n.attrs?.src ?? "");
      if (n.type === "encartPub") texte = n.attrs?.publicite ? "Campagne imposée" : "Automatique";
      if (n.type === "lireAussi") texte = String(n.attrs?.titre ?? "");
      lignes.push({ nom: prefixe + nomBloc(n), texte });
    }
  }
  return lignes;
}

export type Operation<T> = { type: "egal" | "ajout" | "retrait"; valeur: T };

/** Différence de deux suites (plus longue sous-suite commune). */
export function difference<T>(avant: T[], apres: T[], egal: (a: T, b: T) => boolean): Operation<T>[] {
  const n = avant.length;
  const m = apres.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = egal(avant[i], apres[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const ops: Operation<T>[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (egal(avant[i], apres[j])) {
      ops.push({ type: "egal", valeur: apres[j] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) ops.push({ type: "retrait", valeur: avant[i++] });
    else ops.push({ type: "ajout", valeur: apres[j++] });
  }
  while (i < n) ops.push({ type: "retrait", valeur: avant[i++] });
  while (j < m) ops.push({ type: "ajout", valeur: apres[j++] });
  return ops;
}

export type Changement =
  | { type: "egal"; bloc: LigneBloc }
  | { type: "ajout" | "retrait"; bloc: LigneBloc }
  /** Même bloc retouché : différence mot par mot. */
  | { type: "modif"; nom: string; mots: Operation<string>[] };

/** Ressemblance de deux textes (part de mots communs), pour apparier un bloc retiré et un bloc ajouté. */
function proches(a: string, b: string) {
  const ma = a.split(/\s+/).filter(Boolean);
  const mb = new Set(b.split(/\s+/).filter(Boolean));
  if (!ma.length || !mb.size) return false;
  return ma.filter((x) => mb.has(x)).length / Math.max(ma.length, mb.size) >= 0.4;
}

/** Changements de l'ancienne version vers la nouvelle. */
export function comparer(avant: TiptapDoc, apres: TiptapDoc): Changement[] {
  const ops = difference(lignesBlocs(avant), lignesBlocs(apres), (a, b) => a.nom === b.nom && a.texte === b.texte);
  const res: Changement[] = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].type === "egal") {
      res.push({ type: "egal", bloc: ops[k++].valeur });
      continue;
    }
    // Zone modifiée (entre deux blocs identiques) : un bloc retiré et un bloc ajouté du même type, au texte proche,
    // sont le même bloc retouché.
    const zone: Operation<LigneBloc>[] = [];
    while (k < ops.length && ops[k].type !== "egal") zone.push(ops[k++]);
    const retraits = zone.filter((o) => o.type === "retrait");
    const paires = new Map<Operation<LigneBloc>, Operation<LigneBloc>>();
    for (const aj of zone.filter((o) => o.type === "ajout")) {
      const r = retraits.find((x) => ![...paires.values()].includes(x) && x.valeur.nom === aj.valeur.nom && proches(x.valeur.texte, aj.valeur.texte));
      if (r) paires.set(aj, r);
    }
    const apparies = new Set(paires.values());
    for (const o of zone) {
      if (o.type === "retrait" && apparies.has(o)) continue;
      const r = paires.get(o);
      if (r) res.push({ type: "modif", nom: o.valeur.nom, mots: difference(r.valeur.texte.split(/(\s+)/), o.valeur.texte.split(/(\s+)/), (x, y) => x === y) });
      else res.push({ type: o.type as "ajout" | "retrait", bloc: o.valeur });
    }
  }
  return res;
}

export function nombreDeMots(doc: TiptapDoc | null | undefined) {
  return texteBrut(doc).split(/\s+/).filter(Boolean).length;
}
