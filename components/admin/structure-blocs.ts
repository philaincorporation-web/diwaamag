// Structure des blocs de l'éditeur : identifiant stable, bloc masqué sur le site, bloc verrouillé.
// - « bid » : identifiant court attribué à chaque bloc (et refait s'il est en double après un copier-coller) ;
//   il suit le bloc quand il bouge (plan de l'article, futurs réglages par appareil, liens internes).
// - « masque » : le bloc reste dans l'éditeur (grisé) mais n'est pas publié (lib/content.ts, sansMasques).
// - « verrouille » : le contenu du bloc ne peut plus être modifié, déplacé ni supprimé tant qu'il n'est pas
//   déverrouillé (seul son propre réglage « verrouillé » peut changer).

import { Extension } from "@tiptap/react";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { ReplaceAroundStep } from "@tiptap/pm/transform";
import type { Node as PmNode } from "@tiptap/pm/model";
import { appareilsDepuisHtml, attributsAppareils, lireCacher } from "@/lib/appareils";

/** Blocs qui reçoivent un identifiant et peuvent être masqués ou verrouillés. */
export const TYPES_STRUCTURE = [
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "horizontalRule",
  "image",
  "youtube",
  "section",
  "colonnes",
  "colonne",
  "encadre",
  "espaceur",
  "encartPub",
  "lireAussi",
  "collage",
];

/** Méta des transactions qui ne font qu'attribuer des identifiants : l'article n'est pas « modifié » pour autant. */
export const META_IDS = "idsBlocs";
/** Méta qui laisse passer une transaction malgré les verrous (remplacement complet du document). */
export const META_SANS_VERROU = "sansVerrou";

const cleIds = new PluginKey("idsBlocs");
const cleVerrous = new PluginKey("verrous");

export function nouvelId() {
  return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
}

const drapeau = (nom: string) => ({
  default: false,
  parseHTML: (el: HTMLElement) => el.hasAttribute(`data-${nom}`),
  renderHTML: (attrs: Record<string, unknown>) => (attrs[nom] ? { [`data-${nom}`]: "" } : {}),
});

/** Attribue un identifiant aux blocs qui n'en ont pas ou qui partagent celui d'un autre (bloc collé, dupliqué). */
function completerIds(doc: PmNode, tr: Transaction) {
  const vus = new Set<string>();
  let change = false;
  doc.descendants((n, pos) => {
    if (!TYPES_STRUCTURE.includes(n.type.name)) return true;
    const bid = typeof n.attrs.bid === "string" ? n.attrs.bid : "";
    if (!bid || vus.has(bid)) {
      const id = nouvelId();
      vus.add(id);
      tr.setNodeAttribute(pos, "bid", id);
      change = true;
    } else vus.add(bid);
    // Le contenu des listes (éléments de liste) n'a pas besoin d'identifiant.
    return n.type.name !== "bulletList" && n.type.name !== "orderedList";
  });
  return change;
}

/** Blocs verrouillés d'un document : [début, fin]. */
function zonesVerrouillees(doc: PmNode) {
  const zones: [number, number][] = [];
  doc.descendants((n, pos) => {
    if (n.attrs.verrouille) {
      zones.push([pos, pos + n.nodeSize]);
      return false;
    }
    return true;
  });
  return zones;
}

/** Une transaction touche-t-elle l'intérieur (ou l'existence) d'un bloc verrouillé ? */
export function toucheUnVerrou(tr: Transaction) {
  for (let i = 0; i < tr.steps.length; i++) {
    const avant = tr.docs[i];
    const zones = zonesVerrouillees(avant);
    if (!zones.length) continue;
    const step = tr.steps[i];
    // Remplacement de tout le document (restauration d'une version, mise en page automatique) : accepté.
    const s = step as unknown as { from?: number; to?: number };
    if (s.from === 0 && s.to === avant.content.size && !(step instanceof ReplaceAroundStep)) continue;
    // Changement des réglages du bloc verrouillé lui-même (ex. : le déverrouiller) : accepté.
    if (step instanceof ReplaceAroundStep && zones.some(([d, f]) => s.from === d && s.to === f)) continue;
    let touche = false;
    step.getMap().forEach((de, a) => {
      for (const [d, f] of zones) {
        if (de === a ? de > d && de < f : de < f && a > d) touche = true;
      }
    });
    if (touche) return true;
  }
  return false;
}

export const StructureBlocs = Extension.create({
  name: "structureBlocs",
  addGlobalAttributes() {
    return [
      {
        types: TYPES_STRUCTURE,
        attributes: {
          bid: {
            default: null,
            parseHTML: (el: HTMLElement) => el.getAttribute("data-bid"),
            renderHTML: (attrs: Record<string, unknown>) => (attrs.bid ? { "data-bid": String(attrs.bid) } : {}),
          },
          masque: drapeau("masque"),
          verrouille: drapeau("verrouille"),
          // Réglages par appareil (onglet Responsive) : appareils où le bloc est caché, valeurs tablette / téléphone.
          cacher: {
            default: null,
            parseHTML: (el: HTMLElement) => lireCacher(el.getAttribute("data-cacher")).join(" ") || null,
            renderHTML: (attrs: Record<string, unknown>) => {
              const v = lireCacher(attrs.cacher);
              return v.length ? { "data-cacher": v.join(" ") } : {};
            },
          },
          appareils: {
            default: null,
            parseHTML: (el: HTMLElement) => appareilsDepuisHtml(el),
            // Sans « cacher » transmis, seuls les attributs tablette / téléphone sont produits.
            renderHTML: (attrs: Record<string, unknown>) => attributsAppareils({ appareils: attrs.appareils }),
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: cleIds,
        appendTransaction: (trs, _avant, etat) => {
          if (!trs.some((t) => t.docChanged)) return null;
          const tr = etat.tr;
          if (!completerIds(etat.doc, tr)) return null;
          return tr.setMeta("addToHistory", false);
        },
      }),
      new Plugin({
        key: cleVerrous,
        filterTransaction: (tr) => !tr.docChanged || Boolean(tr.getMeta(META_SANS_VERROU)) || !toucheUnVerrou(tr),
      }),
    ];
  },
  onCreate() {
    // Premier chargement : les identifiants manquants sont ajoutés sans compter comme une modification.
    const { state, view } = this.editor;
    const tr = state.tr;
    if (completerIds(state.doc, tr)) view.dispatch(tr.setMeta(META_IDS, true).setMeta("addToHistory", false));
  },
});
