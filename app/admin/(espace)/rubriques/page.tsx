import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { supprimerRubrique } from "@/lib/actions/gestion";
import { Carte, EnTeteAdmin } from "@/components/admin/presentation";
import { BoutonAction } from "@/components/admin/ui";
import { FormulaireRubrique, LigneRubriqueEditable } from "@/components/admin/formulaires";
import { exigerAdmin } from "@/lib/admin";

// Page liée à la session : rendue à la demande (navigation bloquante assumée).
export const instant = false;

export const metadata: Metadata = { title: "Rubriques" };

type RubriqueAdmin = Awaited<ReturnType<typeof chargerRubriques>>[number];

function chargerRubriques() {
  return prisma.rubrique.findMany({
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
    include: { _count: { select: { articles: true, enfants: true } } },
  });
}

function Ligne({ r, parents, sous = false }: { r: RubriqueAdmin; parents: { id: string; nom: string }[]; sous?: boolean }) {
  const supprimable = r._count.articles === 0 && r._count.enfants === 0;
  return (
    <LigneRubriqueEditable rubrique={r} parents={parents} aDesEnfants={r._count.enfants > 0}>
      <div className={`flex min-w-0 flex-1 items-center gap-3 ${sous ? "pl-6" : ""}`}>
        {sous ? (
          <span className="text-texte-doux" aria-hidden>↳</span>
        ) : (
          <span className="size-3 shrink-0 rounded-full" style={{ background: r.couleur ?? "#cda40e" }} aria-hidden />
        )}
        <div className="min-w-0">
          <p className={sous ? "text-sm font-medium" : "font-semibold"}>
            {r.nom}
            {r.nomEn && <span className="ml-1 text-xs font-normal text-texte-doux">/ {r.nomEn}</span>}{" "}
            <span className="text-xs font-normal text-texte-doux">· ordre {r.ordre}</span>
          </p>
          <p className="text-xs text-texte-doux">
            /rubrique/{r.slug} · {r._count.articles} article(s)
            {!sous && r._count.enfants > 0 && <> · {r._count.enfants} sous-rubrique(s)</>}
          </p>
        </div>
      </div>
      {supprimable && (
        <BoutonAction action={supprimerRubrique.bind(null, r.id)} variante="danger" className="h-8 px-2" titre="Supprimer" confirmation={`Supprimer la rubrique « ${r.nom} » ?`}>
          <Trash2 className="size-4" />
        </BoutonAction>
      )}
    </LigneRubriqueEditable>
  );
}

export default async function PageRubriques() {
  await exigerAdmin(); // vérification d'accès (rend aussi la page dynamique)
  const rubriques = await chargerRubriques();
  const principales = rubriques.filter((r) => !r.parentId);
  const parents = principales.map((r) => ({ id: r.id, nom: r.nom }));
  return (
    <>
      <EnTeteAdmin
        titre="Rubriques"
        description="Rubriques principales et leurs sous-rubriques. L'ordre règle l'affichage dans la navigation et dans le Mega Menu."
      />
      <Carte titre={`Rubriques principales (${principales.length}) et sous-rubriques (${rubriques.length - principales.length})`}>
        <ul className="divide-y divide-ligne">
          {principales.map((p) => (
            <li key={p.id}>
              <Ligne r={p} parents={parents} />
              {p._count.enfants > 0 && (
                <ul className="divide-y divide-ligne border-t border-dashed border-ligne">
                  {rubriques
                    .filter((e) => e.parentId === p.id)
                    .map((e) => (
                      <li key={e.id}>
                        <Ligne r={e} parents={parents} sous />
                      </li>
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Carte>
      <Carte titre="Nouvelle rubrique ou sous-rubrique" className="mt-6">
        <FormulaireRubrique parents={parents} />
      </Carte>
    </>
  );
}
