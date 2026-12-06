"use client";

import { startTransition, useActionState, useEffect, useRef, useSyncExternalStore, type FormEvent, type RefObject } from "react";

const sansAbonnement = () => () => {};

/** Lit une valeur propre au navigateur sans décalage d'hydratation (valeur serveur fournie). */
export function useValeurNavigateur<T>(lire: () => T, valeurServeur: T): T {
  return useSyncExternalStore(sansAbonnement, lire, () => valeurServeur);
}

/** Vrai une fois le composant hydraté côté navigateur. */
export function useMonte() {
  return useValeurNavigateur(() => true, false);
}

type EtatAction = { ok: boolean; message: string } | null;

/**
 * Formulaire branché sur une Server Action.
 * Contrairement à <form action={…}>, la saisie n'est PAS effacée quand le serveur renvoie une erreur :
 * le formulaire n'est réinitialisé qu'en cas de succès (option `viderSiSucces`).
 */
export function useFormulaire<E extends EtatAction>(
  action: (etat: E | null, formData: FormData) => Promise<E | null>,
  { viderSiSucces = false, apresSucces }: { viderSiSucces?: boolean; apresSucces?: (etat: E) => void } = {},
) {
  const ref = useRef<HTMLFormElement>(null);
  const [etat, executer, enCours] = useActionState(async (precedent: E | null, formData: FormData) => {
    const r = await action(precedent, formData);
    if (r?.ok) {
      if (viderSiSucces) ref.current?.reset();
      apresSucces?.(r);
    }
    return r;
  }, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => executer(fd));
  };
  return { etat, onSubmit, enCours, ref };
}

/**
 * Ctrl+S (Cmd+S sur Mac) envoie le formulaire avec son premier bouton marqué `data-raccourci`
 * au lieu d'ouvrir la fenêtre « Enregistrer la page » du navigateur.
 */
export function useRaccourciEnregistrer(form: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      const bouton = form.current?.querySelector<HTMLButtonElement>("button[data-raccourci]:not(:disabled)");
      if (bouton) form.current?.requestSubmit(bouton);
    };
    document.addEventListener("keydown", clavier);
    return () => document.removeEventListener("keydown", clavier);
  }, [form]);
}
