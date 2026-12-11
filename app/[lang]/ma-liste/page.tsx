import type { Metadata } from "next";
import { dico } from "@/lib/i18n";
import { langueParams } from "@/lib/seo";
import { EnTetePage } from "@/components/site/liste";
import { ListeMisDeCote } from "@/components/site/ma-liste";

// « Ma liste » : articles mis de côté avec le signet « Lire plus tard ». La liste est lue dans le navigateur
// (localStorage) : la page est statique, la même pour tous, et le service worker la garde pour la lecture hors connexion.

export async function generateMetadata({ params }: PageProps<"/[lang]/ma-liste">): Promise<Metadata> {
  const lang = langueParams((await params).lang);
  return { title: dico(lang).maListe, robots: { index: false, follow: true } };
}

export default async function PageMaListe({ params }: PageProps<"/[lang]/ma-liste">) {
  const lang = langueParams((await params).lang);
  const t = dico(lang);
  return (
    <>
      <EnTetePage surtitre={t.lirePlusTard} titre={t.maListe} description={t.descriptionMaListe} />
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ListeMisDeCote />
      </div>
    </>
  );
}
