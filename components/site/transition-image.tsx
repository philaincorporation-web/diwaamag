"use client";
// Piste 1 : la photo de la carte devient l'image de Une de l'article (View Transitions de React).
// Le même article peut figurer dans plusieurs blocs d'une page ; deux éléments ne peuvent pas porter le même nom
// de transition. Le nom n'est donc donné qu'à la vignette de la carte sur laquelle le lecteur vient de cliquer.
import { ViewTransition, useEffect, useRef, useState } from "react";

const nomTransitionArticle = (slug: string) => `article-une-${slug}`;

export function VignetteTransition({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [actif, setActif] = useState(false);
  const repere = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const carte = repere.current?.closest("article");
    if (!carte) return;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const surClic = (e: MouseEvent) => {
      // Clic simple seulement : un nouvel onglet ou une fenêtre ne déclenche pas de transition.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest("a");
      if (!a || !a.pathname.endsWith(`/article/${slug}`)) return;
      setActif(true);
      clearTimeout(minuteur);
      minuteur = setTimeout(() => setActif(false), 1500);
    };
    carte.addEventListener("click", surClic, true);
    return () => {
      carte.removeEventListener("click", surClic, true);
      clearTimeout(minuteur);
    };
  }, [slug]);

  return (
    <>
      <span ref={repere} hidden />
      {/* Toujours le même arbre (pas de remontage de l'image) : seul le nom change. Sans nom, default="none" : rien ne bouge. */}
      <ViewTransition name={actif ? nomTransitionArticle(slug) : undefined} share="morph-une" default="none">
        {children}
      </ViewTransition>
    </>
  );
}

/** Image de Une de la page article : cible de la transition. */
export function UneTransition({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={nomTransitionArticle(slug)} share="morph-une" default="none">
      {children}
    </ViewTransition>
  );
}
