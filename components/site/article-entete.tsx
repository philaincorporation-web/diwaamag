// En-tête d'un article (rubrique, titre, chapeau, signature, image de Une ou vidéo).
// Commun à la page publique et à l'aperçu du contrôle multi-écrans : ce que la rédaction contrôle est
// exactement ce que le lecteur voit (DIWAA RESPONSIVE GUARD). Structure et mesures du référentiel éditorial
// (docs/referentiel-editorial.md, d'après Bloomnews) : tout aligné à gauche, dans la colonne de texte.
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps } from "react";
import { CalendarClock, Clock, RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { classesTitre } from "@/lib/blocs";
import { dico, formatDate, lien, type Langue } from "@/lib/i18n";
import { imageOptimisable } from "@/lib/images";
import { positionFocale } from "@/lib/point-focal";
import { EtiquetteRubrique } from "@/components/site/cartes";
import { LecteurVideo } from "@/components/site/texte-riche";
import { UneTransition } from "@/components/site/transition-image";
import type { TypeContenu } from "@/lib/generated/prisma/client";

export type ArticleEntete = {
  /** Présent sur la page publique : l'image de Une reçoit alors la photo de la carte cliquée (transition). */
  slug?: string;
  titre: string;
  chapeau: string;
  type: TypeContenu;
  partenaire: string | null;
  tailleTitre: string | null;
  rubrique: ComponentProps<typeof EtiquetteRubrique>["rubrique"];
  auteur: { id: string; nom: string };
  datePublication: Date | null;
  dateMiseAJour: Date | null;
  tempsLecture: number | null;
  imageUneUrl: string | null;
  imageUneAlt: string | null;
  imageUnePoint: string | null;
  videoUrl: string | null;
};

/** Rubrique, titre, chapeau et signature. */
export function EnTeteArticle({ a, lang, cliquable = true }: { a: ArticleEntete; lang: Langue; cliquable?: boolean }) {
  const t = dico(lang);
  const misAJour = a.dateMiseAJour && a.datePublication && a.dateMiseAJour.getTime() - a.datePublication.getTime() > 60_000;
  return (
    <header className="mt-[7px] sm:mt-[15px] lg:mt-5">
      <div className="flex flex-wrap items-center gap-3">
        <EtiquetteRubrique rubrique={a.rubrique} lang={lang} cliquable={cliquable} />
        <span className="font-titre text-xs uppercase tracking-[0.2em] text-texte-doux">{t.types[a.type]}</span>
        {a.partenaire && <span className="border border-or px-2 py-1 font-titre text-[11px] uppercase leading-none tracking-[0.12em] text-or-fonce">{t.contenuPartenaire}</span>}
      </div>
      <h1 className={cn("mt-3 font-titre font-bold leading-(--rf-h1-interligne) tracking-[-0.04em] text-encre text-balance", classesTitre(a.tailleTitre))}>{a.titre}</h1>
      <p className="mt-2 font-serif text-(length:--rf-chapo) leading-[1.4] text-texte-doux">{a.chapeau}</p>
      <div className="mt-[15px] flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-[1.7] text-texte-doux lg:mt-5">
        <span>
          {t.Par}{" "}
          <Link href={lien(lang, `/auteur/${a.auteur.id}`)} className="font-semibold text-encre hover:text-or-fonce">{a.auteur.nom}</Link>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-4 text-or-fonce" aria-hidden />
          {t.publieLe} <time dateTime={a.datePublication?.toISOString()}>{formatDate(lang, a.datePublication, "heure")}</time>
        </span>
        {misAJour && (
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="size-4 text-or-fonce" aria-hidden />
            {t.misAJourLe} <time dateTime={a.dateMiseAJour!.toISOString()}>{formatDate(lang, a.dateMiseAJour, "heure")}</time>
          </span>
        )}
        {a.tempsLecture && (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4 text-or-fonce" aria-hidden /> {a.tempsLecture} {t.minLecture}
          </span>
        )}
      </div>
    </header>
  );
}

/** Image de Une (avec son point focal) ou vidéo : largeur de la colonne de texte, format 2:1, légende à droite. */
export function UneArticle({ a }: { a: ArticleEntete }) {
  const image = a.imageUneUrl && (
    <div className="relative aspect-[2/1] overflow-hidden bg-fond-2">
      <Image src={a.imageUneUrl} unoptimized={!imageOptimisable(a.imageUneUrl)} alt={a.imageUneAlt || a.titre} fill preload sizes="(min-width: 1024px) 750px, 100vw" className="object-cover" style={{ objectPosition: positionFocale(a.imageUnePoint) }} />
    </div>
  );
  return (
    <div className="mt-[15px] lg:mt-[30px]">
      {a.type === "VIDEO" && a.videoUrl ? (
        <LecteurVideo url={a.videoUrl} titre={a.titre} />
      ) : (
        a.imageUneUrl && (
          <figure>
            {a.slug ? <UneTransition slug={a.slug}>{image}</UneTransition> : image}
            {a.imageUneAlt && <figcaption className="mt-[3px] text-right text-xs leading-[2] text-texte-doux">{a.imageUneAlt}</figcaption>}
          </figure>
        )
      )}
    </div>
  );
}
