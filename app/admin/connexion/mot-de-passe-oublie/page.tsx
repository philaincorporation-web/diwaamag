import type { Metadata } from "next";
import { FormulaireMotDePasseOublie } from "@/components/admin/formulaire-mot-de-passe-oublie";

export const metadata: Metadata = { title: "Mot de passe oublié | Back-office", robots: { index: false, follow: false } };

export default function PageMotDePasseOublie() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-fond-2 p-6">
      <div className="w-full max-w-sm">
        <h1 className="font-titre text-3xl font-semibold tracking-tight">Choisir mon mot de passe</h1>
        <p className="mt-2 text-sm leading-relaxed text-texte-doux">
          Première connexion ou mot de passe oublié : saisissez le <strong className="text-texte">code d&apos;activation</strong> que la rédaction vous a
          transmis, puis choisissez votre mot de passe. Le code est valable 48 heures.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-texte-doux">Pas de code, ou code expiré ? Demandez-en un nouveau au super-administrateur.</p>
        <FormulaireMotDePasseOublie />
      </div>
    </div>
  );
}
