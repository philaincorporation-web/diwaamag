"use client";

// Panneau « Propriétés » de la mise en page plein écran : réglages du bloc sélectionné, rangés en onglets
// (Contenu, Style, Avancé). Un fil d'Ariane remonte aux blocs parents (colonnes, encadré, section) pour les régler.

import { useEffect, useState } from "react";
import { chercherArticlesPublies, type ArticleLie } from "@/lib/actions/articles-lies";
import { useEditorState, type Editor } from "@tiptap/react";
import { ChevronRight, Copy, CornerDownLeft, Eraser, EyeOff, Lock, Palette, SlidersHorizontal, Trash2, Ungroup } from "lucide-react";
import { familleDuBloc } from "@/lib/styles-globaux";
import type { Node as PmNode } from "@tiptap/pm/model";
import { NodeSelection, type EditorState } from "@tiptap/pm/state";
import { cn } from "@/lib/cn";
import { sourceAutorisee } from "@/lib/image-studio/adresses";
import { BoutonRetoucher } from "@/components/admin/image-studio/modale";
import { remplacerImageBloc } from "@/components/admin/image-studio/remplacer-bloc";
import { Champ, Choix, Reglage, Segments, classesBoutonPanneau, classesChampPanneau } from "@/components/admin/controles-panneau";
import { changerRepartition, retirerSection } from "@/components/admin/blocs-editeur";
import {
  APPAREILS,
  REGLAGES_APPAREIL,
  lireAppareils,
  lireCacher,
  type Appareil,
  type AppareilAdapte,
  type ReglageAppareil,
  type ValeursAppareils,
} from "@/lib/appareils";
import { basculer, dupliquerBloc, estVerrouille, paragrapheApresA, supprimerBlocA } from "@/components/admin/actions-blocs";
import {
  ALIGNEMENTS_IMAGE,
  ESPACEMENTS_SECTION,
  EMPILEMENTS_COLONNES,
  VARIANTES_CITATION,
  VARIANTES_LISTE,
  lireVarianteCitation,
  lireVarianteListe,
  lireEmpilement,
  FONDS_SECTION,
  FORMATS_IMAGE,
  HAUTEURS_ESPACEUR,
  LARGEURS_SECTION,
  POINTS_IMAGE,
  REGLAGES_TEXTE,
  REPARTITIONS_COLONNES,
  STYLES_ENCADRE,
  TAILLES_IMAGE,
  ancreSection,
  lireAlignement,
  lireEspacementSection,
  lireFondSection,
  lireFormat,
  lireHauteurEspaceur,
  lireLargeurSection,
  lirePoint,
  lireReglageTexte,
  lireRepartition,
  lireStyleEncadre,
  lireTaille,
  type RepartitionColonnes,
} from "@/lib/blocs";

type TypeNiveau = "section" | "colonnes" | "encadre" | "texte" | "image" | "espaceur" | "lireAussi" | "autre";
type Niveau = { cle: string; type: TypeNiveau; pos: number; nom: string; noeud: string; attrs: Record<string, unknown> };

const NOMS: Record<string, string> = {
  blockquote: "Citation",
  bulletList: "Liste à puces",
  orderedList: "Liste numérotée",
  horizontalRule: "Séparateur",
  youtube: "Vidéo",
  encartPub: "Publicité",
};

function niveau(noeud: PmNode, pos: number): Niveau | null {
  const n = noeud.type.name;
  const base = { pos, noeud: n, attrs: noeud.attrs as Record<string, unknown>, cle: `${n}@${pos}` };
  if (n === "section") return { ...base, type: "section", nom: noeud.attrs.nom ? `Section · ${noeud.attrs.nom}` : "Section" };
  if (n === "colonnes") return { ...base, type: "colonnes", nom: "Colonnes" };
  if (n === "encadre") return { ...base, type: "encadre", nom: "Encadré" };
  if (n === "image") return { ...base, type: "image", nom: "Image" };
  if (n === "espaceur") return { ...base, type: "espaceur", nom: "Espaceur" };
  if (n === "lireAussi") return { ...base, type: "lireAussi", nom: "Lire aussi" };
  if (n === "blockquote" && noeud.attrs.variante === "exergue") return { ...base, type: "autre", nom: "Exergue" };
  if ((n === "bulletList" || n === "orderedList") && noeud.attrs.variante === "chronologie") return { ...base, type: "autre", nom: "Chronologie" };
  if ((n === "bulletList" || n === "orderedList") && noeud.attrs.variante === "sources") return { ...base, type: "autre", nom: "Sources" };
  if (n === "paragraph") return { ...base, type: "texte", nom: "Paragraphe" };
  if (n === "heading") return { ...base, type: "texte", nom: noeud.attrs.level === 3 ? "Sous-intertitre" : "Intertitre" };
  if (NOMS[n]) return { ...base, type: "autre", nom: NOMS[n] };
  return null;
}

/** Blocs qui contiennent la sélection, du plus extérieur (section) au plus intérieur (paragraphe, image…). */
function niveaux(state: EditorState): Niveau[] {
  const sel = state.selection;
  const $f = sel.$from;
  const liste: Niveau[] = [];
  for (let d = 1; d <= $f.depth; d++) {
    const n = niveau($f.node(d), $f.before(d));
    if (n) liste.push(n);
  }
  if (sel instanceof NodeSelection) {
    const n = niveau(sel.node, sel.from);
    if (n) liste.push(n);
  }
  return liste;
}

type Onglet = "contenu" | "style" | "responsive" | "avance";

export function PanneauProprietes({ editor, apercu, onApercu }: { editor: Editor; apercu: Appareil; onApercu: (a: Appareil) => void }) {
  const liste = useEditorState({ editor, selector: ({ editor: ed }) => niveaux(ed.state) });
  const [choisi, setChoisi] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("style");
  const actif = liste.find((n) => n.cle === choisi) ?? liste[liste.length - 1];

  return (
    <div>
      <p className="border-b border-ligne px-4 py-3 font-titre text-sm uppercase tracking-[0.14em]">Propriétés</p>
      {liste.length > 0 && (
        <nav aria-label="Bloc sélectionné et ses parents" className="flex flex-wrap items-center gap-0.5 border-b border-ligne bg-fond-2/60 px-3 py-2 text-xs">
          <span className="text-texte-doux">Article</span>
          {liste.map((n) => (
            <span key={n.cle} className="flex items-center gap-0.5">
              <ChevronRight className="size-3 text-texte-doux" aria-hidden />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setChoisi(n.cle)}
                aria-current={n === actif ? "true" : undefined}
                className={cn("max-w-40 truncate px-1 py-0.5 hover:bg-or-clair", n === actif ? "font-bold text-encre underline decoration-or decoration-2 underline-offset-4" : "text-texte-doux")}
              >
                {n.nom}
              </button>
            </span>
          ))}
        </nav>
      )}
      {!actif ? (
        <div className="p-4 text-sm text-texte-doux">
          <SlidersHorizontal className="mb-2 size-5 text-or-fonce" aria-hidden />
          Cliquez dans un paragraphe, sur une image ou dans une section : ses réglages s&apos;affichent ici. Le fil d&apos;Ariane permet ensuite de régler les colonnes ou la section qui le contiennent.
        </div>
      ) : (
        <>
          <div role="tablist" className="grid grid-cols-4 border-b border-ligne text-xs font-semibold">
            {(
              [
                ["contenu", "Contenu"],
                ["style", "Style"],
                ["responsive", "Responsive"],
                ["avance", "Avancé"],
              ] as const
            ).map(([id, libelle]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={onglet === id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setOnglet(id)}
                className={cn("py-2.5", onglet === id ? "border-b-2 border-or text-encre" : "text-texte-doux hover:text-encre")}
              >
                {libelle}
              </button>
            ))}
          </div>
          {(() => {
            // Bloc verrouillé (lui-même ou un parent) : ses réglages ne s'appliquent pas tant qu'il l'est.
            const bloqueur = liste.slice(0, liste.indexOf(actif) + 1).find((x) => x.attrs.verrouille);
            if (!bloqueur) return null;
            return (
              <p className="flex items-center gap-2 border-b border-ligne bg-fond-2 px-4 py-2 text-xs">
                <Lock className="size-3.5 shrink-0 text-or-fonce" aria-hidden />
                <span className="min-w-0 flex-1">
                  <strong>{bloqueur === actif ? "Bloc verrouillé" : `${bloqueur.nom} verrouillé`}</strong> : contenu protégé.
                </span>
                <button type="button" onClick={() => basculer(editor, bloqueur.pos, "verrouille")} className="shrink-0 font-semibold underline underline-offset-2 hover:text-or-fonce">
                  Déverrouiller
                </button>
              </p>
            );
          })()}
          <div className="space-y-4 p-4">
            {onglet === "contenu" && <OngletContenu editor={editor} n={actif} />}
            {onglet === "style" && apercu !== "ordinateur" && (
              <p className="border-l-4 border-or bg-fond-2 px-3 py-2 text-xs">
                Aperçu {apercu === "tablette" ? "tablette" : "téléphone"} : l&apos;onglet Style règle le bloc sur tous les appareils. Pour ne changer que{" "}
                {apercu === "tablette" ? "la tablette" : "le téléphone"}, passez par{" "}
                <button type="button" onClick={() => setOnglet("responsive")} className="font-semibold underline underline-offset-2 hover:text-or-fonce">
                  l&apos;onglet Responsive
                </button>
                .
              </p>
            )}
            {onglet === "style" && <StyleGlobal editor={editor} n={actif} />}
            {onglet === "style" && <OngletStyle editor={editor} n={actif} />}
            {onglet === "responsive" && <OngletResponsive editor={editor} n={actif} apercu={apercu} onApercu={onApercu} />}
            {onglet === "avance" && <OngletAvance editor={editor} n={actif} />}
          </div>
        </>
      )}
    </div>
  );
}

/** Modifie les attributs du bloc à `pos`, sans déplacer la sélection ni le focus (la saisie reste dans le champ). */
function majBloc(editor: Editor, pos: number, attrs: Record<string, unknown>) {
  const noeud = editor.state.doc.nodeAt(pos);
  if (!noeud) return;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, ...attrs }));
}

/** Réglage de texte : appliqué à tous les paragraphes / intertitres de la sélection, comme le bandeau classique. */
function majTexte(editor: Editor, n: Niveau, attribut: string, valeur: string | null) {
  editor.chain().updateAttributes(n.noeud, { [attribut]: valeur }).run();
}

function Rien({ texte }: { texte: string }) {
  return <p className="text-sm text-texte-doux">{texte}</p>;
}

const TYPES_TEXTE = [
  { valeur: "p", libelle: "Paragraphe" },
  { valeur: "h2", libelle: "Intertitre" },
  { valeur: "h3", libelle: "Sous-intertitre" },
];

function OngletContenu({ editor, n }: { editor: Editor; n: Niveau }) {
  const a = n.attrs;
  if (n.type === "lireAussi") return <ChoixArticleLie editor={editor} n={n} />;
  if (n.type === "texte") {
    const actuel = n.noeud === "heading" ? (a.level === 3 ? "h3" : "h2") : "p";
    return (
      <>
        <Champ label="Type de bloc">
          <Segments
            label="Type de bloc"
            valeur={actuel}
            options={TYPES_TEXTE}
            onChange={(v) => {
              const c = editor.chain();
              (v === "p" ? c.setParagraph() : c.setHeading({ level: v === "h3" ? 3 : 2 })).run();
            }}
          />
        </Champ>
        <Rien texte="Le texte se modifie directement dans l'article ; gras, italique et liens sont dans la barre d'outils." />
      </>
    );
  }
  if (n.type === "image") {
    const src = String(a.src ?? "");
    return (
      <>
        {sourceAutorisee(src) && (
          <BoutonRetoucher
            url={src}
            alt={String(a.alt ?? "")}
            libelle="Utiliser dans ce bloc"
            className={cn(classesBoutonPanneau, "w-full justify-center border-or bg-or-clair/40 text-encre hover:bg-or")}
            onUtiliser={(i) => {
              if (!remplacerImageBloc(editor, n.pos, src, i)) alert("Ce bloc image n'existe plus dans l'article : la nouvelle version reste disponible dans la médiathèque.");
            }}
          />
        )}
        <Reglage label="Légende (sous l'image)">
          <input className={classesChampPanneau} value={String(a.title ?? "")} maxLength={300} placeholder="Ex. : Remise des prix à Libreville" onChange={(e) => majBloc(editor, n.pos, { title: e.target.value || null })} />
        </Reglage>
        <Reglage label="Crédit photo">
          <input className={classesChampPanneau} value={String(a.credit ?? "")} maxLength={120} placeholder="Ex. : Studio Akanda" onChange={(e) => majBloc(editor, n.pos, { credit: e.target.value || null })} />
        </Reglage>
        <Reglage label="Texte alternatif (lecteurs d'écran)">
          <input className={classesChampPanneau} value={String(a.alt ?? "")} maxLength={300} placeholder="Ce que montre l'image" onChange={(e) => majBloc(editor, n.pos, { alt: e.target.value })} />
        </Reglage>
      </>
    );
  }
  if (n.type === "section") {
    return (
      <Reglage label="Nom (plan de l'article)">
        <input
          className={classesChampPanneau}
          value={String(a.nom ?? "")}
          maxLength={60}
          placeholder="Ex. : Témoignages"
          onChange={(e) => majBloc(editor, n.pos, { nom: e.target.value || null })}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      </Reglage>
    );
  }
  return <Rien texte="Le contenu de ce bloc se modifie directement dans l'article." />;
}

/** « Lire aussi » : recherche d'un article publié, dont le titre, l'image et la rubrique sont copiés dans le bloc. */
function ChoixArticleLie({ editor, n }: { editor: Editor; n: Niveau }) {
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<ArticleLie[] | null>(null);
  const [enCours, setEnCours] = useState(false);
  useEffect(() => {
    let actif = true;
    const t = setTimeout(async () => {
      setEnCours(true);
      try {
        const r = await chercherArticlesPublies(recherche);
        if (actif) setResultats(r);
      } catch {
        if (actif) setResultats([]);
      } finally {
        if (actif) setEnCours(false);
      }
    }, 300);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [recherche]);
  return (
    <>
      {n.attrs.titre ? (
        <p className="border-l-4 border-or bg-fond-2 px-3 py-2 text-sm">
          <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-texte-doux">Article lié</span>
          {String(n.attrs.titre)}
        </p>
      ) : (
        <Rien texte="Choisissez l'article à recommander : sa carte s'affiche dans le texte." />
      )}
      <Reglage label="Chercher un article publié">
        <input className={classesChampPanneau} value={recherche} placeholder="Mots du titre" onChange={(e) => setRecherche(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      </Reglage>
      <ul className="space-y-1" aria-busy={enCours}>
        {resultats?.map((r) => (
          <li key={r.slug}>
            <button
              type="button"
              onClick={() => majBloc(editor, n.pos, { slug: r.slug, titre: r.titre, image: r.image, rubrique: r.rubrique })}
              aria-pressed={n.attrs.slug === r.slug}
              className={cn("flex w-full items-center gap-2 border p-1.5 text-left text-xs hover:border-or", n.attrs.slug === r.slug ? "border-or bg-or-clair" : "border-ligne bg-fond")}
            >
              {r.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.image} alt="" className="h-9 w-14 shrink-0 object-cover" />
              ) : (
                <span className="h-9 w-14 shrink-0 bg-fond-2" />
              )}
              <span className="min-w-0">
                <span className="block text-[0.625rem] uppercase tracking-[0.08em] text-texte-doux">{r.rubrique}</span>
                <span className="line-clamp-2 font-semibold">{r.titre}</span>
              </span>
            </button>
          </li>
        ))}
        {resultats?.length === 0 && <li className="text-xs text-texte-doux">Aucun article publié ne correspond.</li>}
      </ul>
    </>
  );
}

/**
 * Style global suivi par le bloc (page « Styles du texte ») : un réglage posé ici le détache pour ce bloc seulement ;
 * « Revenir au style global » efface ces réglages (le style chapô / question du paragraphe est conservé).
 */
function StyleGlobal({ editor, n }: { editor: Editor; n: Niveau }) {
  const famille = familleDuBloc(n.noeud, n.attrs);
  if (!famille) return null;
  const locaux = n.type === "texte" ? REGLAGES_TEXTE.filter((r) => r.attribut !== "styleTexte" && lireReglageTexte(r.options, n.attrs[r.attribut])) : [];
  const rattacher = () => editor.chain().updateAttributes(n.noeud, Object.fromEntries(locaux.map((r) => [r.attribut, null]))).run();
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-l-4 border-or bg-fond-2 px-3 py-2 text-xs">
      <Palette className="size-3.5 shrink-0 text-or-fonce" aria-hidden />
      <span className="min-w-0 flex-1">
        Style global : <strong>{famille.libelle}</strong>
        {locaux.length > 0 ? ` · détaché (${locaux.length} réglage${locaux.length > 1 ? "s" : ""} propre${locaux.length > 1 ? "s" : ""} à ce bloc)` : " · suivi"}
      </span>
      {locaux.length > 0 && (
        <button type="button" disabled={estVerrouille(editor, n.pos)} onMouseDown={(e) => e.preventDefault()} onClick={rattacher} className="font-semibold underline underline-offset-2 hover:text-or-fonce disabled:opacity-40">
          Revenir au style global
        </button>
      )}
      <a href="/admin/styles" target="_blank" rel="noopener" title="Réservé au super administrateur" className="text-texte-doux underline underline-offset-2 hover:text-or-fonce">
        Modifier pour tout le site
      </a>
    </div>
  );
}

function OngletStyle({ editor, n }: { editor: Editor; n: Niveau }) {
  const a = n.attrs;
  if (n.type === "texte") {
    const groupes = [
      ["typo", "Typographie"],
      ["paragraphe", "Paragraphe"],
      ["espaces", "Espacements"],
    ] as const;
    return (
      <>
        {groupes.map(([g, titre]) => (
          <fieldset key={g} className="space-y-3 border-t border-ligne pt-3 first:border-t-0 first:pt-0">
            <legend className="font-titre text-xs uppercase tracking-[0.14em] text-or-fonce">{titre}</legend>
            <div className={cn("grid gap-3", g === "espaces" && "grid-cols-1")}>
              {REGLAGES_TEXTE.filter((r) => r.groupe === g).map((r) => (
                <Champ key={r.attribut} label={r.libelle}>
                  <Segments
                    label={r.libelle}
                    valeur={lireReglageTexte(r.options, a[r.attribut]) ?? r.options[0].valeur}
                    options={r.options}
                    onChange={(v) => majTexte(editor, n, r.attribut, v === r.options[0].valeur ? null : v)}
                  />
                </Champ>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="text-xs text-texte-doux">Sur téléphone, un paragraphe justifié reste lisible grâce à la césure automatique.</p>
      </>
    );
  }
  if (n.type === "image") {
    return (
      <>
        <Reglage label="Taille">
          <Choix valeur={lireTaille(a.taille)} options={TAILLES_IMAGE} onChange={(v) => majBloc(editor, n.pos, { taille: v })} />
        </Reglage>
        <Reglage label="Placement">
          <Choix
            valeur={lireAlignement(a.alignement)}
            options={ALIGNEMENTS_IMAGE}
            onChange={(v) => majBloc(editor, n.pos, { alignement: v, ...(v !== "centre" && lireTaille(a.taille) === "pleine" ? { taille: "petite" } : {}) })}
          />
        </Reglage>
        <Reglage label="Cadrage">
          <Choix valeur={lireFormat(a.format)} options={FORMATS_IMAGE} onChange={(v) => majBloc(editor, n.pos, { format: v })} />
        </Reglage>
        <Reglage label="Partie gardée au recadrage">
          <Choix valeur={lirePoint(a.point)} options={POINTS_IMAGE} onChange={(v) => majBloc(editor, n.pos, { point: v })} />
        </Reglage>
      </>
    );
  }
  if (n.type === "section") {
    return (
      <>
        <Champ label="Fond">
          <Segments label="Fond" valeur={lireFondSection(a.fond)} options={FONDS_SECTION} onChange={(v) => majBloc(editor, n.pos, { fond: v })} />
        </Champ>
        <Reglage label="Largeur du contenu">
          <Choix valeur={lireLargeurSection(a.largeur)} options={LARGEURS_SECTION} onChange={(v) => majBloc(editor, n.pos, { largeur: v })} />
        </Reglage>
        <Champ label="Espacement">
          <Segments label="Espacement" valeur={lireEspacementSection(a.espacement)} options={ESPACEMENTS_SECTION} onChange={(v) => majBloc(editor, n.pos, { espacement: v })} />
        </Champ>
      </>
    );
  }
  if (n.type === "colonnes") {
    return (
      <Reglage label="Répartition (empilées sur téléphone)">
        <Choix
          valeur={lireRepartition(a.repartition)}
          options={REPARTITIONS_COLONNES}
          onChange={(v) => {
            const noeud = editor.state.doc.nodeAt(n.pos);
            if (noeud) changerRepartition(editor, v as RepartitionColonnes, { pos: n.pos, node: noeud });
          }}
        />
      </Reglage>
    );
  }
  if (n.type === "encadre") {
    return (
      <Reglage label="Style de l'encadré">
        <Choix valeur={lireStyleEncadre(a.style)} options={STYLES_ENCADRE} onChange={(v) => majBloc(editor, n.pos, { style: v })} />
      </Reglage>
    );
  }
  if (n.type === "espaceur") {
    return (
      <Champ label="Hauteur">
        <Segments label="Hauteur" valeur={lireHauteurEspaceur(a.hauteur)} options={HAUTEURS_ESPACEUR} onChange={(v) => majBloc(editor, n.pos, { hauteur: v })} />
      </Champ>
    );
  }
  if (n.noeud === "blockquote") {
    return (
      <Champ label="Présentation">
        <Segments label="Présentation de la citation" valeur={lireVarianteCitation(a.variante)} options={VARIANTES_CITATION} onChange={(v) => majBloc(editor, n.pos, { variante: v === "normale" ? null : v })} />
        <span className="mt-1 block text-xs text-texte-doux">Pour l&apos;auteur, donnez au dernier paragraphe le style « Signature ».</span>
      </Champ>
    );
  }
  if (n.noeud === "bulletList" || n.noeud === "orderedList") {
    return (
      <Reglage label="Présentation de la liste">
        <Choix valeur={lireVarianteListe(a.variante)} options={VARIANTES_LISTE} onChange={(v) => majBloc(editor, n.pos, { variante: v === "normale" ? null : v })} />
        {lireVarianteListe(a.variante) === "chronologie" && (
          <span className="mt-1 block text-xs font-normal text-texte-doux">Mettez la date en gras au début de chaque élément : elle s&apos;affiche au-dessus du fait.</span>
        )}
      </Reglage>
    );
  }
  return <Rien texte="Ce bloc n'a pas de réglage de style." />;
}

const LIBELLES_APPAREIL: Record<Appareil, string> = { ordinateur: "l'ordinateur", tablette: "la tablette", telephone: "le téléphone" };

/** Valeur de l'onglet Style (ordinateur) d'un réglage par appareil, pour afficher ce dont hérite la tablette. */
function valeurDeBase(n: Niveau, r: ReglageAppareil): string {
  const v = n.attrs[r.cle];
  if (r.cle === "alignTexte") return typeof v === "string" && v !== "defaut" ? v : "defaut";
  return typeof v === "string" && r.options.some((o) => o.valeur === v) ? v : r.options[0].valeur;
}

function libelleValeur(r: ReglageAppareil, v: string) {
  if (v === "defaut") return "par défaut";
  return (r.options.find((o) => o.valeur === v)?.libelle ?? v).toLowerCase();
}

function OngletResponsive({ editor, n, apercu, onApercu }: { editor: Editor; n: Niveau; apercu: Appareil; onApercu: (a: Appareil) => void }) {
  const cacher = lireCacher(n.attrs.cacher);
  const valeurs = lireAppareils(n.attrs.appareils);
  const reglages = REGLAGES_APPAREIL.filter((r) => r.types.includes(n.noeud));
  const basculerCacher = (a: Appareil) => {
    const liste = cacher.includes(a) ? cacher.filter((x) => x !== a) : [...cacher, a];
    majBloc(editor, n.pos, { cacher: lireCacher(liste.join(" ")).join(" ") || null });
  };
  const changer = (a: AppareilAdapte, cle: string, v: string) => {
    const suite: ValeursAppareils = { ...valeurs, [a]: { ...valeurs[a] } };
    if (v) suite[a]![cle] = v;
    else delete suite[a]![cle];
    if (!Object.keys(suite[a]!).length) delete suite[a];
    majBloc(editor, n.pos, { appareils: Object.keys(suite).length ? suite : null });
  };
  const adaptes = Object.keys(valeurs).length > 0;

  return (
    <>
      <Champ label="Appareil (aperçu de l'article)">
        <Segments label="Appareil" valeur={apercu} options={APPAREILS} onChange={(v) => onApercu(v as Appareil)} />
      </Champ>
      <Champ label="Afficher le bloc sur">
        <div className="flex flex-col gap-1.5 text-sm">
          {APPAREILS.map((a) => (
            <label key={a.valeur} className="flex items-center gap-2">
              <input type="checkbox" checked={!cacher.includes(a.valeur)} onChange={() => basculerCacher(a.valeur)} className="accent-or" />
              {a.libelle}
            </label>
          ))}
          {cacher.length === APPAREILS.length && (
            <span className="text-xs text-danger">Caché partout : pour retirer le bloc du site, préférez « Masquer sur le site » (onglet Avancé).</span>
          )}
        </div>
      </Champ>
      {n.type === "colonnes" && (
        <Champ label="Colonnes empilées (téléphone)">
          <Segments label="Ordre des colonnes empilées" valeur={lireEmpilement(n.attrs.empilement)} options={EMPILEMENTS_COLONNES} onChange={(v) => majBloc(editor, n.pos, { empilement: v === "normal" ? null : v })} />
          <span className="mt-1 block text-xs text-texte-doux">Sur petit écran, les colonnes passent l&apos;une sous l&apos;autre. « Ordre inversé » met la dernière en premier (ex. : l&apos;image avant le texte).</span>
        </Champ>
      )}
      {reglages.length > 0 &&
        (apercu === "ordinateur" ? (
          <p className="text-xs text-texte-doux">
            Sur ordinateur, le bloc suit l&apos;onglet Style. Choisissez Tablette ou Téléphone ci-dessus pour adapter {reglages.map((r) => r.libelle.toLowerCase()).join(" et ")} à cet appareil.
          </p>
        ) : (
          reglages.map((r) => {
            const a = apercu as AppareilAdapte;
            const herite = a === "telephone" ? (valeurs.tablette?.[r.cle] ?? valeurDeBase(n, r)) : valeurDeBase(n, r);
            return (
              <Reglage key={r.cle} label={`${r.libelle} sur ${a === "tablette" ? "tablette" : "téléphone"}`}>
                <Choix
                  valeur={valeurs[a]?.[r.cle] ?? ""}
                  options={[{ valeur: "", libelle: `Comme ${a === "telephone" ? LIBELLES_APPAREIL.tablette : LIBELLES_APPAREIL.ordinateur} (${libelleValeur(r, herite)})` }, ...r.options]}
                  onChange={(v) => changer(a, r.cle, v)}
                />
              </Reglage>
            );
          })
        ))}
      {reglages.length === 0 && n.type !== "colonnes" && <Rien texte="Ce bloc n'a pas d'autre réglage par appareil que son affichage." />}
      {adaptes && (
        <button type="button" onClick={() => majBloc(editor, n.pos, { appareils: null })} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
          <Eraser className="size-4" aria-hidden /> Effacer les réglages tablette et téléphone
        </button>
      )}
    </>
  );
}

function OngletAvance({ editor, n }: { editor: Editor; n: Niveau }) {
  const noeud = () => editor.state.doc.nodeAt(n.pos);
  const verrou = estVerrouille(editor, n.pos);
  const verrouPropre = Boolean(n.attrs.verrouille);
  const reinitialiser = () => editor.chain().updateAttributes(n.noeud, Object.fromEntries(REGLAGES_TEXTE.map((r) => [r.attribut, null]))).run();
  const ancre = n.type === "section" ? ancreSection(n.attrs.ancre) : null;

  return (
    <>
      {n.type === "section" && (
        <Reglage label="Ancre (lien vers la section)">
          <input
            className={classesChampPanneau}
            value={String(n.attrs.ancre ?? "")}
            maxLength={60}
            placeholder="Ex. : temoignages"
            onChange={(e) => majBloc(editor, n.pos, { ancre: e.target.value || null })}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
          <span className="mt-1 block text-xs font-normal text-texte-doux">{ancre ? `Lien : #${ancre}` : "Facultatif : pour un sommaire ou un lien direct."}</span>
        </Reglage>
      )}
      <Reglage label="Visibilité et protection">
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 font-normal">
            <input type="checkbox" checked={Boolean(n.attrs.masque)} disabled={verrou && !verrouPropre} onChange={() => basculer(editor, n.pos, "masque")} className="accent-or" />
            <EyeOff className="size-4 text-texte-doux" aria-hidden /> Masquer sur le site
          </label>
          <label className="flex items-center gap-2 font-normal">
            <input type="checkbox" checked={verrouPropre} disabled={verrou && !verrouPropre} onChange={() => basculer(editor, n.pos, "verrouille")} className="accent-or" />
            <Lock className="size-4 text-texte-doux" aria-hidden /> Verrouiller (contenu protégé)
          </label>
          <span className="text-xs font-normal text-texte-doux">
            {verrou && !verrouPropre
              ? "Un bloc parent est verrouillé : déverrouillez-le pour modifier celui-ci."
              : "Un bloc masqué reste dans l'éditeur mais n'est pas publié. Un bloc verrouillé ne peut plus être modifié, déplacé ni supprimé."}
          </span>
        </div>
      </Reglage>
      <div className="flex flex-col gap-2">
        {n.type === "texte" && (
          <button type="button" disabled={verrou} onClick={reinitialiser} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
            <Eraser className="size-4" aria-hidden /> Réinitialiser le style
          </button>
        )}
        <button type="button" onClick={() => paragrapheApresA(editor, n.pos)} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
          <CornerDownLeft className="size-4" aria-hidden /> Paragraphe après le bloc
        </button>
        <button type="button" onClick={() => dupliquerBloc(editor, n.pos)} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
          <Copy className="size-4" aria-hidden /> Dupliquer
        </button>
        {n.type === "section" && (
          <button
            type="button"
            disabled={verrou}
            onClick={() => {
              const b = noeud();
              if (b) retirerSection(editor, { pos: n.pos, node: b });
            }}
            className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")} title="Le contenu reste à sa place">
            <Ungroup className="size-4" aria-hidden /> Retirer la section (garder le contenu)
          </button>
        )}
        <button type="button" disabled={verrou} onClick={() => supprimerBlocA(editor, n.pos)} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
          <Trash2 className="size-4" aria-hidden /> Supprimer {n.type === "section" ? "la section et son contenu" : "le bloc"}
        </button>
      </div>
    </>
  );
}
