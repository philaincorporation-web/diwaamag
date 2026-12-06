// Styles globaux du texte des articles (lib/styles-globaux.ts) : variables CSS posées sur le corps d'article,
// pour le site comme pour l'éditeur du back-office. Rien n'est ajouté tant que la charte n'a pas été modifiée.
import { getCssStylesGlobaux } from "@/lib/data";

export async function StylesGlobaux() {
  const css = await getCssStylesGlobaux();
  if (!css) return null;
  return (
    <style href="diwa-styles-globaux" precedence="medium">
      {css}
    </style>
  );
}
