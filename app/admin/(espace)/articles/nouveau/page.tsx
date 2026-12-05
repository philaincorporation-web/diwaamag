import type { Metadata } from "next";
import { donneesEditeur } from "@/lib/admin-donnees";
import Link from "next/link";
import { DOCUMENT_VIDE } from "@/lib/content";
import { MODELES_ARTICLE, trouverModele } from "@/lib/modeles-article";
import { LIBELLES_TYPE } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EnTeteAdmin } from "@/components/admin/presentation";
import { FormulaireArticle } from "@/components/admin/formulaire-article";
import { exigerAdmin } from "@/lib/admin";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;

export const metadata: Metadata = { title: "Nouvel article" };

export default async function NouvelArticle({ searchParams }: { searchParams: Promise<{ modele?: string }> }) {
  await exigerAdmin(); // vérification d'accès (rend aussi la page dynamique)
  const [d, { modele: idModele }] = await Promise.all([donneesEditeur(), searchParams]);
  const modele = trouverModele(idModele);
  return (
    <>
      <EnTeteAdmin titre="Nouvel article" description="Brouillon → Publié ou Programmé. Image de Une, texte alternatif et chapeau sont requis pour publier." />
      <nav aria-label="Partir d'un modèle" className="mb-6">
        <p className="mb-2 text-sm font-semibold">Partir d&apos;un modèle</p>
        <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[{ id: "", nom: "Page blanche", description: "Un paragraphe vide, sans structure.", type: null }, ...MODELES_ARTICLE].map((m) => {
            const actif = (modele?.id ?? "") === m.id;
            return (
              <Link
                key={m.id || "vide"}
                href={m.id ? `/admin/articles/nouveau?modele=${m.id}` : "/admin/articles/nouveau"}
                aria-current={actif ? "true" : undefined}
                className={cn("block border px-3 py-2.5 text-xs transition-colors", actif ? "border-or bg-or-clair" : "border-ligne bg-fond hover:border-or")}
              >
                <strong className="block text-sm">{m.nom}</strong>
                {m.type && <span className="font-titre uppercase tracking-[0.1em] text-or-fonce">{LIBELLES_TYPE[m.type]} · </span>}
                <span className="text-texte-doux">{m.description}</span>
              </Link>
            );
          })}
        </div>
        {modele && (
          <p className="mt-2 text-xs text-texte-doux">
            Remplacez chaque consigne « [À compléter : …] » : l&apos;article ne peut pas être publié tant qu&apos;il en reste. Changer de modèle efface le texte non enregistré.
          </p>
        )}
      </nav>
      <FormulaireArticle
        key={modele?.id ?? "vide"}
        {...d}
        article={{
          titre: "",
          slug: "",
          chapeau: "",
          contenu: modele ? modele.contenu() : DOCUMENT_VIDE,
          rubriqueId: "",
          type: modele?.type ?? "ACTUALITE",
          motsCles: "",
          imageUneUrl: "",
          imageUneAlt: "",
          videoUrl: "",
          partenaire: "",
          tailleTitre: "normale",
          aLaUne: false,
          metaTitre: "",
          metaDescription: "",
          dateProgrammee: "",
          statut: "BROUILLON",
        }}
      />
    </>
  );
}
