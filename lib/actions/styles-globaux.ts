"use server";

// Enregistrement des styles globaux du texte (super administrateur) : table Parametre, clé « styles-globaux ».
// Les valeurs sont filtrées par lireStyles (paliers connus uniquement) ; le cache du site est invalidé aussitôt.

import { updateTag } from "next/cache";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import { exigerSuperAdmin, journaliser } from "@/lib/admin";
import { TAGS } from "@/lib/data";
import { CLE_PARAMETRE_STYLES, lireStyles, type ValeursStyles } from "@/lib/styles-globaux";

export async function enregistrerStylesGlobaux(valeurs: ValeursStyles): Promise<{ ok: true; valeurs: ValeursStyles } | { ok: false; message: string }> {
  const admin = await exigerSuperAdmin();
  const propres = lireStyles(valeurs);
  try {
    await prisma.parametre.upsert({
      where: { cle: CLE_PARAMETRE_STYLES },
      create: { cle: CLE_PARAMETRE_STYLES, valeur: propres as Prisma.InputJsonValue },
      update: { valeur: propres as Prisma.InputJsonValue },
    });
  } catch {
    return { ok: false, message: "Enregistrement impossible pour le moment. Réessayez." };
  }
  await journaliser(admin.id, "modifier", "styles_globaux", null, propres as Prisma.InputJsonValue);
  updateTag(TAGS.stylesGlobaux);
  return { ok: true, valeurs: propres };
}
