"use client";
// « À lire plus tard » sans compte : la liste vit dans le localStorage du navigateur.
// Chaque entrée garde de quoi afficher la carte hors connexion (titre, image, rubrique).
import { useSyncExternalStore } from "react";

export type ArticleMisDeCote = {
  slug: string;
  titre: string;
  imageUneUrl: string | null;
  imageUneAlt: string | null;
  rubrique: { nom: string; slug: string };
  /** Horodatage ISO de l'ajout. */
  ajouteLe: string;
};

const CLE = "diwa-ma-liste";
const EVENEMENT = "diwa-ma-liste";
const MAX = 200;
const VIDE: ArticleMisDeCote[] = [];

let cache: { brut: string | null; liste: ArticleMisDeCote[] } = { brut: null, liste: VIDE };

function lire(): ArticleMisDeCote[] {
  let brut: string | null = null;
  try {
    brut = localStorage.getItem(CLE);
  } catch {
    return VIDE;
  }
  // Même texte, même tableau : useSyncExternalStore exige un instantané stable.
  if (brut === cache.brut) return cache.liste;
  let liste = VIDE;
  try {
    const v: unknown = brut ? JSON.parse(brut) : [];
    if (Array.isArray(v)) liste = v.filter((x): x is ArticleMisDeCote => !!x && typeof x.slug === "string" && typeof x.titre === "string");
  } catch {
    liste = VIDE;
  }
  cache = { brut, liste };
  return liste;
}

function ecrire(liste: ArticleMisDeCote[]) {
  try {
    localStorage.setItem(CLE, JSON.stringify(liste.slice(0, MAX)));
  } catch {
    // Stockage plein ou désactivé (navigation privée) : la liste reste inchangée.
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

function abonner(rappel: () => void) {
  const surStockage = (e: StorageEvent) => e.key === CLE && rappel();
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", surStockage); // autres onglets
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", surStockage);
  };
}

export function useMaListe() {
  return useSyncExternalStore(abonner, lire, () => VIDE);
}

export function basculerArticle(article: Omit<ArticleMisDeCote, "ajouteLe">): boolean {
  const liste = lire();
  if (liste.some((a) => a.slug === article.slug)) {
    ecrire(liste.filter((a) => a.slug !== article.slug));
    return false;
  }
  ecrire([{ ...article, ajouteLe: new Date().toISOString() }, ...liste]);
  return true;
}

export function retirerArticle(slug: string) {
  ecrire(lire().filter((a) => a.slug !== slug));
}

export function viderListe() {
  ecrire([]);
}
