import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";
import { EnTeteAdmin } from "@/components/admin/presentation";
import { ControleResponsive } from "@/components/admin/responsive-guard/controle";
import { classesBouton } from "@/components/admin/styles";
import type { NoeudContenu } from "@/lib/responsive-guard/corrections";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;
export const metadata: Metadata = { title: "Contrôle multi-écrans" };

/** DIWAA RESPONSIVE GUARD : l'article sur les écrans de référence, diagnostic et exceptions de l'équipe. */
export default async function PageControleResponsive({ params }: PageProps<"/admin/articles/[id]/responsive">) {
  await exigerAdmin();
  const { id } = await params;
  const [article, exceptions, controle] = await Promise.all([
    prisma.article.findUnique({ where: { id }, select: { id: true, titre: true, modifieLe: true, tailleTitre: true, statut: true, contenu: true } }),
    prisma.exceptionResponsive.findMany({ where: { articleId: id }, orderBy: { creeLe: "desc" }, include: { auteur: { select: { nom: true } } } }),
    prisma.controleResponsive.findUnique({ where: { articleId: id }, include: { auteur: { select: { nom: true } } } }),
  ]);
  if (!article) notFound();
  return (
    <>
      <EnTeteAdmin
        titre="Contrôle multi-écrans"
        description={article.titre}
        actions={
          <Link href={`/admin/articles/${article.id}`} className={classesBouton.secondaire}>
            Revenir à l&apos;édition
          </Link>
        }
      />
      <ControleResponsive
        article={{ id: article.id, titre: article.titre, tailleTitre: article.tailleTitre, statut: article.statut, contenu: article.contenu as unknown as NoeudContenu }}
        exceptionsInitiales={exceptions.map((e) => ({ id: e.id, code: e.code, bloc: e.bloc, raison: e.raison, auteur: e.auteur.nom, creeLe: e.creeLe.toISOString() }))}
        dernier={
          controle
            ? { verifieLe: controle.verifieLe.toISOString(), auteur: controle.auteur.nom, modifieDepuis: article.modifieLe.getTime() > controle.versionDu.getTime() }
            : null
        }
      />
    </>
  );
}
