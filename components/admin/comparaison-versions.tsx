// Affichage de la comparaison entre une version enregistrée et l'article actuel (page « Comparer » de l'historique).
import type { TiptapDoc } from "@/lib/content";
import { comparer, nombreDeMots, type Changement } from "@/lib/diff-versions";
import { Carte } from "@/components/admin/presentation";
import { cn } from "@/lib/cn";

/** Blocs identiques consécutifs au-delà desquels on replie (on garde le premier et le dernier pour le contexte). */
const REPLI = 3;

function Bloc({ c }: { c: Changement }) {
  if (c.type === "modif") {
    return (
      <div className="border-l-4 border-or bg-or-clair/40 px-4 py-3">
        <p className="mb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-or-fonce">{c.nom} · modifié</p>
        <p className="leading-relaxed">
          {c.mots.map((m, i) =>
            m.type === "egal" ? (
              <span key={i}>{m.valeur}</span>
            ) : m.type === "ajout" ? (
              <ins key={i} className="bg-emerald-500/20 text-encre no-underline">{m.valeur}</ins>
            ) : (
              <del key={i} className="bg-danger/15 text-danger">{m.valeur}</del>
            ),
          )}
        </p>
      </div>
    );
  }
  const styles = {
    egal: "border-ligne text-texte-doux",
    ajout: "border-emerald-500 bg-emerald-500/10",
    retrait: "border-danger bg-danger/10 line-through decoration-danger/60",
  }[c.type];
  const etiquette = { egal: "", ajout: " · ajouté", retrait: " · retiré" }[c.type];
  return (
    <div className={cn("border-l-4 px-4 py-3", styles)}>
      <p className="mb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] no-underline">{c.bloc.nom}{etiquette}</p>
      <p className="leading-relaxed">{c.bloc.texte || <em>(vide)</em>}</p>
    </div>
  );
}

export function ComparaisonVersions({
  titreAvant,
  titreApres,
  avant,
  apres,
  libelles = { avant: "Cette version", apres: "Actuel", resume: true },
}: {
  titreAvant: string;
  titreApres: string;
  avant: TiptapDoc;
  apres: TiptapDoc;
  /** Noms des deux côtés (historique : « Cette version » / « Actuel ») ; resume : explication de l'historique. */
  libelles?: { avant: string; apres: string; resume: boolean };
}) {
  const changements = comparer(avant, apres);
  const compte = (t: Changement["type"]) => changements.filter((c) => c.type === t).length;
  const [motsAvant, motsApres] = [nombreDeMots(avant), nombreDeMots(apres)];

  // Repli des longues suites de blocs identiques.
  const affichage: (Changement | { type: "repli"; n: number })[] = [];
  for (let i = 0; i < changements.length; ) {
    if (changements[i].type !== "egal") {
      affichage.push(changements[i++]);
      continue;
    }
    let j = i;
    while (j < changements.length && changements[j].type === "egal") j++;
    const suite = changements.slice(i, j);
    if (suite.length > REPLI) {
      if (i > 0) affichage.push(suite[0]);
      affichage.push({ type: "repli", n: suite.length - (i > 0 ? 1 : 0) - (j < changements.length ? 1 : 0) });
      if (j < changements.length) affichage.push(suite[suite.length - 1]);
    } else affichage.push(...suite);
    i = j;
  }
  const rien = changements.every((c) => c.type === "egal") && titreAvant === titreApres;

  return (
    <>
      <Carte titre="En résumé">
        <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <li><strong>{compte("modif")}</strong> bloc{compte("modif") > 1 ? "s" : ""} retouché{compte("modif") > 1 ? "s" : ""}</li>
          <li className="text-emerald-600"><strong>{compte("ajout")}</strong> ajouté{compte("ajout") > 1 ? "s" : ""} depuis</li>
          <li className="text-danger"><strong>{compte("retrait")}</strong> retiré{compte("retrait") > 1 ? "s" : ""} depuis</li>
          <li>{motsAvant} → <strong>{motsApres}</strong> mots</li>
        </ul>
        {libelles.resume && (
          <p className="mt-3 text-xs text-texte-doux">
            En vert, ce qui a été ajouté depuis cette version ; en rouge barré, ce qui a été retiré. Restaurer remet le titre et le texte de cette version.
          </p>
        )}
      </Carte>

      <Carte titre="Titre" className="mt-6">
        {titreAvant === titreApres ? (
          <p className="text-sm text-texte-doux">Inchangé : {titreApres}</p>
        ) : (
          <div className="space-y-1 text-sm">
            <p><span className="text-xs uppercase tracking-[0.1em] text-texte-doux">{libelles.avant} · </span><del className="text-danger">{titreAvant}</del></p>
            <p><span className="text-xs uppercase tracking-[0.1em] text-texte-doux">{libelles.apres} · </span><ins className="no-underline">{titreApres}</ins></p>
          </div>
        )}
      </Carte>

      <Carte titre="Contenu" className="mt-6">
        {rien ? (
          <p className="text-sm text-texte-doux">Aucune différence de contenu.</p>
        ) : (
          <div className="space-y-2 text-sm">
            {affichage.map((c, i) =>
              c.type === "repli" ? (
                <p key={i} className="py-1 text-center text-xs text-texte-doux">… {c.n} bloc{c.n > 1 ? "s" : ""} identique{c.n > 1 ? "s" : ""} …</p>
              ) : (
                <Bloc key={i} c={c} />
              ),
            )}
          </div>
        )}
      </Carte>
    </>
  );
}
