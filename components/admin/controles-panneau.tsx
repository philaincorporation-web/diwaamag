"use client";

// Petits contrôles des panneaux de réglage de l'éditeur (bandeau au-dessus du texte et panneau Propriétés).
import { cn } from "@/lib/cn";

export const classesChampPanneau = "h-9 w-full border border-ligne bg-fond px-2 text-sm outline-none focus:border-or";

export function Reglage({ label, children, large }: { label: string; children: React.ReactNode; large?: boolean }) {
  return (
    <label className={cn("block text-sm", large && "sm:col-span-2")}>
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
    </label>
  );
}

export function Choix({ valeur, options, onChange }: { valeur: string; options: readonly { valeur: string; libelle: string }[]; onChange: (v: string) => void }) {
  return (
    <select className={classesChampPanneau} value={valeur} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.valeur} value={o.valeur}>
          {o.libelle}
        </option>
      ))}
    </select>
  );
}

export const classesBoutonPanneau = "inline-flex h-9 items-center gap-1 border px-3 text-sm font-semibold disabled:pointer-events-none disabled:opacity-40";

type Option = { valeur: string; libelle: string };

/** Choix en boutons segmentés quand les libellés sont courts (5 au plus), sinon liste déroulante. */
export function Segments({ valeur, options, onChange, label }: { valeur: string; options: readonly Option[]; onChange: (v: string) => void; label: string }) {
  if (options.length > 5 || options.some((o) => o.libelle.length > 12) || options.reduce((n, o) => n + o.libelle.length, 0) > 30) return <Choix valeur={valeur} options={options} onChange={onChange} />;
  return (
    <div role="radiogroup" aria-label={label} className="flex">
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          role="radio"
          aria-checked={o.valeur === valeur}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(o.valeur)}
          className={cn(
            "-ml-px h-8 min-w-0 flex-1 border px-1 text-xs font-semibold first:ml-0",
            o.valeur === valeur ? "relative z-10 border-noir bg-noir text-white dark:border-or dark:bg-or dark:text-noir" : "border-ligne bg-fond hover:border-or",
          )}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}

/** Libellé de réglage au-dessus d'un contrôle qui n'est pas un champ (boutons segmentés). */
export function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-sm">
      <p className="mb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-texte-doux">{label}</p>
      {children}
    </div>
  );
}
