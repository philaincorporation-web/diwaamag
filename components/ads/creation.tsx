"use client";
// Rendu d'une création publicitaire dans son cadre : image (création mobile distincte via <picture>),
// GIF (affiché comme une image) ou vidéo muette lue seulement quand l'encart est visible.

import { getImageProps } from "next/image";
import { useEffect, useRef } from "react";
import { imageOptimisable } from "@/lib/images";
import type { PubliciteAffichee } from "@/lib/data";
import { SOURCES, TAILLES, type FormeEncart } from "@/components/ads/cadres";
import { texteAlt } from "@/components/ads/use-pub";

const VIDEO = /\.(mp4|webm)(\?.*)?$/i;

function VideoPub({ src, titre }: { src: string; titre: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        if (!v.src) v.src = src;
        v.play().catch(() => {});
      } else v.pause();
    }, { threshold: 0.5 });
    obs.observe(v);
    return () => obs.disconnect();
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="none" aria-label={titre} className="size-full object-cover" />;
}

export function Creation({
  pub,
  forme,
  lang,
  prioritaire = false,
  naturel = false,
  onErreur,
}: {
  pub: PubliciteAffichee;
  forme: FormeEncart;
  lang: "fr" | "en";
  prioritaire?: boolean;
  /** Billboard et bannières (images) : la création prend toute la largeur, à ses propres proportions. */
  naturel?: boolean;
  onErreur?: () => void;
}) {
  const alt = texteAlt(pub, lang);
  if (VIDEO.test(pub.imageUrl)) {
    // Vidéo sur tablette et ordinateur ; sur téléphone, l'image mobile si elle existe. La vidéo masquée
    // (display: none) n'est jamais visible, donc jamais téléchargée.
    if (!pub.imageMobileUrl || VIDEO.test(pub.imageMobileUrl)) return <VideoPub src={pub.imageUrl} titre={alt} />;
    return (
      <>
        <div className="hidden size-full md:block">
          <VideoPub src={pub.imageUrl} titre={alt} />
        </div>
        <div className="size-full md:hidden">
          <Creation pub={{ ...pub, imageUrl: pub.imageMobileUrl, imageMobileUrl: null }} forme={forme} lang={lang} prioritaire={prioritaire} onErreur={onErreur} />
        </div>
      </>
    );
  }

  const [lo, ha] = SOURCES[forme].desktop;
  const commun = {
    alt,
    sizes: TAILLES[forme],
    loading: prioritaire ? ("eager" as const) : ("lazy" as const),
    fetchPriority: prioritaire ? ("high" as const) : ("auto" as const),
  };
  const { props: principale } = getImageProps({ ...commun, src: pub.imageUrl, width: lo, height: ha, unoptimized: !imageOptimisable(pub.imageUrl) });
  const mobile =
    pub.imageMobileUrl && !VIDEO.test(pub.imageMobileUrl)
      ? getImageProps({ ...commun, src: pub.imageMobileUrl, width: SOURCES[forme].mobile[0], height: SOURCES[forme].mobile[1], unoptimized: !imageOptimisable(pub.imageMobileUrl) }).props
      : null;

  const rendu = (className: string, fond = false) => {
    const img = (
      // getImageProps : balise <img> volontaire, pour servir une création distincte sur mobile (direction artistique).
      // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
      <img {...principale} {...(fond ? { alt: "", "aria-hidden": true, fetchPriority: "low" as const } : { onError: onErreur })} className={className} />
    );
    if (!mobile) return img;
    return (
      <picture>
        <source media="(max-width: 767px)" srcSet={mobile.srcSet ?? mobile.src} sizes={commun.sizes} />
        {img}
      </picture>
    );
  };

  if (forme !== "billboard" && forme !== "banner") return rendu("size-full object-cover");
  // Billboard et bannières hors carrousel : toute la largeur, hauteur selon les proportions de la création
  // (rien n'est rogné ni déformé, aucune bande sur les côtés).
  if (naturel) return rendu("block h-auto w-full");
  // Dans un cadre fixe (carrousel) : la création est affichée en entier, sur le fond uni de l'encart.
  return rendu("size-full object-contain");
}
