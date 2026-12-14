"use client";

import Link from "next/link";
import { useActionState } from "react";
import { KeyRound, Loader2, LogIn } from "lucide-react";
import { definirMotDePasse } from "@/lib/actions/session";

const champ = "h-11 w-full border border-ligne bg-fond px-3 outline-none focus:border-or";

export function FormulaireMotDePasseOublie() {
  const [etat, action, enCours] = useActionState(definirMotDePasse, null);

  if (etat?.ok) {
    return (
      <div className="mt-8 space-y-4">
        <p role="status" className="border-l-4 border-succes bg-succes/5 px-4 py-3 text-sm text-succes">{etat.message}</p>
        <Link href="/admin/connexion" className="inline-flex h-11 w-full items-center justify-center gap-2 bg-noir font-titre uppercase tracking-[0.12em] text-white hover:bg-or hover:text-noir">
          <LogIn className="size-4" aria-hidden /> Se connecter
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="mt-8 space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-semibold">Adresse e-mail</label>
        <input id="email" name="email" type="email" required autoComplete="username" className={champ} />
      </div>
      <div>
        <label htmlFor="code" className="mb-1 block text-sm font-semibold">Code d&apos;activation</label>
        <input id="code" name="code" required autoComplete="one-time-code" spellCheck={false} className={`${champ} font-mono tracking-wider`} />
      </div>
      <div>
        <label htmlFor="nouveau" className="mb-1 block text-sm font-semibold">Nouveau mot de passe <span className="font-normal text-texte-doux">(10 caractères au moins)</span></label>
        <input id="nouveau" name="nouveau" type="password" required minLength={10} autoComplete="new-password" className={champ} />
      </div>
      <div>
        <label htmlFor="confirmation" className="mb-1 block text-sm font-semibold">Confirmer le mot de passe</label>
        <input id="confirmation" name="confirmation" type="password" required minLength={10} autoComplete="new-password" className={champ} />
      </div>
      {etat && !etat.ok && <p role="alert" className="text-sm font-medium text-danger">{etat.message}</p>}
      <button disabled={enCours} className="inline-flex h-11 w-full items-center justify-center gap-2 bg-noir font-titre uppercase tracking-[0.12em] text-white hover:bg-or hover:text-noir disabled:opacity-60">
        {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} Enregistrer mon mot de passe
      </button>
      <p className="text-center text-sm">
        <Link href="/admin/connexion" className="text-texte-doux underline underline-offset-4 hover:text-or-fonce">Retour à la connexion</Link>
      </p>
    </form>
  );
}
