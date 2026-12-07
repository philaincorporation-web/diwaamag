// DIWAA RESPONSIVE GUARD : bilan du dernier contrôle multi-écrans, dans la colonne « Publication » de l'article.
// Information seulement : la publication n'est jamais bloquée par ce bilan.
import Link from "next/link";
import { MonitorSmartphone, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { classesBouton } from "@/components/admin/styles";
import { GRAVITES, libelleBloc, REGLES, type Bilan, type Gravite } from "@/lib/responsive-guard/regles";

export type BilanResponsiveVue = { bilan: Bilan; verifieLe: string; modifieDepuis: boolean };

const CASES: Record<Gravite, { libelle: [string, string]; classes: string; puce: string }> = {
  erreur: { libelle: ["erreur", "erreurs"], classes: "bg-danger/10 text-danger", puce: "bg-danger" },
  avertissement: { libelle: ["avertissement", "avertissements"], classes: "bg-or-clair text-[#7a4a00] dark:text-or-fonce", puce: "bg-[#d97706]" },
  information: { libelle: ["information", "informations"], classes: "bg-[#e8efff] text-[#1d4ed8] dark:bg-[#1d2a4a] dark:text-[#9db5ff]", puce: "bg-[#2563eb]" },
};

export function BilanResponsive({ articleId, controle }: { articleId: string; controle: BilanResponsiveVue | null }) {
  const lien = `/admin/articles/${articleId}/responsive`;
  return (
    <div className="space-y-3 border border-ligne bg-fond p-4">
      <p className="flex items-center gap-2 font-titre text-sm uppercase tracking-[0.14em]">
        <MonitorSmartphone className="size-4 text-or-fonce" aria-hidden /> Bilan multi-écrans
      </p>
      {!controle ? (
        <p className="text-sm text-texte-doux">Pas encore contrôlé sur les écrans de 320 à 1920 px.</p>
      ) : (
        <>
          <p className="text-xs text-texte-doux">Vérifié le {new Date(controle.verifieLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</p>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {GRAVITES.map((g) => (
              <div key={g} className={cn("px-1 py-2", CASES[g].classes)}>
                <span className="block text-xl font-bold">{controle.bilan.comptes[g]}</span>
                <span className="text-[11px] font-semibold">{CASES[g].libelle[controle.bilan.comptes[g] > 1 ? 1 : 0]}</span>
              </div>
            ))}
          </div>
          {controle.bilan.principaux.filter((p) => p.gravite !== "information").length > 0 && (
            <ul className="space-y-1.5 text-xs">
              {controle.bilan.principaux
                .filter((p) => p.gravite !== "information")
                .slice(0, 4)
                .map((p) => (
                  <li key={`${p.code}@${p.bloc}`} className="flex gap-2">
                    <span className={cn("mt-1 size-2 shrink-0", CASES[p.gravite].puce)} aria-hidden />
                    <span>
                      <strong>{Math.min(...p.largeurs)} px</strong> · {libelleBloc(p.bloc)} : {REGLES[p.code]?.titre.toLowerCase() ?? p.code}
                    </span>
                  </li>
                ))}
            </ul>
          )}
          {controle.modifieDepuis && (
            <p className="flex gap-1.5 text-xs text-[#7a4a00] dark:text-or-fonce">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Article modifié depuis : enregistrez puis relancez la vérification.
            </p>
          )}
        </>
      )}
      <p className="bg-fond-2 px-2.5 py-2 text-xs text-texte-doux">Information seulement : la publication reste toujours possible.</p>
      <Link href={lien} className={cn(classesBouton.secondaire, "w-full")}>
        Ouvrir le contrôle multi-écrans
      </Link>
    </div>
  );
}
