import type { Metadata } from "next";
import { donneesEditeur } from "@/lib/admin-donnees";
import { DOCUMENT_VIDE } from "@/lib/content";
import { MODELES_ARTICLE } from "@/lib/modeles-article";
import { LIBELLES_TYPE } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EnTeteAdmin } from "@/components/admin/presentation";
import { FormulaireArticle } from "@/components/admin/formulaire-article";
import { exigerAdmin } from "@/lib/admin";
import { modelesArticleEnregistres } from "@/lib/actions/modeles-blocs";
import { LienModele, Vignette } from "@/components/admin/bibliotheque-modeles";
import type { TiptapDoc } from "@/lib/content";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;

export const metadata: Metadata = { title: "Nouvel article" };

export default async function NouvelArticle({ searchParams }: { searchParams: Promise<{ modele?: string }> }) {
  await exigerAdmin(); // vérification d'accès (rend aussi la page dynamique)
  const [d, { modele: idModele }, enregistres] = await Promise.all([donneesEditeur(), searchParams, modelesArticleEnregistres()]);
  // Modèles fournis, puis modèles enregistrés par les rédacteurs (bibliothèque partagée, « perso-<id> »).
  const modeles = [
    ...MODELES_ARTICLE.map((m) => ({ ...m, categorie: m.categorie as string, auteur: null as string | null })),
    ...enregistres.map((m) => ({
      id: `perso-${m.id}`,
      nom: m.nom,
      description: m.description ?? "Modèle enregistré.",
      categorie: "Modèles enregistrés",
      type: m.typeArticle ?? ("ACTUALITE" as const),
      auteur: m.auteur,
      contenu: (): TiptapDoc => ({ type: "doc", content: m.contenu.length ? m.contenu : DOCUMENT_VIDE.content }),
    })),
  ];
  const modele = modeles.find((m) => m.id === idModele);
  // Page blanche en tête, puis les modèles par catégorie (les modèles enregistrés à la fin).
  const vide = { id: "", nom: "Page blanche", description: "Un paragraphe vide, sans structure.", type: null, auteur: null, contenu: null, categorie: "Pour commencer" };
  const groupes = [...[vide, ...modeles].reduce((g, m) => g.set(m.categorie, [...(g.get(m.categorie) ?? []), m]), new Map<string, (typeof vide | (typeof modeles)[number])[]>())];
  return (
    <>
      <EnTeteAdmin titre="Nouvel article" description="Brouillon → Publié ou Programmé. Image de Une, texte alternatif et chapeau sont requis pour publier." />
      <nav aria-label="Partir d'un modèle" className="mb-6">
        {/* Repliée une fois un modèle choisi : le formulaire passe au premier plan. */}
        <details open={!modele} className="group">
          <summary className="mb-2 cursor-pointer text-sm font-semibold">
            Partir d&apos;un modèle {modele && <span className="font-normal text-texte-doux">· modèle choisi : {modele.nom} (cliquez pour en changer)</span>}
          </summary>
          {groupes.map(([categorie, liste]) => (
            <section key={categorie} className="mb-4">
              <h2 className="mb-2 font-titre text-xs uppercase tracking-[0.14em] text-texte-doux">{categorie}</h2>
              <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
                {liste.map((m) => {
                  const actif = (modele?.id ?? "") === m.id;
                  return (
                    <LienModele
                      key={m.id || "vide"}
                      href={m.id ? `/admin/articles/nouveau?modele=${m.id}` : "/admin/articles/nouveau"}
                      aria-current={actif ? "true" : undefined}
                      className={cn("block border px-3 py-2.5 text-xs transition-colors", actif ? "border-or bg-or-clair" : "border-ligne bg-fond hover:border-or")}
                    >
                      {m.contenu ? <Vignette blocs={m.contenu().content} className="mb-2 h-24" /> : <div className="mb-2 grid h-24 place-items-center border border-dashed border-ligne bg-fond text-texte-doux">+</div>}
                      <strong className="block text-sm">{m.nom}</strong>
                      {m.type && <span className="font-titre uppercase tracking-[0.1em] text-or-fonce">{LIBELLES_TYPE[m.type]} · </span>}
                      <span className="text-texte-doux">{m.description}</span>
                      {m.auteur && <span className="mt-1 block text-[11px] text-texte-doux">Enregistré par {m.auteur}</span>}
                    </LienModele>
                  );
                })}
              </div>
            </section>
          ))}
        </details>
        {modele && (
          <p className="mt-2 text-xs text-texte-doux">
            Remplacez chaque consigne « [À compléter : …] » : l&apos;article ne peut pas être publié tant qu&apos;il en reste. Changer de modèle remplace le texte non enregistré (une confirmation est demandée). Dans l&apos;éditeur, « Appliquer un modèle » ajoute un modèle sans effacer le texte.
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
          imageUnePoint: "",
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
