"use client";
// Zone de travail du studio : Cropper.js v1 (recadrage libre ou à ratio, zoom, rotation, retournements).
// Cropper.js ne produit aucun fichier ici : on lit seulement la géométrie (getData), convertie en fractions du
// cadre de l'image tournée, que le serveur rejoue sur l'original (lib/image-studio/traitement.ts).
import { useEffect, useRef } from "react";
import type CropperType from "cropperjs";
import "cropperjs/dist/cropper.css";
import { cadreTourne, normaliserRotation, type Recette } from "@/lib/image-studio/recette";

export type Geometrie = Pick<Recette, "rotation" | "retournementH" | "retournementV" | "recadrage">;

export type CommandesRecadreur = {
  appliquer: (g: Geometrie) => void;
  tourner: (deg: number) => void;
  tournerVers: (deg: number) => void;
  retourner: (sens: "h" | "v") => void;
  zoomer: (pas: number) => void;
  ratio: (r: number | null) => void;
  /** Ratio de l'image entière dans son orientation actuelle. */
  ratioOriginal: () => number | null;
  /** Résultat du cadrage (rotation, miroirs, recadrage), réduit, pour les aperçus du navigateur. */
  rendu: () => Promise<Blob | null>;
};

const arrondi = (n: number) => Math.round(n * 1e5) / 1e5;

export function Recadreur({
  src,
  alt,
  filtre,
  commandes,
  onChange,
  onPret,
}: {
  src: string;
  alt: string;
  /** Identifiant du filtre SVG des couleurs, appliqué aux images de Cropper.js. */
  filtre: string | null;
  commandes: React.RefObject<CommandesRecadreur | null>;
  onChange: (g: Geometrie) => void;
  onPret: () => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const rappel = useRef({ onChange, onPret });
  useEffect(() => {
    rappel.current = { onChange, onPret };
  });

  useEffect(() => {
    let cropper: CropperType | null = null;
    let annule = false;

    const lire = (): Geometrie | null => {
      if (!cropper) return null;
      const d = cropper.getData();
      const img = cropper.getImageData();
      if (!img.naturalWidth) return null;
      const cadre = cadreTourne(img.naturalWidth, img.naturalHeight, d.rotate);
      const borne = (n: number) => Math.min(1, Math.max(0, n));
      const x = borne(d.x / cadre.l);
      const y = borne(d.y / cadre.h);
      const l = Math.min(1 - x, borne(d.width / cadre.l));
      const h = Math.min(1 - y, borne(d.height / cadre.h));
      const entier = x < 0.002 && y < 0.002 && l > 0.996 && h > 0.996;
      return {
        rotation: normaliserRotation(d.rotate),
        retournementH: d.scaleX < 0,
        retournementV: d.scaleY < 0,
        recadrage: entier || l <= 0 || h <= 0 ? null : { x: arrondi(x), y: arrondi(y), l: arrondi(l), h: arrondi(h) },
      };
    };
    let ratioCourant = NaN;
    /** Après une rotation, Cropper.js garde la taille d'affichage : l'image tournée déborderait de la zone et le cadre
     *  serait limité à la partie visible. On la réajuste pour qu'elle tienne entière dans la zone de travail. */
    const ajuster = () => {
      if (!cropper) return;
      const zone = cropper.getContainerData();
      const c = cropper.getCanvasData();
      const k = Math.min(zone.width / c.naturalWidth, zone.height / c.naturalHeight);
      const l = c.naturalWidth * k;
      const h = c.naturalHeight * k;
      // En mode 1, l'image ne peut pas devenir plus petite que le cadre : on le retire le temps du réajustement.
      const cadre = cropper.getCropBoxData();
      cropper.clear();
      cropper.setCanvasData({ left: (zone.width - l) / 2, top: (zone.height - h) / 2, width: l, height: h });
      cropper.crop();
      cropper.setCropBoxData(cadre);
    };
    const signaler = () => {
      const g = lire();
      if (g) rappel.current.onChange(g);
    };

    import("cropperjs").then(({ default: Cropper }) => {
      if (annule || !image.current) return;
      cropper = new Cropper(image.current, {
        viewMode: 1,
        dragMode: "move",
        autoCropArea: 1,
        checkCrossOrigin: false,
        checkOrientation: false,
        background: true,
        responsive: true,
        restore: false,
        toggleDragModeOnDblclick: false,
        ready: () => rappel.current.onPret(),
        cropend: signaler,
        zoom: () => undefined,
      });
      commandes.current = {
        appliquer: (g) => {
          if (!cropper) return;
          ratioCourant = NaN;
          cropper.setAspectRatio(NaN);
          cropper.rotateTo(g.rotation);
          cropper.scale(g.retournementH ? -1 : 1, g.retournementV ? -1 : 1);
          ajuster();
          const img = cropper.getImageData();
          const cadre = cadreTourne(img.naturalWidth, img.naturalHeight, g.rotation);
          const r = g.recadrage ?? { x: 0, y: 0, l: 1, h: 1 };
          cropper.setData({ x: r.x * cadre.l, y: r.y * cadre.h, width: r.l * cadre.l, height: r.h * cadre.h });
          signaler();
        },
        tourner: (deg) => {
          if (!cropper) return;
          cropper.rotate(deg);
          ajuster();
          cropper.setAspectRatio(ratioCourant); // cadre réinitialisé sur toute l'image tournée
          signaler();
        },
        tournerVers: (deg) => {
          if (!cropper) return;
          cropper.rotateTo(deg);
          ajuster();
          signaler();
        },
        retourner: (sens) => {
          if (!cropper) return;
          const d = cropper.getData();
          if (sens === "h") cropper.scaleX(-d.scaleX || -1);
          else cropper.scaleY(-d.scaleY || -1);
          signaler();
        },
        zoomer: (pas) => cropper?.zoom(pas),
        ratio: (r) => {
          ratioCourant = r ?? NaN;
          cropper?.setAspectRatio(ratioCourant);
          signaler();
        },
        rendu: () =>
          new Promise<Blob | null>((ok) => {
            try {
              const c = cropper?.getCroppedCanvas({ maxWidth: 1200, maxHeight: 1200, imageSmoothingQuality: "high" });
              if (!c) return ok(null);
              c.toBlob((b) => ok(b), "image/webp", 0.85);
            } catch {
              ok(null); // image d'un autre domaine sans autorisation CORS : pas d'aperçu local
            }
          }),
        ratioOriginal: () => {
          if (!cropper) return null;
          const img = cropper.getImageData();
          const c = cadreTourne(img.naturalWidth, img.naturalHeight, Math.round(cropper.getData().rotate / 90) * 90);
          return c.l / c.h;
        },
      };
    });
    return () => {
      annule = true;
      cropper?.destroy();
      commandes.current = null;
    };
  }, [src, commandes]);

  return (
    <div className="studio-zone h-full w-full" style={filtre ? ({ "--filtre-studio": `url(#${filtre})` } as React.CSSProperties) : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Cropper.js travaille sur un <img> natif */}
      <img ref={image} src={src} alt={alt} crossOrigin="anonymous" className="block max-w-full" />
    </div>
  );
}
