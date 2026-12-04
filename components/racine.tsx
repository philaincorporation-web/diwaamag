// Squelette HTML commun aux deux racines (site public et back-office) : polices, styles et thème.
import { Montserrat } from "next/font/google";
import { MotionConfig } from "@/components/ui/motion-config";
import { ScriptTheme } from "@/components/script-theme";
import "@/app/globals.css";

// Police unique, celle de digiewomenawards.com : Montserrat (fonte variable, toutes graisses), avec son italique
// pour les citations et les passages en italique des articles.
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], style: ["normal", "italic"] });

export function Racine({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html
      lang={lang}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${montserrat.variable} antialiased`}
    >
      <body className="flex min-h-dvh flex-col">
        <ScriptTheme />
        <MotionConfig>{children}</MotionConfig>
      </body>
    </html>
  );
}
