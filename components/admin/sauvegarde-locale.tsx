"use client";

import { useEffect, useMemo, useState } from "react";
import { useValeurNavigateur } from "@/lib/hooks";
import { History } from "lucide-react";
import { classesBouton } from "@/components/admin/ui";

/**
 * Copie de secours, dans le navigateur, d'un texte en cours de saisie.
 * Si l'onglet se ferme, si le navigateur plante ou si la connexion coupe avant l'enregistrement,
 * la copie est proposée à la réouverture de la page. Elle est effacée après un enregistrement réussi.
 */
export type CopieLocale<T> = T & { date: number };

const PREFIXE = "diwa:copie:";

function lire<T>(cle: string): CopieLocale<T> | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIXE + cle) ?? "null");
  } catch {
    return null;
  }
}

export function effacerCopieLocale(cle: string) {
  try {
    localStorage.removeItem(PREFIXE + cle);
  } catch {}
}

// Lecture figée par clé : useSyncExternalStore exige une valeur stable d'un rendu à l'autre.
const lectures = new Map<string, unknown>();
function lireUneFois<T>(cle: string) {
  if (!lectures.has(cle)) lectures.set(cle, lire<T>(cle));
  return lectures.get(cle) as CopieLocale<T> | null;
}

/**
 * @param cle identifie le texte (ex. « article:<id> »)
 * @param valeur ce qui est sauvegardé
 * @param initial ce que le serveur a renvoyé : une copie identique est ignorée
 * @param modifie la copie n'est écrite qu'après une modification de l'utilisateur
 */
export function useCopieLocale<T extends object>(cle: string, valeur: T, initial: T, modifie: boolean) {
  // undefined côté serveur et pendant l'hydratation : localStorage n'est lu qu'ensuite.
  const lue = useValeurNavigateur<CopieLocale<T> | null | undefined>(() => lireUneFois<T>(cle), undefined);
  const [depart] = useState(initial);
  const [decidee, setDecidee] = useState(false);
  useEffect(() => () => void lectures.delete(cle), [cle]);

  const differente = useMemo(
    () => !!lue && (Object.keys(depart) as (keyof T)[]).some((k) => JSON.stringify(lue[k]) !== JSON.stringify(depart[k])),
    [lue, depart],
  );
  const retrouvee = !decidee && differente ? lue! : null;

  // Écriture (après une courte pause de frappe), sauf tant qu'une copie retrouvée attend une décision :
  // elle serait écrasée avant que l'utilisateur ait pu la restaurer.
  useEffect(() => {
    if (lue === undefined || retrouvee || !modifie) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(PREFIXE + cle, JSON.stringify({ ...valeur, date: Date.now() }));
      } catch {} // stockage plein ou interdit : la sauvegarde de secours est simplement absente
    }, 800);
    return () => clearTimeout(t);
  }, [lue, retrouvee, modifie, valeur, cle]);

  return {
    retrouvee,
    /** Rend la copie retrouvée (à appliquer au formulaire) et reprend la sauvegarde. */
    restaurer: () => {
      setDecidee(true);
      return retrouvee;
    },
    ignorer: () => {
      effacerCopieLocale(cle);
      setDecidee(true);
    },
  };
}

export function BandeauCopieLocale({ date, onRestaurer, onIgnorer }: { date: number; onRestaurer: () => void; onIgnorer: () => void }) {
  const quand = new Date(date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border-l-4 border-or bg-or/10 px-3 py-2 text-sm">
      <History className="size-4 shrink-0 text-or-fonce" aria-hidden />
      <p className="mr-auto">
        <strong>Modifications non enregistrées retrouvées</strong> sur cet ordinateur (le {quand}).
      </p>
      <button type="button" onClick={onRestaurer} className={classesBouton.or}>
        Restaurer
      </button>
      <button type="button" onClick={onIgnorer} className={classesBouton.secondaire}>
        Ignorer
      </button>
    </div>
  );
}
