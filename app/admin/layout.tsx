import type { Metadata, Viewport } from "next";
import { Racine } from "@/components/racine";
import { StylesGlobaux } from "@/components/site/styles-globaux";

export const metadata: Metadata = {
  title: { default: "Back-office", template: "%s | Back-office DIWA MAG" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#111111" };

/** Racine du back-office (interface en français). Styles globaux du texte : l'éditeur montre le rendu du site. */
export default function RacineAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <Racine lang="fr">
      <StylesGlobaux />
      {children}
    </Racine>
  );
}
