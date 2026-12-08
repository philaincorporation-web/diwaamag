// Rendu serveur sécurisé du contenu Tiptap (JSON) en éléments React — aucun HTML brut n'est injecté.
import Image from "next/image";
import { Fragment, cloneElement, isValidElement } from "react";
import type { TiptapDoc, TiptapMark, TiptapNode } from "@/lib/content";
import { sansMasques, slugify, texteBrut } from "@/lib/content";
import { imageOptimisable } from "@/lib/images";
import { GalerieBento } from "@/components/site/galerie-bento";
import { attributsAppareils, cssAppareils, utiliseAppareils } from "@/lib/appareils";
import { dico, lien, type Langue } from "@/lib/i18n";
import { attributVariante, attributsSection, attributsTexte, casesCollage, largeurMaxGalerie, lireCoteCollage, lireDisposition, lirePhotosCollage, positionCadrage, lireEmpilement, lireAlignement, lireFormat, lireHauteurEspaceur, lirePoint, lireRepartition, lireStyleEncadre, lireTaille } from "@/lib/blocs";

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

/** Attribut technique posé par numeroterBlocs (contrôle multi-écrans) : repère du bloc dans l'éditeur. */
const REPERE = "__bloc";

/**
 * Repère chaque bloc de premier niveau (« 3 ») et chaque bloc d'une section (« 3.2 »), avant le retrait des
 * blocs masqués : le repère est la position du bloc dans l'éditeur (DIWAA RESPONSIVE GUARD).
 */
function numeroterBlocs(doc: TiptapNode): TiptapNode {
  const marquer = (n: TiptapNode, repere: string): TiptapNode => ({ ...n, attrs: { ...n.attrs, [REPERE]: repere } });
  return {
    ...doc,
    content: doc.content?.map((b, i) =>
      b.type === "section" ? { ...marquer(b, String(i)), content: b.content?.map((c, k) => marquer(c, `${i}.${k}`)) } : marquer(b, String(i)),
    ),
  };
}

/** Rendu d'un bloc, avec ses réglages par appareil (caché sur téléphone, taille propre à la tablette…). */
function Noeud({ n, lang }: { n: TiptapNode; lang: Langue }): React.ReactNode {
  const rendu = rendre(n, lang);
  const repere = typeof n.attrs?.[REPERE] === "string" ? { "data-bloc": n.attrs[REPERE] as string } : {};
  const appareils = { ...attributsAppareils(n.attrs), ...repere };
  if (!Object.keys(appareils).length || rendu === null) return rendu;
  if (isValidElement(rendu) && typeof rendu.type === "string") return cloneElement(rendu, appareils);
  return <div {...appareils}>{rendu}</div>;
}

function rendre(n: TiptapNode, lang: Langue): React.ReactNode {
  const enfants = n.content?.map((c, i) => <Noeud key={i} n={c} lang={lang} />);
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
      return <blockquote {...attributVariante("blockquote", n.attrs?.variante)}>{enfants}</blockquote>;
    case "bulletList":
      return <ul {...attributVariante("bulletList", n.attrs?.variante)}>{enfants}</ul>;
    case "orderedList":
      return (
        <ol start={Number(n.attrs?.start ?? 1)} {...attributVariante("orderedList", n.attrs?.variante)}>
          {enfants}
        </ol>
      );
    case "lireAussi": {
      const slug = typeof n.attrs?.slug === "string" && /^[a-z0-9-]+$/.test(n.attrs.slug) ? n.attrs.slug : null;
      const titre = typeof n.attrs?.titre === "string" ? n.attrs.titre : null;
      if (!slug || !titre) return null;
      const image = lienSur(n.attrs?.image);
      const rubrique = typeof n.attrs?.rubrique === "string" ? n.attrs.rubrique : null;
      return (
        <aside className="bloc-lire-aussi">
          {image && <Image src={image} unoptimized={!imageOptimisable(image)} alt="" width={240} height={160} sizes="160px" className="bloc-lire-aussi-image" />}
          <span className="bloc-lire-aussi-texte">
            <span className="bloc-lire-aussi-libelle">{dico(lang).lireAussi}{rubrique ? ` · ${rubrique}` : ""}</span>
            <a href={lien(lang, `/article/${slug}`)} className="bloc-lire-aussi-titre">
              {titre}
            </a>
          </span>
        </aside>
      );
    }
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
      // Vraies dimensions (médiathèque) : la place de l'image est réservée avant son chargement. À défaut, 3:2.
      const dim = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 100_000 ? v : null);
      const [l, h] = [dim(n.attrs?.largeur), dim(n.attrs?.hauteur)];
      return (
        <figure className="bloc-image" data-taille={taille} data-alignement={alignement}>
          <Image
            src={src}
            unoptimized={!imageOptimisable(src)}
            alt={alt}
            width={l && h ? l : 1200}
            height={l && h ? h : 800}
            sizes={`(min-width: 768px) ${largeur}px, 100vw`}
            data-format={lireFormat(n.attrs?.format)}
            data-point={lirePoint(n.attrs?.point)}
            style={positionCadrage(n.attrs?.cadrage) ? { objectPosition: positionCadrage(n.attrs?.cadrage) } : undefined}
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
    case "collage": {
      const photos = lirePhotosCollage(n.attrs?.images);
      if (!photos.length) return null;
      const cases = casesCollage(photos.length);
      const legende = n.attrs?.legende ? String(n.attrs.legende) : null;
      const cote = lireCoteCollage(n.attrs?.cote);
      if (lireDisposition(n.attrs?.disposition) === "bento") {
        return (
          <div className="bloc-collage" data-cote={cote} data-disposition="bento">
            <div className="bloc-collage-corps">
              {cote !== "aucun" && <div className="bloc-collage-texte">{enfants}</div>}
              <div className="bloc-collage-photos">
                <GalerieBento
                  photos={photos}
                  largeurMax={largeurMaxGalerie(n.attrs?.largeur)}
                  legende={legende}
                  libelleFermer={lang === "en" ? "Close" : "Fermer"}
                  libelleAgrandir={lang === "en" ? "Enlarge photo" : "Agrandir la photo"}
                />
              </div>
            </div>
          </div>
        );
      }
      return (
        <div className="bloc-collage" data-cote={cote}>
          <div className="bloc-collage-corps">
            {cote !== "aucun" && <div className="bloc-collage-texte">{enfants}</div>}
            <figure className="bloc-collage-photos">
              <div className="bloc-collage-grille">
                {photos.map((p, i) => (
                  <div key={i} className="bloc-collage-case" data-case={cases[i]}>
                    <Image
                      src={p.src}
                      unoptimized={!imageOptimisable(p.src)}
                      alt={p.alt}
                      fill
                      sizes={cases[i] === "petite" ? "(min-width: 768px) 200px, 50vw" : cases[i] === "pleine" ? "(min-width: 768px) 800px, 100vw" : "(min-width: 768px) 400px, 100vw"}
                      style={{ objectPosition: positionCadrage(p.cadrage) ?? "50% 50%" }}
                    />
                  </div>
                ))}
              </div>
              {legende && <figcaption>{legende}</figcaption>}
            </figure>
          </div>
        </div>
      );
    }
    case "colonnes":
      return (
        <div
          className="bloc-colonnes"
          data-repartition={lireRepartition(n.attrs?.repartition)}
          data-empilement={lireEmpilement(n.attrs?.empilement) === "inverse" ? "inverse" : undefined}
        >
          {enfants}
        </div>
      );
    case "colonne":
      return <div className="bloc-colonne">{enfants}</div>;
    case "section":
      return (
        <section className="bloc-section" {...attributsSection(n.attrs)}>
          {enfants}
        </section>
      );
    case "espaceur":
      return <div className="bloc-espaceur" data-hauteur={lireHauteurEspaceur(n.attrs?.hauteur)} aria-hidden />;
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

export { planEncarts, TRANSITIONS_MINIMUM } from "@/lib/plan-encarts";
import { blocsAPlat, planEncarts, TRANSITIONS_MINIMUM } from "@/lib/plan-encarts";

export function TexteRiche({
  doc,
  encart,
  encartMobile,
  minimum = TRANSITIONS_MINIMUM,
  lang = "fr",
  reperes = false,
}: {
  doc: TiptapDoc;
  /** Repères des blocs (data-bloc), pour le contrôle multi-écrans : uniquement dans l'aperçu du back-office. */
  reperes?: boolean;
  /** Transitions publicitaires (sans elle : blocs « Publicité » ignorés, aucune transition ajoutée). */
  encart?: (e: EncartTexte) => React.ReactNode;
  /** Pavés de la colonne publicitaire répartis dans le texte, sur téléphone et tablette (rang 0, 1, 2…). */
  encartMobile?: (rang: number) => React.ReactNode;
  minimum?: number;
  /** Langue des liens internes (« Lire aussi »). */
  lang?: Langue;
}) {
  // Les blocs masqués dans l'éditeur ne sont jamais publiés.
  const racine = sansMasques(reperes ? numeroterBlocs(doc as unknown as TiptapNode) : (doc as unknown as TiptapNode));
  const blocs = racine.content ?? [];
  // Feuille des réglages par appareil, envoyée une seule fois par page et seulement si l'article en a.
  const styles = utiliseAppareils(racine) ? (
    <style href="diwa-reglages-appareils" precedence="medium">
      {cssAppareils("site")}
    </style>
  ) : null;
  if (!encart || !blocs.length) {
    return (
      <div className="corps-article">
        {styles}
        <Noeud n={racine} lang={lang} />
      </div>
    );
  }

  // Les encarts se placent aussi entre les blocs des sections : le plan porte sur les blocs à plat.
  const aPlat = blocsAPlat(blocs);
  const { transitions, mobiles } = planEncarts(aPlat, minimum);
  const imposee = (i: number) => {
    const id = aPlat[i]?.attrs?.publicite;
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

  // Bloc n° i (à plat) suivi de ses encarts éventuels.
  const bloc = (b: TiptapNode, i: number) => {
    const e = parBloc.get(i);
    return (
      <Fragment key={i}>
        {b.type === "encartPub" ? (e ? encart(e) : null) : <Noeud n={b} lang={lang} />}
        {e && b.type !== "encartPub" && encart(e)}
        {encartMobile && mobiles.includes(i) && encartMobile(mobiles.indexOf(i))}
      </Fragment>
    );
  };
  // Rang à plat du premier bloc de chaque bloc de premier niveau (une section compte pour ses enfants).
  const premiers = blocs.reduce<number[]>((acc, b, j) => [...acc, j === 0 ? 0 : acc[j - 1] + (blocs[j - 1].type === "section" ? (blocs[j - 1].content?.length ?? 0) : 1)], []);

  return (
    <div className="corps-article">
      {styles}
      {blocs.map((b, j) =>
        b.type === "section" ? (
          <section key={`section-${j}`} className="bloc-section" {...attributsSection(b.attrs)} {...attributsAppareils(b.attrs)} {...(typeof b.attrs?.[REPERE] === "string" && { "data-bloc": b.attrs[REPERE] as string })}>
            {(b.content ?? []).map((c, k) => bloc(c, premiers[j] + k))}
          </section>
        ) : (
          bloc(b, premiers[j])
        ),
      )}
    </div>
  );
}
