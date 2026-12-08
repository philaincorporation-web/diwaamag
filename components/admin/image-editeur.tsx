"use client";
// Vue d'une image dans l'éditeur d'article : même structure que sur le site (<figure class="bloc-image">), avec la
// légende et le crédit saisis directement sous l'image, et le cadrage réglé à la souris (glisser l'image dans son
// cadre) quand un format recadré est choisi.

import { useRef, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Check, Crop, Move } from "lucide-react";
import { FORMATS_IMAGE, ecrireCadrage, lireCadrage, lireFormat, lirePoint, positionCadrage, type Cadrage } from "@/lib/blocs";

/** Attributs du bloc qui ne vont pas sur la figure (ils sont portés par l'image ou affichés autrement). */
const SUR_L_IMAGE = new Set(["src", "alt", "title", "class", "width", "height", "data-format", "data-point", "data-credit", "data-cadrage"]);

/** Attributs HTML du bloc reportés sur la figure (taille, placement, identifiant, masquage, appareils…). */
export function attributsFigure({ HTMLAttributes }: { HTMLAttributes: Record<string, unknown> }): Record<string, string> {
  const res: Record<string, string> = {};
  for (const [k, v] of Object.entries(HTMLAttributes)) {
    if (SUR_L_IMAGE.has(k) || v === null || v === undefined || v === false) continue;
    res[k] = v === true ? "" : String(v);
  }
  return res;
}

const POINTS: Record<string, Cadrage> = { centre: { x: 50, y: 50 }, haut: { x: 50, y: 0 }, bas: { x: 50, y: 100 }, gauche: { x: 0, y: 50 }, droite: { x: 100, y: 50 } };

/**
 * Glisser une image recadrée (object-fit: cover) dans son cadre : renvoie le nouveau cadrage. Le déplacement est
 * rapporté à la partie cachée de l'image, comme si on la faisait coulisser derrière une fenêtre.
 */
export function useCadrageGlisse(depart: () => Cadrage, onFin: (c: Cadrage) => void) {
  const [enCours, setEnCours] = useState<Cadrage | null>(null);
  const glisse = useRef<{ x: number; y: number; c: Cadrage; ox: number; oy: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    e.preventDefault();
    e.stopPropagation();
    const l = img.clientWidth;
    const h = img.clientHeight;
    const echelle = Math.max(l / img.naturalWidth, h / img.naturalHeight);
    glisse.current = { x: e.clientX, y: e.clientY, c: depart(), ox: img.naturalWidth * echelle - l, oy: img.naturalHeight * echelle - h };
    img.setPointerCapture(e.pointerId);
    setEnCours(glisse.current.c);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    const g = glisse.current;
    if (!g) return;
    const borne = (v: number) => Math.min(100, Math.max(0, v));
    setEnCours({
      x: g.ox > 1 ? borne(g.c.x - ((e.clientX - g.x) / g.ox) * 100) : g.c.x,
      y: g.oy > 1 ? borne(g.c.y - ((e.clientY - g.y) / g.oy) * 100) : g.c.y,
    });
  };
  const finir = () => {
    if (!glisse.current) return;
    glisse.current = null;
    setEnCours((c) => {
      if (c) onFin(c);
      return null;
    });
  };
  return { enCours, gestes: { onPointerDown, onPointerMove, onPointerUp: finir, onPointerCancel: finir } };
}

const CHAMP = "w-full bg-transparent text-center outline-none placeholder:text-texte-doux/60 focus:bg-fond-2";

export function VueImage({ node, updateAttributes, selected, editor }: ReactNodeViewProps) {
  const a = node.attrs;
  const format = lireFormat(a.format);
  const editable = editor.isEditable;
  const [reglage, setReglage] = useState(false);
  const cadrage = () => lireCadrage(a.cadrage) ?? POINTS[lirePoint(a.point)] ?? POINTS.centre;
  const { enCours, gestes } = useCadrageGlisse(cadrage, (c) => updateAttributes({ cadrage: ecrireCadrage(c) }));
  const position = enCours ? `${enCours.x}% ${enCours.y}%` : positionCadrage(a.cadrage);
  const actifReglage = reglage && format !== "original" && editable;

  return (
    <NodeViewWrapper as="div" className="contents">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- image de l'éditeur (adresse quelconque, même rendu que le site) */}
        <img
          src={String(a.src ?? "")}
          alt={String(a.alt ?? "")}
          data-format={format}
          data-point={lirePoint(a.point)}
          style={position ? { objectPosition: position } : undefined}
          draggable={!actifReglage}
          className={actifReglage ? "cursor-move touch-none select-none outline-2 outline-offset-2 outline-or" : undefined}
          {...(actifReglage ? gestes : {})}
        />
        {editable && (selected || reglage) && (
          <div contentEditable={false} className="absolute left-2 top-2 flex flex-wrap items-center gap-1 rounded bg-noir/85 p-1 text-xs text-white shadow">
            <label className="flex items-center gap-1 pl-1">
              <Crop className="size-3.5" aria-hidden />
              <span className="sr-only">Cadre</span>
              <select
                value={format}
                onChange={(e) => {
                  updateAttributes({ format: e.target.value });
                  if (e.target.value === "original") setReglage(false);
                }}
                className="bg-transparent py-0.5 text-white outline-none [&>option]:text-encre"
              >
                {FORMATS_IMAGE.map((f) => (
                  <option key={f.valeur} value={f.valeur}>
                    {f.libelle}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                if (format === "original") updateAttributes({ format: "paysage" });
                setReglage((r) => !r);
              }}
              className="inline-flex items-center gap-1 rounded bg-or px-2 py-0.5 font-semibold text-noir hover:bg-or-clair"
            >
              {actifReglage ? <Check className="size-3.5" aria-hidden /> : <Move className="size-3.5" aria-hidden />}
              {actifReglage ? "Terminé" : "Ajuster le cadrage"}
            </button>
            {actifReglage && lireCadrage(a.cadrage) && (
              <button type="button" onClick={() => updateAttributes({ cadrage: null })} className="rounded px-2 py-0.5 hover:bg-white/15">
                Recentrer
              </button>
            )}
          </div>
        )}
        {actifReglage && <p contentEditable={false} className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-noir/80 px-2 py-0.5 text-xs text-white">Faites glisser l&apos;image pour choisir la partie visible</p>}
      </div>
      {editable ? (
        <figcaption contentEditable={false}>
          <input
            value={String(a.title ?? "")}
            onChange={(e) => updateAttributes({ title: e.target.value || null })}
            maxLength={300}
            placeholder="Ajouter une légende…"
            aria-label="Légende de l'image"
            className={CHAMP}
          />
          <input
            value={String(a.credit ?? "")}
            onChange={(e) => updateAttributes({ credit: e.target.value || null })}
            maxLength={120}
            placeholder="Crédit photo (facultatif)"
            aria-label="Crédit photo"
            className={`bloc-image-credit ${CHAMP}`}
          />
        </figcaption>
      ) : (
        (a.title || a.credit) && (
          <figcaption>
            {String(a.title ?? "")}
            {a.credit && <span className="bloc-image-credit">© {String(a.credit)}</span>}
          </figcaption>
        )
      )}
    </NodeViewWrapper>
  );
}
