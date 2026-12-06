"use client";
// Onglet « Protéger » : tracé des zones à masquer (visages, plaques, documents) et aperçu du filigrane, sur le
// résultat du cadrage. L'aperçu du flou est approximatif (CSS) ; le fichier final est calculé par le serveur.
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { cadreFiligrane, LOGOS_FILIGRANE, type Filigrane, type Zone } from "@/lib/image-studio/recette";

/** Proportions des logos DIWA MAG (1864 × 554). */
const RATIO_LOGO = 1864 / 554;
const arrondi = (n: number) => Math.round(n * 1e4) / 1e4;
const borne = (n: number) => Math.min(1, Math.max(0, n));

export function EditeurZones({
  src,
  zones,
  onChange,
  modeNouvelle,
  selection,
  onSelection,
  filigrane,
  filtre,
}: {
  src: string;
  zones: Zone[];
  onChange: (z: Zone[]) => void;
  modeNouvelle: Zone["mode"];
  selection: number | null;
  onSelection: (i: number | null) => void;
  filigrane: Filigrane | null;
  filtre?: string;
}) {
  const [ratio, setRatio] = useState(16 / 10);
  const [trace, setTrace] = useState<Zone | null>(null);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const cadre = useRef<HTMLDivElement>(null);

  const position = (e: React.PointerEvent) => {
    const r = cadre.current!.getBoundingClientRect();
    return { x: borne((e.clientX - r.left) / r.width), y: borne((e.clientY - r.top) / r.height) };
  };
  const rectangle = (a: { x: number; y: number }, b: { x: number; y: number }): Zone => ({
    x: arrondi(Math.min(a.x, b.x)),
    y: arrondi(Math.min(a.y, b.y)),
    l: arrondi(Math.abs(a.x - b.x)),
    h: arrondi(Math.abs(a.y - b.y)),
    mode: modeNouvelle,
  });

  // Logo : position calculée comme sur le serveur, sur une image virtuelle de 1000 px de large.
  const logo = filigrane ? cadreFiligrane(1000, Math.round(1000 / ratio), filigrane, RATIO_LOGO) : null;
  const hauteurVirtuelle = Math.round(1000 / ratio);

  return (
    <div className="absolute inset-3 grid place-items-center" style={{ containerType: "size" }}>
      <div
        ref={cadre}
        className="relative cursor-crosshair touch-none select-none"
        style={{ aspectRatio: String(ratio), width: `min(100cqw, calc(100cqh * ${ratio}))` }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("[data-zone]")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          depart.current = position(e);
          onSelection(null);
        }}
        onPointerMove={(e) => {
          if (depart.current) setTrace(rectangle(depart.current, position(e)));
        }}
        onPointerUp={(e) => {
          if (!depart.current) return;
          const z = rectangle(depart.current, position(e));
          depart.current = null;
          setTrace(null);
          // Un simple clic ne crée pas de zone (2 % au moins dans chaque sens).
          if (z.l >= 0.02 && z.h >= 0.02) {
            onChange([...zones, z]);
            onSelection(zones.length);
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- résultat du cadrage (adresse blob) */}
        <img
          src={src}
          alt="Résultat du cadrage"
          draggable={false}
          ref={(el) => {
            if (el?.complete && el.naturalHeight) setRatio(el.naturalWidth / el.naturalHeight);
          }}
          onLoad={(e) => e.currentTarget.naturalHeight && setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          className="absolute inset-0 size-full"
          style={{ filter: filtre }}
        />
        {[...zones, ...(trace ? [trace] : [])].map((z, i) => {
          const choisie = i === selection;
          const enCours = trace && i === zones.length;
          return (
            <div
              key={i}
              data-zone={enCours ? undefined : i}
              className={`absolute border-2 ${choisie ? "border-or" : "border-white/80"} ${enCours ? "border-dashed" : "cursor-pointer"}`}
              style={{
                left: `${z.x * 100}%`,
                top: `${z.y * 100}%`,
                width: `${z.l * 100}%`,
                height: `${z.h * 100}%`,
                backdropFilter: z.mode === "flou" ? "blur(14px)" : "blur(6px)",
                WebkitBackdropFilter: z.mode === "flou" ? "blur(14px)" : "blur(6px)",
                backgroundImage:
                  z.mode === "pixels"
                    ? "linear-gradient(rgba(0,0,0,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.18) 1px, transparent 1px)"
                    : undefined,
                backgroundSize: z.mode === "pixels" ? "10% 10%" : undefined,
              }}
              onPointerDown={(e) => {
                if (enCours) return;
                e.stopPropagation();
                onSelection(i);
              }}
            >
              {!enCours && choisie && (
                <button
                  type="button"
                  aria-label="Retirer cette zone"
                  className="absolute -right-3 -top-3 grid size-6 place-items-center rounded-full bg-or text-noir"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    onChange(zones.filter((_, j) => j !== i));
                    onSelection(null);
                  }}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          );
        })}
        {filigrane && logo && (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu du filigrane
          <img
            src={LOGOS_FILIGRANE[filigrane.logo]}
            alt=""
            className="pointer-events-none absolute"
            style={{
              left: `${(logo.gauche / 1000) * 100}%`,
              top: `${(logo.haut / hauteurVirtuelle) * 100}%`,
              width: `${(logo.largeur / 1000) * 100}%`,
              height: `${(logo.hauteur / hauteurVirtuelle) * 100}%`,
              opacity: filigrane.opacite / 100,
            }}
          />
        )}
      </div>
    </div>
  );
}
