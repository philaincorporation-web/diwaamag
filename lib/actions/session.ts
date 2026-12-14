"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { signIn, signOut, CodeActivationExpire } from "@/auth";
import { getAdmin, journaliser } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { adresseClient, autoriser } from "@/lib/limite-requetes";

export async function connexion(_: { erreur?: string } | null, formData: FormData) {
  const retour = String(formData.get("retour") || "/admin");
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: retour.startsWith("/admin") ? retour : "/admin",
    });
    return null;
  } catch (e) {
    if (e instanceof CodeActivationExpire || (e instanceof CredentialsSignin && e.code === "code-expire"))
      return { erreur: "Ce code d'activation a expiré (validité : 48 heures). Demandez-en un nouveau à la rédaction." };
    if (e instanceof AuthError) return { erreur: "Adresse e-mail ou mot de passe incorrect, ou compte désactivé." };
    throw e; // redirection de succès
  }
}

export async function deconnexion() {
  const admin = await getAdmin();
  if (admin) await journaliser(admin.id, "DECONNEXION", "Session");
  await signOut({ redirectTo: "/admin/connexion" });
}

export type EtatMotDePasse = { ok: boolean; message: string } | null;

/**
 * « Mot de passe oublié ? » : le rédacteur choisit son mot de passe avec le code d'activation
 * généré par le super-administrateur (valable 48 h). Aucun e-mail n'est nécessaire.
 * Le message d'erreur est le même quel que soit le motif (adresse inconnue, code faux ou périmé),
 * pour ne pas révéler quels comptes existent.
 */
export async function definirMotDePasse(_: EtatMotDePasse, formData: FormData): Promise<EtatMotDePasse> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const code = String(formData.get("code") || "").trim();
  const nouveau = String(formData.get("nouveau") || "");
  const confirmation = String(formData.get("confirmation") || "");

  if (!email || !code) return { ok: false, message: "Indiquez votre adresse e-mail et votre code d'activation." };
  if (nouveau.length < 10) return { ok: false, message: "Le nouveau mot de passe doit comporter au moins 10 caractères." };
  if (nouveau !== confirmation) return { ok: false, message: "Les deux mots de passe ne correspondent pas." };

  const ip = adresseClient(await headers());
  if (!autoriser(`mdp-ip:${ip}`, 10, 15 * 60_000).ok || !autoriser(`mdp-email:${email}`, 6, 15 * 60_000).ok) {
    return { ok: false, message: "Trop de tentatives. Réessayez dans quelques minutes." };
  }

  const refus = { ok: false, message: "Adresse e-mail ou code d'activation incorrect, ou code expiré. Demandez un nouveau code à la rédaction." };
  const admin = await prisma.admin.findUnique({ where: { email } });
  if (!admin || !admin.actif || !admin.doitChangerMotDePasse) return refus;
  if (admin.motDePasseExpireLe && admin.motDePasseExpireLe < new Date()) return refus;
  if (!(await bcrypt.compare(code, admin.motDePasse))) return refus;
  if (nouveau === code) return { ok: false, message: "Choisissez un mot de passe différent du code d'activation." };

  await prisma.admin.update({
    where: { id: admin.id },
    data: { motDePasse: await bcrypt.hash(nouveau, 12), doitChangerMotDePasse: false, motDePasseExpireLe: null },
  });
  await journaliser(admin.id, "CHANGEMENT_MOT_DE_PASSE", "Admin", admin.id, { via: "code d'activation" });
  return { ok: true, message: "Mot de passe enregistré. Vous pouvez maintenant vous connecter." };
}
