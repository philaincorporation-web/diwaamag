import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";
import { dateHeure } from "@/lib/format";
import type { TiptapDoc } from "@/lib/content";
import { restaurerVersion } from "@/lib/actions/articles";
import { EnTeteAdmin } from "@/components/admin/presentation";
import { ComparaisonVersions } from "@/components/admin/comparaison-versions";
import { BoutonAction } from "@/components/admin/ui";

// Page liée à la session : rendue à la demande.
export const instant = false;

export const metadata: Metadata = { title: "Comparer une version" };

/** Ce qui a changé entre une version enregistrée et l'article actuel, avec restauration possible. */
export default async function ComparerVersion({ params }: { params: Promise<{ id: string; versionId: string }> }) {
  await exigerAdmin();
  const { id, versionId } = await params;
  const [article, version] = await Promise.all([
    prisma.article.findUnique({ where: { id }, select: { id: true, titre: true, contenu: true } }),
    prisma.articleVersion.findUnique({ where: { id: versionId }, include: { modifiePar: { select: { nom: true } } } }),
  ]);
  if (!article || !version || version.articleId !== article.id) notFound();

  return (
    <>
      <EnTeteAdmin
        titre="Comparer une version"
        description={`Version du ${dateHeure(version.creeLe)} (${version.modifiePar.nom}) comparée à l'article actuel.`}
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href={`/admin/articles/${article.id}`} className="inline-flex h-9 items-center gap-1.5 border border-ligne px-3 text-sm font-semibold hover:border-or">
          <ArrowLeft className="size-4" aria-hidden /> Revenir à l&apos;article
        </Link>
        <BoutonAction action={restaurerVersion.bind(null, version.id)} confirmation="Restaurer cette version du titre et du contenu ? L'article actuel reste dans l'historique." className="h-9 px-3">
          <RotateCcw className="size-4" aria-hidden /> Restaurer cette version
        </BoutonAction>
      </div>

      <ComparaisonVersions titreAvant={version.titre} titreApres={article.titre} avant={version.contenu as unknown as TiptapDoc} apres={article.contenu as unknown as TiptapDoc} />
    </>
  );
}
