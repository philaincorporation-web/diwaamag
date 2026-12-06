import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigerSuperAdmin } from "@/lib/admin";
import { CLE_PARAMETRE_STYLES, lireStyles } from "@/lib/styles-globaux";
import { EnTeteAdmin } from "@/components/admin/presentation";
import { FormulaireStylesGlobaux } from "@/components/admin/styles-globaux";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;

export const metadata: Metadata = { title: "Styles du texte" };

export default async function PageStyles() {
  await exigerSuperAdmin();
  const p = await prisma.parametre.findUnique({ where: { cle: CLE_PARAMETRE_STYLES } });
  return (
    <>
      <EnTeteAdmin
        titre="Styles du texte"
        description="Styles partagés par tous les articles : intertitres, chapô, paragraphes, citations, légendes, encadrés. Une modification s'applique à tout le site ; un réglage posé sur un bloc dans l'éditeur reste prioritaire."
      />
      <FormulaireStylesGlobaux initial={lireStyles(p?.valeur)} />
    </>
  );
}
