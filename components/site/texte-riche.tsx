// Rendu serveur sécurisé du contenu Tiptap (JSON) en éléments React — aucun HTML brut n'est injecté.
import Image from "next/image";
import { Fragment } from "react";
import type { TiptapDoc, TiptapMark, TiptapNode } from "@/lib/content";
import { slugify, texteBrut } from "@/lib/content";
import { imageOptimisable } from "@/lib/images";
import { attributsTexte, lireAlignement, lireFormat, lirePoint, lireRepartition, lireStyleEncadre, lireTaille } from "@/lib/blocs";

function lienSur(href: unknown): string | null {
  if (typeof href !== "string") return null;
  return /^(https?:|mailto:|\/)/i.test(href) ? href : null;
}

function appliquerMarques(contenu: React.ReactNode, marques: TiptapMark[] = []) {
  return marques.reduce<React.ReactNode>((acc, m) => {
    switch (m.type) {
      case "bold":
        return <strong>{acc}</strong>;
      case "italic":
        return <em>{acc}</em>;
      case "strike":
        return <s>{acc}</s>;
      case "underline":
        return <u>{acc}</u>;
      case "code":
        return <code className="rounded bg-fond-2 px-1 font-mono text-[0.9em]">{acc}</code>;
      case "link": {
        const href = lienSur(m.attrs?.href);
        if (!href) return acc;
        const externe = /^https?:/i.test(href);
        return (
          <a href={href} target={externe ? "_blank" : undefined} rel={externe ? "noopener nofollow" : undefined}>
            {acc}
          </a>
        );
      }
      default:
        return acc;
    }
  }, contenu);
}

function idVideo(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { type: "youtube" as const, id: yt[1] };
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { type: "vimeo" as const, id: vimeo[1] };
  return null;
}

export function LecteurVideo({ url, titre }: { url: string; titre: string }) {
  const v = idVideo(url);
  if (v) {
    const src = v.type === "youtube" ? `https://www.youtube-nocookie.com/embed/${v.id}` : `https://player.vimeo.com/video/${v.id}`;
    return (
      <div className="relative aspect-video w-full overflow-hidden bg-noir">
        <iframe
          src={src}
          title={titre}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      </div>
    );
  }
  if (lienSur(url)) {
    return <video src={url} controls preload="metadata" className="aspect-video w-full bg-noir" aria-label={titre} />;
  }
  return null;
}

function Noeud({ n }: { n: TiptapNode }): React.ReactNode {
  const enfants = n.content?.map((c, i) => <Noeud key={i} n={c} />);
  switch (n.type) {
    case "doc":
      return <>{enfants}</>;
    case "text":
      return appliquerMarques(n.text ?? "", n.marks);
    case "paragraph":
      return enfants?.length ? <p {...attributsTexte(n.attrs)}>{enfants}</p> : null;
    case "heading": {
      const id = slugify(texteBrut(n));
      const style = attributsTexte(n.attrs);
      return Number(n.attrs?.level) === 3 ? <h3 id={id} {...style}>{enfants}</h3> : <h2 id={id} {...style}>{enfants}</h2>;
    }
    case "blockquote":
      return <blockquote>{enfants}</blockquote>;
    case "bulletList":
      return <ul>{enfants}</ul>;
    case "orderedList":
      return <ol start={Number(n.attrs?.start ?? 1)}>{enfants}</ol>;
    case "listItem":
      return <li>{enfants}</li>;
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr />;
    case "codeBlock":
      return (
        <pre className="overflow-x-auto rounded bg-noir p-4 font-mono text-sm text-white">
          <code>{enfants}</code>
        </pre>
      );
    case "image": {
      const src = lienSur(n.attrs?.src);
      if (!src) return null;
      const alt = String(n.attrs?.alt ?? "");
      const legende = n.attrs?.title ? String(n.attrs.title) : null;
      const credit = n.attrs?.credit ? String(n.attrs.credit) : null;
      const taille = lireTaille(n.attrs?.taille);
      const alignement = lireAlignement(n.attrs?.alignement);
      // Largeur réellement occupée, pour charger une image à la bonne résolution.
      const largeur = taille === "petite" || alignement !== "centre" ? 400 : taille === "moyenne" ? 600 : 800;
      return (
        <figure className="bloc-image" data-taille={taille} data-alignement={alignement}>
          <Image
            src={src}
            unoptimized={!imageOptimisable(src)}
            alt={alt}
            width={1200}
            height={800}
            sizes={`(min-width: 768px) ${largeur}px, 100vw`}
            data-format={lireFormat(n.attrs?.format)}
            data-point={lirePoint(n.attrs?.point)}
          />
          {(legende || credit) && (
            <figcaption>
              {legende}
              {credit && <span className="bloc-image-credit">{/^©/.test(credit) ? credit : `© ${credit}`}</span>}
            </figcaption>
          )}
        </figure>
      );
    }
    case "colonnes":
      return (
        <div className="bloc-colonnes" data-repartition={lireRepartition(n.attrs?.repartition)}>
          {enfants}
        </div>
      );
    case "colonne":
      return <div className="bloc-colonne">{enfants}</div>;
    case "encadre":
      return (
        <aside className="bloc-encadre" data-style={lireStyleEncadre(n.attrs?.style)}>
          {enfants}
        </aside>
      );
    case "youtube":
    case "video": {
      const src = typeof n.attrs?.src === "string" ? n.attrs.src : null;
      return src ? <LecteurVideo url={src} titre="Vidéo intégrée" /> : null;
    }
    default:
      return enfants ? <Fragment>{enfants}</Fragment> : null;
  }
}

/** Une transition publicitaire (ART-02) du corps de l'article. */
export type EncartTexte = {
  /** Rang de la transition dans l'article (0 = la première). */
  rang: number;
  /** Rang parmi les transitions automatiques : 0 = campagne la plus prioritaire non imposée. */
  decalage: number;
  /** Campagne imposée par la rédaction pour cette transition, sinon null (choix automatique). */
  publicite: string | null;
  /** Campagnes imposées dans l'article, écartées du choix automatique. */
  epinglees: string[];
};

/** Nombre minimal de transitions publicitaires dans un article (complétées automatiquement). */
export const TRANSITIONS_MINIMUM = 3;

/**
 * Plan des encarts du corps :
 * - transitions (ART-02) : les blocs « Publicité » placés par la rédaction, complétés jusqu'au minimum par
 *   des transitions automatiques réparties régulièrement après des paragraphes (jamais en toute fin de texte,
 *   jamais collées à une autre) ;
 * - pavés mobiles (COL-01) : un pavé entre deux transitions éloignées, et un après la dernière.
 */
export function planEncarts(blocs: TiptapNode[], minimum: number) {
  const marqueurs = blocs.flatMap((b, i) => (b.type === "encartPub" ? [i] : []));
  const occupes = [...marqueurs];
  const libre = (i: number) => occupes.every((j) => Math.abs(j - i) >= 2);
  // Insertion après un paragraphe, à partir du 2e bloc, jamais après le dernier.
  const candidats = blocs.flatMap((b, i) => (b.type === "paragraph" && i >= 1 && i < blocs.length - 1 ? [i] : []));

  const automatiques: number[] = [];
  const manque = Math.max(0, minimum - marqueurs.length);
  for (let k = 1; k <= manque; k++) {
    const vise = Math.round((k * candidats.length) / (manque + 1)) - 1;
    for (const d of [0, 1, -1, 2, -2, 3, -3]) {
      const c = candidats[vise + d];
      if (c !== undefined && libre(c)) {
        automatiques.push(c);
        occupes.push(c);
        break;
      }
    }
  }

  // Transitions dans l'ordre du texte (un marqueur occupe son bloc, une automatique suit le sien).
  const transitions = [...marqueurs.map((i) => ({ i, marqueur: true })), ...automatiques.map((i) => ({ i, marqueur: false }))].sort((a, b) => a.i - b.i);

  const mobiles: number[] = [];
  const bornes = [...transitions.map((t) => t.i), blocs.length - 1];
  for (let k = 0; k < transitions.length; k++) {
    const [debut, fin] = [bornes[k], bornes[k + 1]];
    if (fin - debut < 4) continue;
    const milieu = Math.round((debut + fin) / 2);
    const c = candidats.filter((i) => i > debut + 1 && i < fin - 1).sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))[0];
    if (c !== undefined && libre(c)) {
      mobiles.push(c);
      occupes.push(c);
    }
  }
  return { transitions, mobiles };
}

export function TexteRiche({
  doc,
  encart,
  encartMobile,
  minimum = TRANSITIONS_MINIMUM,
}: {
  doc: TiptapDoc;
  /** Transitions publicitaires (sans elle : blocs « Publicité » ignorés, aucune transition ajoutée). */
  encart?: (e: EncartTexte) => React.ReactNode;
  /** Pavés de la colonne publicitaire répartis dans le texte, sur téléphone et tablette (rang 0, 1, 2…). */
  encartMobile?: (rang: number) => React.ReactNode;
  minimum?: number;
}) {
  const racine = doc as unknown as TiptapNode;
  const blocs = racine.content ?? [];
  if (!encart || !blocs.length) {
    return (
      <div className="corps-article">
        <Noeud n={racine} />
      </div>
    );
  }

  const { transitions, mobiles } = planEncarts(blocs, minimum);
  const imposee = (i: number) => {
    const id = blocs[i]?.attrs?.publicite;
    return typeof id === "string" && id ? id : null;
  };
  const epinglees = transitions.flatMap((t) => (t.marqueur && imposee(t.i) ? [imposee(t.i)!] : []));
  const parBloc = new Map<number, EncartTexte>();
  const nombreAuto = transitions.length - epinglees.length;
  let automatiques = 0;
  transitions.forEach((t, rang) => {
    const publicite = t.marqueur ? imposee(t.i) : null;
    // Une campagne imposée qui n'est plus en cours est remplacée par la suivante dans l'ordre de diffusion.
    const decalage = publicite ? nombreAuto + epinglees.indexOf(publicite) : automatiques++;
    parBloc.set(t.i, { rang, decalage, publicite, epinglees });
  });

  return (
    <div className="corps-article">
      {blocs.map((b, i) => {
        const e = parBloc.get(i);
        return (
          <Fragment key={i}>
            {b.type === "encartPub" ? (e ? encart(e) : null) : <Noeud n={b} />}
            {e && b.type !== "encartPub" && encart(e)}
            {encartMobile && mobiles.includes(i) && encartMobile(mobiles.indexOf(i))}
          </Fragment>
        );
      })}
    </div>
  );
}
