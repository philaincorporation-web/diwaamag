"use client";
// Bloc « Collage photo » de l'éditeur : mosaïque de photos (cases calculées d'après leur nombre, lib/blocs.ts) et,
// au choix, un texte à côté (titre et paragraphes saisis directement). Chaque photo remplit sa case ; on règle la
// partie visible en la faisant glisser. Même structure et mêmes styles que sur le site (app/globals.css).

import { useState } from "react";
import { createPortal } from "react-dom";
import { Node, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type ReactNodeViewProps } from "@tiptap/react";
import { ChevronLeft, ChevronRight, ImagePlus, LayoutGrid, Text, Trash2, X } from "lucide-react";
import {
  COTES_COLLAGE,
  CONTENU_COLLAGE,
  MAX_PHOTOS_COLLAGE,
  casesCollage,
  ecrireCadrage,
  lireCadrage,
  lireCoteCollage,
  lirePhotosCollage,
  type PhotoCollage,
} from "@/lib/blocs";
import { lirePointFocal } from "@/lib/point-focal";
import { SelecteurMedia, type MediaLeger } from "@/components/admin/mediatheque";
import { attributsFigure, useCadrageGlisse } from "@/components/admin/image-editeur";

function CasePhoto({
  photo,
  forme,
  rang,
  total,
  editable,
  onChange,
  onDeplacer,
  onRetirer,
}: {
  photo: PhotoCollage;
  forme: string;
  rang: number;
  total: number;
  editable: boolean;
  onChange: (p: PhotoCollage) => void;
  onDeplacer: (sens: -1 | 1) => void;
  onRetirer: () => void;
}) {
  const { enCours, gestes } = useCadrageGlisse(
    () => lireCadrage(photo.cadrage) ?? { x: 50, y: 50 },
    (c) => onChange({ ...photo, cadrage: ecrireCadrage(c) }),
  );
  const c = enCours ?? lireCadrage(photo.cadrage) ?? { x: 50, y: 50 };
  const bouton = "grid size-7 place-items-center rounded bg-noir/80 text-white hover:bg-or hover:text-noir disabled:opacity-30";
  return (
    <div className="bloc-collage-case group" data-case={forme}>
      {/* eslint-disable-next-line @next/next/no-img-element -- aperçu de l'éditeur, même rendu que le site */}
      <img
        src={photo.src}
        alt={photo.alt}
        draggable={false}
        style={{ objectPosition: `${c.x}% ${c.y}%` }}
        className={editable ? "cursor-move touch-none select-none" : undefined}
        title={editable ? "Faites glisser pour choisir la partie visible" : undefined}
        {...(editable ? gestes : {})}
      />
      {editable && (
        <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <button type="button" className={bouton} disabled={rang === 0} onClick={() => onDeplacer(-1)} aria-label="Placer avant">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" className={bouton} disabled={rang === total - 1} onClick={() => onDeplacer(1)} aria-label="Placer après">
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            className={bouton}
            onClick={() => {
              const alt = prompt("Texte alternatif : que montre cette photo ?", photo.alt);
              if (alt !== null) onChange({ ...photo, alt: alt.trim() });
            }}
            aria-label="Texte alternatif"
            title="Texte alternatif"
          >
            <Text className="size-4" />
          </button>
          <button type="button" className={bouton} onClick={onRetirer} aria-label="Retirer la photo">
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
      {editable && !photo.alt && <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-white">Texte alternatif manquant</span>}
    </div>
  );
}

function VueCollage({ node, updateAttributes, deleteNode, selected, editor, extension }: ReactNodeViewProps) {
  const medias = (extension.options as { medias: MediaLeger[] }).medias;
  const photos = lirePhotosCollage(node.attrs.images);
  const cases = casesCollage(photos.length);
  const cote = lireCoteCollage(node.attrs.cote);
  const editable = editor.isEditable;
  const [choix, setChoix] = useState(false);
  const majPhotos = (liste: PhotoCollage[]) => updateAttributes({ images: liste });
  const ajouter = (m: MediaLeger) => {
    if (photos.length >= MAX_PHOTOS_COLLAGE) return;
    const point = lirePointFocal(m.pointFocal);
    majPhotos([...photos, { src: m.url, alt: m.texteAlternatif ?? "", cadrage: point ? ecrireCadrage(point) : null }]);
  };

  return (
    <NodeViewWrapper as="div" className="contents">
      {editable && (
        <div contentEditable={false} className={`mb-2 flex flex-wrap items-center gap-2 border-b border-ligne pb-2 font-sans text-xs ${selected ? "opacity-100" : "opacity-80"}`}>
          <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wide text-or-fonce">
            <LayoutGrid className="size-3.5" aria-hidden /> Collage photo · {photos.length} photo{photos.length > 1 ? "s" : ""}
          </span>
          <select value={cote} onChange={(e) => updateAttributes({ cote: e.target.value })} aria-label="Place du texte" className="h-7 border border-ligne bg-fond px-1.5 text-xs">
            {COTES_COLLAGE.map((c) => (
              <option key={c.valeur} value={c.valeur}>
                {c.libelle}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setChoix(true)}
            disabled={photos.length >= MAX_PHOTOS_COLLAGE}
            className="inline-flex h-7 items-center gap-1 border border-or bg-or-clair/40 px-2 font-semibold hover:bg-or-clair disabled:opacity-40"
          >
            <ImagePlus className="size-3.5" aria-hidden /> Ajouter une photo
          </button>
          <button type="button" onClick={() => deleteNode()} className="ml-auto inline-flex h-7 items-center gap-1 px-1.5 text-texte-doux hover:text-danger" aria-label="Supprimer le collage">
            <X className="size-4" />
          </button>
        </div>
      )}
      <div className="bloc-collage-corps">
        <NodeViewContent as="div" className={`bloc-collage-texte${cote === "aucun" ? " !flex opacity-40" : ""}`} />
        <figure className="bloc-collage-photos" contentEditable={false}>
          {photos.length ? (
            <div className="bloc-collage-grille">
              {photos.map((p, i) => (
                <CasePhoto
                  key={`${p.src}-${i}`}
                  photo={p}
                  forme={cases[i]}
                  rang={i}
                  total={photos.length}
                  editable={editable}
                  onChange={(nouvelle) => majPhotos(photos.map((q, k) => (k === i ? nouvelle : q)))}
                  onDeplacer={(sens) => {
                    const liste = [...photos];
                    [liste[i], liste[i + sens]] = [liste[i + sens], liste[i]];
                    majPhotos(liste);
                  }}
                  onRetirer={() => majPhotos(photos.filter((_, k) => k !== i))}
                />
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setChoix(true)}
              disabled={!editable}
              className="grid aspect-[2/1] w-full place-items-center border-2 border-dashed border-ligne font-sans text-sm text-texte-doux hover:border-or hover:text-encre"
            >
              <span className="flex flex-col items-center gap-2">
                <ImagePlus className="size-7" aria-hidden />
                Ajoutez des photos : elles s&apos;emboîtent automatiquement dans les cases
              </span>
            </button>
          )}
          {editable ? (
            <figcaption>
              <input
                value={String(node.attrs.legende ?? "")}
                onChange={(e) => updateAttributes({ legende: e.target.value || null })}
                maxLength={300}
                placeholder="Ajouter une légende au collage…"
                aria-label="Légende du collage"
                className="w-full bg-transparent text-center outline-none placeholder:text-texte-doux/60 focus:bg-fond-2"
              />
            </figcaption>
          ) : (
            node.attrs.legende && <figcaption>{String(node.attrs.legende)}</figcaption>
          )}
        </figure>
      </div>
      {editable && cote === "aucun" && <p contentEditable={false} className="mt-1 font-sans text-[11px] text-texte-doux">Texte masqué sur le site (« Sans texte »).</p>}
      {choix &&
        createPortal(
          <SelecteurMedia
            medias={medias}
            ouvert
            onFermer={() => setChoix(false)}
            onChoisir={(m) => {
              ajouter(m);
              setChoix(false);
            }}
          />,
          document.body,
        )}
    </NodeViewWrapper>
  );
}

export const Collage = Node.create<{ medias: MediaLeger[] }>({
  name: "collage",
  group: "block",
  content: CONTENU_COLLAGE,
  defining: true,
  isolating: true,
  draggable: true,
  addOptions() {
    return { medias: [] };
  },
  addAttributes() {
    return {
      images: {
        default: [],
        parseHTML: (el) => lirePhotosCollage(el.getAttribute("data-images")),
        renderHTML: (attrs) => ({ "data-images": JSON.stringify(lirePhotosCollage(attrs.images)) }),
      },
      cote: {
        default: "gauche",
        parseHTML: (el) => lireCoteCollage(el.getAttribute("data-cote")),
        renderHTML: (attrs) => ({ "data-cote": lireCoteCollage(attrs.cote) }),
      },
      legende: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-legende"),
        renderHTML: (attrs) => (attrs.legende ? { "data-legende": String(attrs.legende) } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-collage]", contentElement: ".bloc-collage-texte" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-collage": "", class: "bloc-collage" }), ["div", { class: "bloc-collage-corps" }, ["div", { class: "bloc-collage-texte" }, 0]]];
  },
  addNodeView() {
    return ReactNodeViewRenderer(VueCollage, { as: "div", className: "bloc-collage", attrs: attributsFigure });
  },
});
