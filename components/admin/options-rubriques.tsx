/**
 * Options d'un <select> de rubriques, regroupées par rubrique principale :
 * chaque groupe propose la rubrique principale puis ses sous-rubriques.
 * Les rubriques doivent arriver triées par ordre.
 */
export type RubriqueArbre = { id: string; nom: string; parentId: string | null };

/** Liste à plat, chaque rubrique principale suivie de ses sous-rubriques (niveau 1). */
export function enArbre<R extends RubriqueArbre>(rubriques: R[]): { r: R; niveau: 0 | 1 }[] {
  const ids = new Set(rubriques.map((r) => r.id));
  return rubriques
    .filter((r) => !r.parentId || !ids.has(r.parentId))
    .flatMap((p) => [
      { r: p, niveau: 0 as const },
      ...rubriques.filter((e) => e.parentId === p.id).map((e) => ({ r: e, niveau: 1 as const })),
    ]);
}

export function OptionsRubriques<R extends RubriqueArbre>({
  rubriques,
  valeur = (r) => r.id,
  libelle = (r) => r.nom,
}: {
  rubriques: R[];
  valeur?: (r: R) => string;
  libelle?: (r: R) => string;
}) {
  const ids = new Set(rubriques.map((r) => r.id));
  // Une sous-rubrique dont la parente est absente de la liste est traitée comme principale.
  const principales = rubriques.filter((r) => !r.parentId || !ids.has(r.parentId));
  return (
    <>
      {principales.map((p) => {
        const enfants = rubriques.filter((e) => e.parentId === p.id);
        if (enfants.length === 0) {
          return <option key={p.id} value={valeur(p)}>{libelle(p)}</option>;
        }
        return (
          <optgroup key={p.id} label={p.nom}>
            <option value={valeur(p)}>{libelle(p)} (rubrique principale)</option>
            {enfants.map((e) => (
              <option key={e.id} value={valeur(e)}>{libelle(e)}</option>
            ))}
          </optgroup>
        );
      })}
    </>
  );
}
