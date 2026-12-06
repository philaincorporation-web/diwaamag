"use client";
// Studio ouvert par-dessus l'éditeur (bloc image, image de Une) : l'article n'est pas quitté, et l'image enregistrée
// revient directement à l'endroit d'où le studio a été ouvert — après confirmation (« Utiliser… »).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, SlidersHorizontal, X } from "lucide-react";
import { preparerStudio } from "@/lib/actions/image-studio";
import { Studio, type ImageRetouchee, type MediaStudio } from "@/components/admin/image-studio/studio";

function ModaleStudio({ url, alt, libelle, onUtiliser, onFermer }: { url: string; alt: string; libelle: string; onUtiliser: (i: ImageRetouchee) => void; onFermer: () => void }) {
  const [media, setMedia] = useState<MediaStudio | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    preparerStudio(url, alt).then((r) => {
      if (!actif) return;
      if (r.ok) setMedia(r.media);
      else setErreur(r.message);
    });
    // Pas de défilement de la page derrière le studio.
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      actif = false;
      document.body.style.overflow = avant;
    };
  }, [url, alt]);

  return createPortal(
    // Le portail reste dans l'arbre React du formulaire d'article : ses événements ne doivent pas y remonter
    // (sinon l'article serait marqué « modifié » à chaque réglage du studio).
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-noir"
      role="dialog"
      aria-modal
      aria-label="Studio image"
      onChange={(e) => e.stopPropagation()}
      onInput={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onSubmit={(e) => e.stopPropagation()}
    >
      {media ? (
        <Studio media={media} integre={{ libelle, onUtiliser, onFermer }} />
      ) : (
        <div className="grid min-h-dvh place-items-center p-6 text-center text-white">
          {erreur ? (
            <div className="max-w-md space-y-4">
              <p>{erreur}</p>
              <button type="button" onClick={onFermer} className="inline-flex h-10 items-center gap-2 border border-white/30 px-4 text-sm hover:border-or">
                <X className="size-4" aria-hidden /> Fermer
              </button>
            </div>
          ) : (
            <Loader2 className="size-8 animate-spin text-or" aria-label="Chargement du studio" />
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Bouton « Retoucher » + studio intégré. */
export function BoutonRetoucher({
  url,
  alt,
  libelle,
  onUtiliser,
  className,
  children,
  onOuvrir,
}: {
  url: string;
  alt: string;
  /** Libellé du bouton de reprise dans le studio. */
  libelle: string;
  onUtiliser: (i: ImageRetouchee) => void;
  className?: string;
  children?: React.ReactNode;
  /** Appelé à l'ouverture (ex. : noter la position du bloc). */
  onOuvrir?: () => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          onOuvrir?.();
          setOuvert(true);
        }}
      >
        {children ?? (
          <>
            <SlidersHorizontal className="size-4" aria-hidden /> Retoucher
          </>
        )}
      </button>
      {ouvert && (
        <ModaleStudio
          url={url}
          alt={alt}
          libelle={libelle}
          onFermer={() => setOuvert(false)}
          onUtiliser={(i) => {
            setOuvert(false);
            onUtiliser(i);
          }}
        />
      )}
    </>
  );
}
