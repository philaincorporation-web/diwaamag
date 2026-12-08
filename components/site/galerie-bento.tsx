"use client";
// Galerie bento : photos en mosaïque compacte sur 2 colonnes (tous les écrans), positions de lib/blocs.ts
// (placementBento). Au clic, la photo s'ouvre en entier dans une petite fenêtre centrée (jamais en plein écran) ;
// fermeture par le bouton ✕, un clic sur le fond sombre ou la touche Échap. Composant réutilisable : une liste de
// photos, une largeur maximale facultative.

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X } from "lucide-react";
import { imageOptimisable } from "@/lib/images";
import { placementBento, positionCadrage, type PhotoCollage } from "@/lib/blocs";

export function GalerieBento({
  photos,
  largeurMax,
  legende,
  libelleFermer = "Fermer",
  libelleAgrandir = "Agrandir la photo",
}: {
  photos: PhotoCollage[];
  /** Largeur maximale de la galerie en pixels (sinon toute la largeur du conteneur). */
  largeurMax?: number | null;
  /** Légende de la galerie, sous les photos. */
  legende?: string | null;
  libelleFermer?: string;
  libelleAgrandir?: string;
}) {
  const [ouverte, setOuverte] = useState<number | null>(null);
  const declencheur = useRef<HTMLButtonElement | null>(null);
  const fermer = useCallback(() => {
    setOuverte(null);
    // Le focus revient sur la photo cliquée (clavier, lecteur d'écran).
    requestAnimationFrame(() => declencheur.current?.focus());
  }, []);

  return (
    <figure className="galerie-bento" style={largeurMax ? { maxWidth: largeurMax } : undefined}>
      <div className="galerie-bento-grille">
        {photos.map((p, i) => (
          <button
            key={`${p.src}-${i}`}
            type="button"
            className="galerie-bento-case"
            style={placementBento(i, photos.length)}
            aria-label={p.alt ? `${libelleAgrandir} : ${p.alt}` : libelleAgrandir}
            aria-haspopup="dialog"
            onClick={(e) => {
              declencheur.current = e.currentTarget;
              setOuverte(i);
            }}
          >
            <Image
              src={p.src}
              unoptimized={!imageOptimisable(p.src)}
              alt=""
              fill
              sizes="(min-width: 768px) 400px, 50vw"
              style={{ objectPosition: positionCadrage(p.cadrage) ?? "50% 50%" }}
            />
          </button>
        ))}
      </div>
      {legende && <figcaption>{legende}</figcaption>}
      {ouverte !== null && photos[ouverte] && <Agrandissement photo={photos[ouverte]} onFermer={fermer} libelleFermer={libelleFermer} />}
    </figure>
  );
}

function Agrandissement({ photo, onFermer, libelleFermer }: { photo: PhotoCollage; onFermer: () => void; libelleFermer: string }) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    bouton.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
      // Le focus reste dans la fenêtre (un seul élément focalisable : le bouton de fermeture).
      if (e.key === "Tab") {
        e.preventDefault();
        bouton.current?.focus();
      }
    };
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [onFermer]);

  const [l, h] = photo.largeur && photo.hauteur ? [photo.largeur, photo.hauteur] : [1600, 1200];
  return createPortal(
    <div className="galerie-bento-fond" onClick={onFermer}>
      <div role="dialog" aria-modal="true" aria-label={photo.alt || "Photo agrandie"} className="galerie-bento-fenetre" onClick={(e) => e.stopPropagation()}>
        <Image
          src={photo.src}
          unoptimized={!imageOptimisable(photo.src)}
          alt={photo.alt}
          width={l}
          height={h}
          sizes="(min-width: 768px) 650px, 90vw"
          className="galerie-bento-image"
          priority
        />
        <button ref={bouton} type="button" onClick={onFermer} aria-label={libelleFermer} className="galerie-bento-fermer">
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>,
    document.body,
  );
}
