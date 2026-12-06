"use client";
// Point focal : choix sur l'image (clic, glisser ou flèches du clavier) et aperçus aux cadres réels du site.
// Les aperçus utilisent exactement le rendu du site : object-fit: cover + object-position (lib/point-focal.ts).
import { useState } from "react";
import Image from "next/image";
import { Crosshair } from "lucide-react";
import { CADRES_SITE, POINT_PAR_DEFAUT, positionFocale, ecrirePointFocal, lirePointFocal, type PointFocal } from "@/lib/point-focal";
import { imageOptimisable } from "@/lib/images";

/** Image entière avec un repère déplaçable. `valeur` au format « x,y » ou null (pas de point : haut de l'image). */
export function ChoixPointFocal({
  src,
  alt,
  valeur,
  onChange,
  filtre,
  sombre,
}: {
  src: string;
  alt: string;
  valeur: string | null;
  onChange: (v: string | null) => void;
  /** Filtre CSS appliqué à l'image (aperçu des couleurs du studio). */
  filtre?: string;
  sombre?: boolean;
}) {
  const p = lirePointFocal(valeur);
  // Le cadre cliquable a exactement les proportions de l'image (20 rem de haut au plus) : clic = position dans l'image.
  const [ratio, setRatio] = useState(16 / 10);
  const affiche: PointFocal = p ?? POINT_PAR_DEFAUT;
  const placer = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onChange(ecrirePointFocal({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }));
  };
  const clavier = (e: React.KeyboardEvent) => {
    const pas = e.shiftKey ? 10 : 2;
    const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
    if (!d) return;
    e.preventDefault();
    onChange(ecrirePointFocal({ x: affiche.x + d[0], y: affiche.y + d[1] }));
  };
  return (
    <div className="space-y-2">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Point focal : partie de l'image toujours visible"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={affiche.x}
        aria-valuetext={p ? `${p.x} % depuis la gauche, ${p.y} % depuis le haut` : "Non défini : haut de l'image"}
        style={{ aspectRatio: String(ratio), width: `min(100%, ${20 * ratio}rem)` }}
        className="relative mx-auto cursor-crosshair touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-or"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          placer(e);
        }}
        onPointerMove={(e) => e.buttons === 1 && placer(e)}
        onKeyDown={clavier}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- image de travail (adresse locale, Cloudinary ou blob) */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          ref={(el) => {
            // Image déjà chargée avant l'hydratation : onLoad ne sera pas appelé.
            if (el?.complete && el.naturalHeight) setRatio(el.naturalWidth / el.naturalHeight);
          }}
          onLoad={(e) => e.currentTarget.naturalHeight && setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          className="absolute inset-0 size-full"
          style={{ filter: filtre }}
        />
        {p && (
          <span
            className="pointer-events-none absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-or bg-or/25 shadow-[0_0_0_2px_rgba(0,0,0,0.45)]"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            aria-hidden
          >
            <Crosshair className="size-full p-1 text-white" />
          </span>
        )}
      </div>
      <p className={`flex flex-wrap items-center justify-between gap-2 text-xs ${sombre ? "text-white/60" : "text-texte-doux"}`}>
        <span>{p ? "Cliquez sur le sujet (visage, objet) pour déplacer le point." : "Aucun point focal : le site garde le haut de l'image. Cliquez sur le sujet pour en définir un."}</span>
        {p && (
          <button type="button" className={`font-semibold underline ${sombre ? "text-white" : "text-encre"}`} onClick={() => onChange(null)}>
            Retirer le point
          </button>
        )}
      </p>
    </div>
  );
}

/** L'image telle que le site la recadrera sur chaque écran. */
export function ApercusCadres({ src, point, filtre, sombre }: { src: string; point: string | null; filtre?: string; sombre?: boolean }) {
  const position = positionFocale(point);
  const optimise = !src.startsWith("blob:") && !src.startsWith("data:");
  return (
    <ul className="grid grid-cols-2 gap-3">
      {CADRES_SITE.map((c) => (
        <li key={c.cle} className={c.cle === "une-ordi" ? "col-span-2" : undefined}>
          <div className="relative w-full overflow-hidden bg-fond-2" style={{ aspectRatio: String(c.ratio) }}>
            {optimise ? (
              <Image src={src} unoptimized={!imageOptimisable(src)} alt="" fill sizes="320px" className="object-cover" style={{ objectPosition: position, filter: filtre }} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- rendu local du studio (blob)
              <img src={src} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: position, filter: filtre }} />
            )}
          </div>
          <p className={`mt-1 text-[11px] ${sombre ? "text-white/60" : "text-texte-doux"}`}>{c.libelle}</p>
        </li>
      ))}
    </ul>
  );
}
