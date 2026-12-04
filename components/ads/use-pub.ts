"use client";
// Outils partagés des encarts (navigateur) : tirage fixé pour la page, ordre de diffusion par priorité,
// mesure des affichages (50 % visibles pendant au moins 1 s), préférence « réduire les animations ».

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { PubliciteAffichee } from "@/lib/data";

/** Tirage fixé pour toute la page (même campagne entre deux rendus), calculé côté navigateur. */
let tirage: { hasard: number; maintenant: number } | null = null;
const lireTirage = () => (tirage ??= { hasard: Math.random(), maintenant: Date.now() });
const sansAbonnement = () => () => {};

/** null pendant le rendu serveur et l'hydratation, puis le tirage de la page. */
export function useTirage() {
  return useSyncExternalStore(sansAbonnement, lireTirage, () => null);
}

export const enCours = (p: PubliciteAffichee, maintenant: number) => (!p.debut || p.debut <= maintenant) && (!p.fin || p.fin > maintenant);

const RANG = { PREMIUM: 0, STANDARD: 1, REMPLISSAGE: 2 } as const;

/** Clé de mélange d'une campagne pour la page (même tirage → même ordre, d'un encart à l'autre). */
function cleMelange(id: string, hasard: number) {
  let h = (Math.floor(hasard * 0x7fffffff) ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/**
 * Campagnes en cours dans leur ordre de diffusion pour la page : d'abord les campagnes obligatoires (ART-02),
 * puis par priorité (Premium, Standard, Remplissage) ; à priorité égale, l'ordre tourne d'une page à l'autre.
 */
export function ordonner(pubs: PubliciteAffichee[], hasard: number, maintenant: number) {
  return pubs
    .filter((p) => enCours(p, maintenant))
    .map((p) => ({ p, cle: cleMelange(p.id, hasard) }))
    .sort((a, b) => Number(b.p.obligatoire) - Number(a.p.obligatoire) || RANG[a.p.priorite] - RANG[b.p.priorite] || a.cle - b.cle)
    .map((x) => x.p);
}

/**
 * La campagne du `decalage`-ième encart de l'emplacement sur la page (0 = la plus prioritaire).
 * null s'il y a moins de campagnes que d'encarts : une même campagne n'est jamais répétée sur la page.
 */
export function choisir(pubs: PubliciteAffichee[], hasard: number, maintenant: number, decalage = 0) {
  return ordonner(pubs, hasard, maintenant)[decalage] ?? null;
}

/** Les `n` premières campagnes dans l'ordre de diffusion. */
export function choisirPlusieurs(pubs: PubliciteAffichee[], hasard: number, maintenant: number, n: number) {
  return ordonner(pubs, hasard, maintenant).slice(0, n);
}

/**
 * Compte un affichage quand l'élément est visible à 50 % au moins pendant 1 seconde.
 * Chaque campagne n'est comptée qu'une fois par encart affiché (un carrousel qui repasse ne recompte pas).
 */
export function useImpression<T extends HTMLElement = HTMLDivElement>(ids: string[]) {
  const ref = useRef<T>(null);
  const comptes = useRef(new Set<string>());
  const cle = ids.join(",");
  useEffect(() => {
    const el = ref.current;
    const aCompter = cle ? cle.split(",").filter((id) => !comptes.current.has(id)) : [];
    if (!el || !aCompter.length) return;
    let minuteur: number | undefined;
    const obs = new IntersectionObserver(
      ([entree]) => {
        if (entree?.isIntersecting) {
          minuteur ??= window.setTimeout(() => {
            for (const id of aCompter) {
              comptes.current.add(id);
              navigator.sendBeacon?.(`/api/pub/${id}/vue`);
            }
            obs.disconnect();
          }, 1000);
        } else {
          window.clearTimeout(minuteur);
          minuteur = undefined;
        }
      },
      { threshold: 0.5 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      window.clearTimeout(minuteur);
    };
  }, [cle]);
  return ref;
}

const requeteMouvement = "(prefers-reduced-motion: reduce)";
function abonnerMouvement(rappel: () => void) {
  const mq = window.matchMedia(requeteMouvement);
  mq.addEventListener("change", rappel);
  return () => mq.removeEventListener("change", rappel);
}

/** true si l'utilisateur a demandé de réduire les animations (rotation automatique désactivée). */
export function useMouvementReduit() {
  return useSyncExternalStore(abonnerMouvement, () => window.matchMedia(requeteMouvement).matches, () => true);
}

/** Texte alternatif dans la langue de la page (anglais si fourni, sinon français). */
export const texteAlt = (p: PubliciteAffichee, lang: "fr" | "en") => (lang === "en" && p.imageAltEn ? p.imageAltEn : p.imageAlt);
