import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loader2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { exigerAdmin } from "@/lib/admin";
import { sourceAutorisee, urlTravail } from "@/lib/image-studio/adresses";
import { Studio } from "@/components/admin/image-studio/studio";

// DIWAA IMAGE STUDIO : plein écran, hors de la barre latérale du back-office. Page liée à la session.
export const instant = false;
export const metadata: Metadata = { title: "Studio image" };

export default function PageStudio({ params }: PageProps<"/admin/studio/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center bg-noir">
          <Loader2 className="size-8 animate-spin text-or" aria-label="Chargement" />
        </div>
      }
    >
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: { params: PageProps<"/admin/studio/[id]">["params"] }) {
  await exigerAdmin();
  const { id } = await params;
  const m = await prisma.media.findUnique({ where: { id }, include: { parent: { select: { id: true, texteAlternatif: true } } } });
  if (!m || m.type !== "IMAGE" || !sourceAutorisee(m.url)) notFound();
  return (
    <Studio
      media={{
        id: m.id,
        url: m.url,
        apercuUrl: urlTravail(m.url),
        alt: m.texteAlternatif,
        legende: m.legende ?? "",
        credit: m.credit ?? "",
        source: m.source ?? "",
        droits: m.droits ?? "",
        largeur: m.largeur,
        hauteur: m.hauteur,
        poids: m.poids,
        pointFocal: m.pointFocal,
        original: m.parent ? { id: m.parent.id, alt: m.parent.texteAlternatif } : null,
      }}
    />
  );
}
