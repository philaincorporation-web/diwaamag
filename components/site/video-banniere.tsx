"use client";
// Vidéo de la bannière DigieWomen Awards : version ordinateur/tablette (2500 × 514) ou téléphone (1200 × 300),
// choisie selon la largeur d'écran. Une seule des deux est téléchargée. Muette, en boucle, lue seulement
// quand elle est visible. Si l'utilisateur préfère réduire les animations, l'affiche fixe reste affichée.

import { useEffect, useRef, useState } from "react";

const SOURCES = {
  ordinateur: "/videos/digiewomen_awards_ordinateur_2500x515.mp4",
  telephone: "/videos/digiewomen_awards_telephone_1200x300.mp4",
};

export function VideoBanniere({ affiche, titre, className }: { affiche: string; titre: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 767px)");
    const choisir = () => setSrc(reduit.matches ? null : mobile.matches ? SOURCES.telephone : SOURCES.ordinateur);
    choisir();
    reduit.addEventListener("change", choisir);
    mobile.addEventListener("change", choisir);
    return () => {
      reduit.removeEventListener("change", choisir);
      mobile.removeEventListener("change", choisir);
    };
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.25 });
    obs.observe(v);
    return () => obs.disconnect();
  }, [src]);

  return (
    <video
      ref={ref}
      key={src ?? "affiche"}
      src={src ?? undefined}
      poster={affiche}
      muted
      loop
      playsInline
      autoPlay
      preload="auto"
      aria-label={titre}
      className={className}
    />
  );
}
