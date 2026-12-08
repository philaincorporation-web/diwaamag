"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorState, type Editor, type JSONContent } from "@tiptap/react";
import type { EditorView } from "@tiptap/pm/view";
import type { Node as PmNode } from "@tiptap/pm/model";
import { NodeSelection, type Transaction } from "@tiptap/pm/state";
import { VignetteCampagne, type CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { positionsTransitionsAuto } from "@/components/admin/transitions-auto";
import {
  Clapperboard,
  Columns2,
  Columns3,
  Columns4,
  MoveVertical,
  SquareDashed,
  Heading2,
  Heading3,
  Image as IconeImage,
  List,
  ListOrdered,
  Megaphone,
  Minus,
  NotebookText,
  Pilcrow,
  Plus,
  Quote,
  Search,
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  Trash2,
  TextQuote,
  Percent,
  MessagesSquare,
  IdCard,
  History,
  BookMarked,
  Link2,
  Star,
  LayoutTemplate,
  LayoutGrid,
  LayoutDashboard,
  MoreHorizontal,
  BookmarkPlus,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { ModeleBlocLeger } from "@/lib/actions/modeles-blocs";
import { ApercuElement } from "@/components/admin/bibliotheque-modeles";
import { SECTIONS_PREDEFINIES } from "@/components/admin/sections-predefinies";
import { REPARTITIONS_COLONNES, STYLES_ENCADRE, nombreColonnes } from "@/lib/blocs";

/** Type MIME du glisser-déposer depuis le panneau (l'identifiant de l'élément). */
export const TYPE_GLISSER = "application/x-diwa-element";

export type ElementBloc = {
  id: string;
  libelle: string;
  groupe: string;
  Icone: LucideIcon;
  /** Courte explication (survol, aperçu). */
  description?: string;
  /** Élément issu de la bibliothèque partagée (preset, section ou modèle d'article enregistré). */
  modele?: ModeleBlocLeger;
  /** Contenu inséré ; absent pour l'image (bibliothèque) et la vidéo (lien demandé). */
  contenu?: () => JSONContent | JSONContent[];
  /** Bloc qui ne se place pas dans des colonnes ni un encadré (mais peut aller dans une section). */
  racine?: boolean;
  /** Section : se place toujours au premier niveau de l'article. */
  section?: boolean;
  /** Encadré : sort d'un encadré (pas d'encadré dans un encadré) mais peut aller dans une colonne. */
  horsEncadre?: boolean;
};

const paragraphe = (): JSONContent => ({ type: "paragraph" });
const texte = (t: string): JSONContent => ({ type: "paragraph", content: [{ type: "text", text: t }] });
const liste = (type: string): JSONContent => ({ type, content: [{ type: "listItem", content: [paragraphe()] }] });

function catalogue(pubs: boolean): ElementBloc[] {
  const elements: ElementBloc[] = [
    { id: "section", libelle: "Section", groupe: "Structure", Icone: SquareDashed, section: true, contenu: () => ({ type: "section", content: [paragraphe()] }) },
    {
      id: "section-fond",
      libelle: "Section sur fond crème",
      groupe: "Structure",
      Icone: SquareDashed,
      section: true,
      contenu: () => ({ type: "section", attrs: { fond: "creme" }, content: [paragraphe()] }),
    },
    ...REPARTITIONS_COLONNES.map(
      (r): ElementBloc => ({
        id: `colonnes-${r.valeur}`,
        libelle: r.libelle,
        groupe: "Structure",
        Icone: [Columns2, Columns2, Columns3, Columns4][nombreColonnes(r.valeur) - 1],
        racine: true,
        contenu: () => ({
          type: "colonnes",
          attrs: { repartition: r.valeur },
          content: Array.from({ length: nombreColonnes(r.valeur) }, () => ({ type: "colonne", content: [paragraphe()] })),
        }),
      }),
    ),
    { id: "espaceur", libelle: "Espaceur", groupe: "Structure", Icone: MoveVertical, contenu: () => ({ type: "espaceur" }) },
    { id: "separateur", libelle: "Séparateur", groupe: "Structure", Icone: Minus, contenu: () => ({ type: "horizontalRule" }) },
    { id: "paragraphe", libelle: "Paragraphe", groupe: "Texte", Icone: Pilcrow, contenu: paragraphe },
    { id: "intertitre", libelle: "Intertitre", groupe: "Texte", Icone: Heading2, contenu: () => ({ type: "heading", attrs: { level: 2 } }) },
    { id: "sous-intertitre", libelle: "Sous-intertitre", groupe: "Texte", Icone: Heading3, contenu: () => ({ type: "heading", attrs: { level: 3 } }) },
    { id: "citation", libelle: "Citation", groupe: "Texte", Icone: Quote, contenu: () => ({ type: "blockquote", content: [paragraphe()] }) },
    { id: "puces", libelle: "Liste à puces", groupe: "Texte", Icone: List, contenu: () => liste("bulletList") },
    { id: "numeros", libelle: "Liste numérotée", groupe: "Texte", Icone: ListOrdered, contenu: () => liste("orderedList") },
    { id: "image", libelle: "Image", groupe: "Médias", Icone: IconeImage },
    { id: "video", libelle: "Vidéo YouTube", groupe: "Médias", Icone: Clapperboard, racine: true },
    {
      id: "collage",
      libelle: "Collage photo",
      groupe: "Médias",
      Icone: LayoutGrid,
      racine: true,
      description: "Mosaïque de photos avec un texte à côté : les photos s'emboîtent dans des cases grandes et petites, sur tous les écrans.",
      contenu: () => ({
        type: "collage",
        attrs: { images: [], cote: "gauche" },
        content: [
          { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Titre du collage" }] },
          paragraphe(),
        ],
      }),
    },
    {
      id: "galerie-bento",
      libelle: "Galerie bento",
      groupe: "Médias",
      Icone: LayoutDashboard,
      racine: true,
      description: "Photos en mosaïque bento (grandes verticales et horizontales), sur 2 colonnes même sur téléphone ; au clic, la photo s'agrandit dans une petite fenêtre.",
      contenu: () => ({ type: "collage", attrs: { images: [], cote: "aucun", disposition: "bento" }, content: [paragraphe()] }),
    },
    {
      id: "exergue",
      libelle: "Exergue",
      groupe: "Texte",
      Icone: TextQuote,
      contenu: () => ({
        type: "blockquote",
        attrs: { variante: "exergue" },
        content: [
          { type: "paragraph", content: [{ type: "text", text: "« Une phrase forte de l'article, mise en avant. »" }] },
          { type: "paragraph", attrs: { styleTexte: "signature" }, content: [{ type: "text", text: "Prénom Nom, fonction" }] },
        ],
      }),
    },
    ...STYLES_ENCADRE.filter((s) => s.valeur !== "chiffre" && s.valeur !== "fiche").map(
      (s): ElementBloc => ({
        id: `encadre-${s.valeur}`,
        libelle: `Encadré ${s.libelle.split(" (")[0].toLowerCase()}`,
        groupe: "Magazine",
        Icone: NotebookText,
        horsEncadre: true,
        contenu: () => ({
          type: "encadre",
          attrs: { style: s.valeur },
          content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "À retenir" }] }, paragraphe()],
        }),
      }),
    ),
    {
      id: "chiffre-cle",
      libelle: "Chiffre clé",
      groupe: "Magazine",
      Icone: Percent,
      horsEncadre: true,
      contenu: () => ({
        type: "encadre",
        attrs: { style: "chiffre" },
        content: [texte("42 %"), texte("Ce que mesure ce chiffre, en une phrase (source).")],
      }),
    },
    {
      id: "interview",
      libelle: "Interview (question / réponse)",
      groupe: "Magazine",
      Icone: MessagesSquare,
      contenu: () => [{ type: "paragraph", attrs: { styleTexte: "question" }, content: [{ type: "text", text: "Votre question ?" }] }, paragraphe()],
    },
    {
      id: "fiche-bio",
      libelle: "Fiche bio",
      groupe: "Magazine",
      Icone: IdCard,
      horsEncadre: true,
      contenu: () => ({
        type: "encadre",
        attrs: { style: "fiche" },
        content: [
          { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Prénom Nom" }] },
          { type: "paragraph", attrs: { styleTexte: "accroche" }, content: [{ type: "text", text: "Fonction, organisation" }] },
          paragraphe(),
        ],
      }),
    },
    {
      id: "chronologie",
      libelle: "Chronologie",
      groupe: "Magazine",
      Icone: History,
      contenu: () => ({
        type: "bulletList",
        attrs: { variante: "chronologie" },
        content: ["2019", "2023"].map((annee) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: annee, marks: [{ type: "bold" }] }, { type: "text", text: " Ce qui s'est passé." }] }],
        })),
      }),
    },
    {
      id: "sources",
      libelle: "Sources",
      groupe: "Magazine",
      Icone: BookMarked,
      contenu: () => ({
        type: "orderedList",
        attrs: { variante: "sources" },
        content: [{ type: "listItem", content: [texte("Auteur, « Titre », média, date.")] }],
      }),
    },
    { id: "lire-aussi", libelle: "Lire aussi", groupe: "Magazine", Icone: Link2, contenu: () => ({ type: "lireAussi" }) },
  ];
  elements.push(...SECTIONS_PREDEFINIES);
  if (pubs) {
    elements.push({ id: "publicite", libelle: "Publicité (transition)", groupe: "Publicité", Icone: Megaphone, racine: true, contenu: () => ({ type: "encartPub", attrs: { publicite: null } }) });
  }
  return elements;
}

export function useCatalogue(pubs: boolean) {
  const [elements] = useState(() => catalogue(pubs));
  return elements;
}

const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function filtrer(elements: ElementBloc[], recherche: string) {
  const q = sansAccents(recherche.trim());
  return q ? elements.filter((e) => sansAccents(`${e.libelle} ${e.groupe} ${e.description ?? ""}`).includes(q)) : elements;
}

function grouper(elements: ElementBloc[]) {
  const groupes = new Map<string, ElementBloc[]>();
  for (const e of elements) groupes.set(e.groupe, [...(groupes.get(e.groupe) ?? []), e]);
  return [...groupes];
}

function ChampRecherche({ valeur, onChange, autoFocus }: { valeur: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="flex h-9 items-center gap-2 border border-ligne bg-fond px-2 focus-within:border-or">
      <Search className="size-4 shrink-0 text-texte-doux" aria-hidden />
      <input
        type="search"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        // Entrée dans la recherche : ne doit pas soumettre le formulaire de l'article.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        autoFocus={autoFocus}
        placeholder="Rechercher un élément"
        aria-label="Rechercher un élément"
        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
    </label>
  );
}

function TuileElement({
  e,
  favori,
  onFavori,
  onInserer,
  onSurvol,
  onGerer,
}: {
  e: ElementBloc;
  favori: boolean;
  onFavori: () => void;
  onInserer: () => void;
  onSurvol: (r: DOMRect | null) => void;
  onGerer?: (action: ActionModele) => void;
}) {
  const [menu, setMenu] = useState(false);
  const m = e.modele;
  return (
    <div className="group relative" onMouseLeave={() => setMenu(false)}>
      <button
        type="button"
        draggable
        title={e.description}
        onDragStart={(ev) => {
          onSurvol(null);
          ev.dataTransfer.setData(TYPE_GLISSER, e.id);
          // Texte de secours : sans lui, certains navigateurs refusent le dépôt dans la zone éditable.
          ev.dataTransfer.setData("text/plain", e.libelle);
          ev.dataTransfer.effectAllowed = "copy";
        }}
        onMouseEnter={(ev) => onSurvol(ev.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => onSurvol(null)}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={onInserer}
        className={cn(
          "flex min-h-20 w-full cursor-grab flex-col items-center justify-center gap-1.5 border border-ligne bg-fond px-2 py-3 text-center text-xs leading-tight transition-colors hover:border-or hover:bg-or-clair active:cursor-grabbing",
          m?.archive && "opacity-60",
        )}
      >
        <e.Icone className="size-5 text-or-fonce" aria-hidden />
        <span className="line-clamp-2 break-words">{e.libelle}</span>
      </button>
      <button
        type="button"
        aria-label={favori ? `Retirer « ${e.libelle} » des favoris` : `Ajouter « ${e.libelle} » aux favoris`}
        aria-pressed={favori}
        title={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={onFavori}
        className={cn("absolute right-0.5 top-0.5 p-1 hover:text-or-fonce focus-visible:opacity-100", favori ? "text-or" : "text-texte-doux opacity-0 group-hover:opacity-100")}
      >
        <Star className={cn("size-3.5", favori && "fill-current")} aria-hidden />
      </button>
      {m && onGerer && (
        <>
          <button
            type="button"
            aria-label={`Gérer le modèle « ${e.libelle} »`}
            aria-expanded={menu}
            onMouseDown={(ev) => ev.preventDefault()}
            onClick={() => setMenu((v) => !v)}
            className="absolute left-0.5 top-0.5 p-1 text-texte-doux opacity-0 hover:text-or-fonce focus-visible:opacity-100 group-hover:opacity-100"
          >
            <MoreHorizontal className="size-3.5" aria-hidden />
          </button>
          {menu && (
            <div role="menu" className="absolute left-0 top-7 z-20 w-40 border border-ligne bg-fond py-1 text-xs shadow-lg">
              {(
                [
                  ["renommer", "Renommer…", m.gerable],
                  ["dupliquer", "Dupliquer", true],
                  ["archiver", m.archive ? "Restaurer" : "Archiver", m.gerable],
                  ["supprimer", "Supprimer…", m.gerable],
                ] as const
              ).map(([action, libelle, permis]) => (
                <button
                  key={action}
                  type="button"
                  role="menuitem"
                  disabled={!permis}
                  title={permis ? undefined : "Réservé à l'auteur du modèle ou à un super administrateur"}
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => {
                    setMenu(false);
                    onGerer(action);
                  }}
                  className={cn("block w-full px-3 py-1.5 text-left hover:bg-or-clair disabled:opacity-40 disabled:hover:bg-transparent", action === "supprimer" && "text-danger")}
                >
                  {libelle}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export type ActionModele = "renommer" | "dupliquer" | "archiver" | "supprimer";

/**
 * Panneau latéral « Ajouter un élément » : clic = insertion au curseur, glisser = insertion à l'endroit du dépôt.
 * En tête, les favoris et les éléments récents du rédacteur ; en fin de liste, la bibliothèque partagée.
 */
export function PanneauElements({
  elements,
  favoris = [],
  recents = [],
  erreur,
  onInserer,
  onFavori,
  onGerer,
  onEnregistrerArticle,
  onAppliquerModele,
}: {
  elements: ElementBloc[];
  favoris?: string[];
  recents?: string[];
  erreur?: string | null;
  onInserer: (e: ElementBloc) => void;
  onFavori?: (cle: string) => void;
  onGerer?: (e: ElementBloc, action: ActionModele) => void;
  onEnregistrerArticle?: () => void;
  onAppliquerModele?: () => void;
}) {
  const [recherche, setRecherche] = useState("");
  const [archives, setArchives] = useState(false);
  const [survol, setSurvol] = useState<{ e: ElementBloc; r: DOMRect } | null>(null);
  const actifs = elements.filter((e) => !e.modele?.archive);
  const visibles = filtrer(actifs, recherche);
  const parCle = new Map(actifs.map((e) => [e.id, e]));
  const enTete: [string, ElementBloc[]][] = recherche.trim()
    ? []
    : (
        [
          ["Favoris", favoris],
          ["Récents", recents],
        ] as const
      )
        .map(([g, cles]): [string, ElementBloc[]] => [g, cles.map((c) => parCle.get(c)).filter((e): e is ElementBloc => Boolean(e))])
        .filter(([, l]) => l.length > 0);
  const archivees = elements.filter((e) => e.modele?.archive);
  const groupes = [...enTete, ...grouper(visibles), ...(archives ? [["Modèles archivés", archivees] as [string, ElementBloc[]]] : [])];
  const apercu = (e: ElementBloc) => Boolean(e.modele) || e.groupe === "Sections prédéfinies";

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="font-titre text-sm uppercase tracking-[0.14em]">Ajouter un élément</p>
        <p className="mt-1 text-xs text-texte-doux">Cliquez pour l&apos;insérer au curseur, ou glissez-le à sa place dans l&apos;article. L&apos;étoile l&apos;ajoute à vos favoris.</p>
      </div>
      {onAppliquerModele && (
        <button type="button" onClick={onAppliquerModele} className="flex w-full items-center justify-center gap-2 bg-noir px-3 py-2 text-xs font-semibold text-or hover:bg-noir/85">
          <LayoutTemplate className="size-4" aria-hidden /> Appliquer un modèle d&apos;article
        </button>
      )}
      <ChampRecherche valeur={recherche} onChange={setRecherche} />
      {erreur && (
        <p role="alert" className="text-xs text-danger">
          {erreur}
        </p>
      )}
      {visibles.length === 0 && <p className="text-sm text-texte-doux">Aucun élément ne correspond.</p>}
      {groupes.map(([groupe, liste]) => (
        <section key={groupe}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-texte-doux">{groupe}</h3>
          <div className="grid grid-cols-2 gap-2">
            {liste.map((e) => (
              <TuileElement
                key={e.id}
                e={e}
                favori={favoris.includes(e.id)}
                onFavori={() => onFavori?.(e.id)}
                onInserer={() => {
                  setSurvol(null);
                  onInserer(e);
                }}
                onSurvol={(r) => setSurvol(r && apercu(e) ? { e, r } : null)}
                onGerer={onGerer ? (action) => onGerer(e, action) : undefined}
              />
            ))}
          </div>
        </section>
      ))}
      {onEnregistrerArticle && (
        <div className="space-y-2 border-t border-ligne pt-4">
          <button type="button" onClick={onEnregistrerArticle} className="flex w-full items-center justify-center gap-2 border border-ligne px-3 py-2 text-xs font-semibold hover:border-or hover:bg-or-clair">
            <BookmarkPlus className="size-4 text-or-fonce" aria-hidden /> Enregistrer l&apos;article comme modèle
          </button>
          <p className="text-[11px] leading-snug text-texte-doux">Un bloc ou une section s&apos;enregistre depuis son menu (clic droit ou panneau Structure).</p>
          {archivees.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-texte-doux">
              <input type="checkbox" checked={archives} onChange={(ev) => setArchives(ev.target.checked)} /> Afficher les modèles archivés ({archivees.length})
            </label>
          )}
        </div>
      )}
      {survol && <ApercuElement element={survol.e} ancre={survol.r} />}
    </div>
  );
}

/**
 * Où insérer un élément déposé : entre deux blocs, avant ou après celui sous la souris selon la moitié visée.
 * Dans des colonnes ou un encadré, au même niveau que leurs blocs, sauf pour un élément « racine » qui reste au
 * niveau de la section ; une section se place toujours au premier niveau de l'article.
 */
export function positionDepot(view: EditorView, pos: number, y: number, racine: boolean, section = false, horsEncadre = false) {
  const $p = view.state.doc.resolve(pos);
  let d = $p.depth;
  while (d > 0 && !section) {
    const nom = $p.node(d).type.name;
    if (nom === "section" || (!racine && (nom === "colonne" || (nom === "encadre" && !horsEncadre)))) break;
    d--;
  }
  const parent = $p.node(d);
  const index = $p.index(d);
  if (index >= parent.childCount) return $p.end(d);
  const debut = $p.posAtIndex(index, d);
  const dom = view.nodeDOM(debut);
  if (dom instanceof HTMLElement) {
    const r = dom.getBoundingClientRect();
    if (y < r.top + r.height / 2) return debut;
  }
  return debut + parent.child(index).nodeSize;
}

const NOMS_BLOCS: Record<string, string> = {
  paragraph: "Paragraphe",
  heading: "Intertitre",
  blockquote: "Citation",
  bulletList: "Liste à puces",
  orderedList: "Liste numérotée",
  horizontalRule: "Séparateur",
  image: "Image",
  youtube: "Vidéo",
  colonnes: "Colonnes",
  encadre: "Encadré",
  encartPub: "Publicité",
  lireAussi: "Lire aussi",
  collage: "Collage photo",
  section: "Section",
  espaceur: "Espaceur",
};

/** Répartitions à 2 colonnes, de la première la plus étroite à la plus large (boutons − / +). */
const LARGEURS_2_COLONNES = ["1-3", "1-2", "1-1", "2-1", "3-1"];
const FRACTIONS: Record<string, string> = { "1-3": "1/4 · 3/4", "1-2": "1/3 · 2/3", "1-1": "1/2 · 1/2", "2-1": "2/3 · 1/3", "3-1": "3/4 · 1/4" };

type Cible = { debut: number; noeud: PmNode; haut: number; hauteur: number; bas: number; gauche: number; droite: number; bloc: { gauche: number; largeur: number } };

/** Bloc affiché par cet élément du DOM : bloc de l'article, section, ou bloc d'une section. */
function blocDuDom(editor: Editor, dom: Element) {
  let resultat: { debut: number; noeud: PmNode } | null = null;
  editor.state.doc.descendants((noeud, debut) => {
    if (resultat) return false;
    if (editor.view.nodeDOM(debut) === dom) {
      resultat = { debut, noeud };
      return false;
    }
    return noeud.type.name === "section";
  });
  return resultat as { debut: number; noeud: PmNode } | null;
}

/** Glisser un bloc par sa poignée : ProseMirror le déplace au dépôt (move: true), comme une sélection glissée. */
function demarrerGlisser(view: EditorView, debut: number, ev: React.DragEvent) {
  const selection = NodeSelection.create(view.state.doc, debut);
  view.dispatch(view.state.tr.setSelection(selection));
  const tranche = selection.content();
  const { dom, text } = view.serializeForClipboard(tranche);
  ev.dataTransfer.clearData();
  ev.dataTransfer.setData("text/html", dom.innerHTML);
  ev.dataTransfer.setData("text/plain", text);
  ev.dataTransfer.effectAllowed = "copyMove";
  const apercu = view.nodeDOM(debut);
  if (apercu instanceof HTMLElement) ev.dataTransfer.setDragImage(apercu, 0, 0);
  view.dragging = { slice: tranche, move: true };
}

function BoutonBloc({ label, onClick, desactive, children }: { label: string; onClick: () => void; desactive?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={desactive}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="grid size-7 place-items-center hover:text-or disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/**
 * Outils du bloc survolé :
 * - en haut à droite, une barre noire : poignée à glisser, monter, descendre, dupliquer, supprimer (et largeur des colonnes) ;
 * - en dessous, un bouton « + » rond qui ouvre la liste des éléments et insère le choix juste après le bloc.
 * `zone` est le conteneur (position relative) qui englobe la zone éditable.
 */
export function InsereurBlocs({
  editor,
  zone,
  elements,
  onInserer,
}: {
  editor: Editor;
  zone: React.RefObject<HTMLDivElement | null>;
  elements: ElementBloc[];
  onInserer: (e: ElementBloc, pos: number) => void;
}) {
  const [cible, setCible] = useState<Cible | null>(null);
  const [menu, setMenu] = useState(false);
  const [recherche, setRecherche] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const glisse = useRef(false);

  useEffect(() => {
    const conteneur = zone.current;
    if (!conteneur || menu) return;
    const survol = (ev: MouseEvent) => {
      const t = ev.target as Element;
      if (glisse.current || t.closest("[data-insereur]")) return;
      // Le bloc le plus proche : celui d'une section si la souris est dans la section, sinon la section elle-même.
      const dom = t.closest(".ProseMirror > *, .ProseMirror > .bloc-section > *");
      if (!dom || !editor.view.dom.contains(dom)) return;
      const bloc = blocDuDom(editor, dom);
      if (!bloc) return;
      const rz = conteneur.getBoundingClientRect();
      const rb = dom.getBoundingClientRect();
      const rp = editor.view.dom.getBoundingClientRect();
      const marge = parseFloat(getComputedStyle(dom).marginBottom) || 0;
      setCible({
        ...bloc,
        haut: rb.top - rz.top,
        hauteur: rb.height,
        bloc: { gauche: rb.left - rz.left, largeur: rb.width },
        bas: rb.bottom - rz.top + marge / 2,
        gauche: rp.left - rz.left + 12,
        droite: rz.right - rp.right + 8,
      });
    };
    const sortie = () => !glisse.current && setCible(null);
    // Le contenu a changé (saisie, déplacement) : les positions mémorisées ne valent plus.
    const changement = () => !glisse.current && setCible(null);
    conteneur.addEventListener("mousemove", survol);
    conteneur.addEventListener("mouseleave", sortie);
    editor.on("update", changement);
    return () => {
      conteneur.removeEventListener("mousemove", survol);
      conteneur.removeEventListener("mouseleave", sortie);
      editor.off("update", changement);
    };
  }, [editor, zone, menu]);

  useEffect(() => {
    if (!menu) return;
    const fermer = (ev: MouseEvent | KeyboardEvent) => {
      if (ev instanceof KeyboardEvent ? ev.key === "Escape" : !menuRef.current?.contains(ev.target as Node)) {
        ev.stopPropagation();
        setMenu(false);
        setCible(null);
      }
    };
    document.addEventListener("mousedown", fermer);
    document.addEventListener("keydown", fermer, true);
    return () => {
      document.removeEventListener("mousedown", fermer);
      document.removeEventListener("keydown", fermer, true);
    };
  }, [menu]);

  if (!cible) return null;
  const { debut, noeud } = cible;
  const fin = debut + noeud.nodeSize;
  const doc = editor.state.doc;
  // Conteneur du bloc : l'article, ou la section qui le contient.
  const $debut = doc.resolve(debut);
  const conteneur = $debut.parent;
  const index = $debut.index();
  const visibles = filtrer(elements, recherche);
  const nom = noeud.type.name === "heading" && noeud.attrs.level === 3 ? "Sous-intertitre" : (NOMS_BLOCS[noeud.type.name] ?? "Bloc");
  const largeur = noeud.type.name === "colonnes" ? LARGEURS_2_COLONNES.indexOf(String(noeud.attrs.repartition)) : -1;

  const appliquer = (tr: Transaction) => {
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.focus();
    setCible(null);
  };
  const deplacer = (sens: -1 | 1) => {
    const voisin = conteneur.child(index + sens);
    const tr = editor.state.tr.delete(debut, fin);
    const pos = sens < 0 ? debut - voisin.nodeSize : debut + voisin.nodeSize;
    tr.insert(pos, noeud);
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    appliquer(tr);
  };
  const dupliquer = () => {
    const tr = editor.state.tr.insert(fin, noeud);
    tr.setSelection(NodeSelection.create(tr.doc, fin));
    appliquer(tr);
  };
  const supprimer = () => {
    const tr = editor.state.tr;
    // L'article (ou la section) garde toujours au moins un paragraphe.
    if (conteneur.childCount === 1) tr.replaceWith(debut, fin, editor.schema.nodes.paragraph.create());
    else tr.delete(debut, fin);
    appliquer(tr);
  };
  const changerLargeur = (pas: -1 | 1) => {
    const repartition = LARGEURS_2_COLONNES[largeur + pas];
    if (repartition) appliquer(editor.state.tr.setNodeMarkup(debut, undefined, { ...noeud.attrs, repartition }));
  };
  const glisser = (ev: React.DragEvent) => {
    demarrerGlisser(editor.view, debut, ev);
    glisse.current = true;
  };

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute z-10 outline-1 outline-offset-4 outline-or outline-dashed"
        style={{ top: cible.haut, height: cible.hauteur, left: cible.bloc.gauche, width: cible.bloc.largeur }}
      />
      <div
        data-insereur
        className="absolute z-20 flex -translate-y-full items-center gap-0.5 bg-noir px-1 text-white shadow-lg"
        style={{ top: Math.max(cible.haut - 4, 30), right: cible.droite }}
      >
        <span
          draggable
          onDragStart={glisser}
          onDragEnd={() => {
            glisse.current = false;
            setCible(null);
          }}
          title="Glisser pour déplacer le bloc"
          className="grid size-7 cursor-grab place-items-center active:cursor-grabbing"
        >
          <GripVertical className="size-4" aria-hidden />
        </span>
        <span className="px-1 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-or">{nom}</span>
        {largeur >= 0 && (
          <>
            <BoutonBloc label="Première colonne plus étroite" desactive={largeur === 0} onClick={() => changerLargeur(-1)}>
              <Minus className="size-3.5" aria-hidden />
            </BoutonBloc>
            <span className="text-[0.6875rem] tabular-nums">{FRACTIONS[LARGEURS_2_COLONNES[largeur]]}</span>
            <BoutonBloc label="Première colonne plus large" desactive={largeur === LARGEURS_2_COLONNES.length - 1} onClick={() => changerLargeur(1)}>
              <Plus className="size-3.5" aria-hidden />
            </BoutonBloc>
          </>
        )}
        <span className="mx-0.5 h-4 w-px bg-white/25" />
        <BoutonBloc label="Monter le bloc" desactive={index === 0} onClick={() => deplacer(-1)}>
          <ArrowUp className="size-3.5" aria-hidden />
        </BoutonBloc>
        <BoutonBloc label="Descendre le bloc" desactive={index === conteneur.childCount - 1} onClick={() => deplacer(1)}>
          <ArrowDown className="size-3.5" aria-hidden />
        </BoutonBloc>
        <BoutonBloc label="Dupliquer le bloc" onClick={dupliquer}>
          <Copy className="size-3.5" aria-hidden />
        </BoutonBloc>
        <BoutonBloc label="Supprimer le bloc" onClick={supprimer}>
          <Trash2 className="size-3.5 text-red-300" aria-hidden />
        </BoutonBloc>
      </div>
      <div ref={menuRef} data-insereur className="absolute z-20" style={{ top: cible.bas, left: cible.gauche }}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setRecherche("");
            setMenu((m) => !m);
          }}
          title="Ajouter un élément ici"
          aria-label="Ajouter un élément ici"
          aria-expanded={menu}
          className={cn(
            "grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-fond bg-or text-noir shadow transition-transform hover:scale-110",
            menu && "rotate-45",
          )}
        >
          <Plus className="size-4" strokeWidth={2.5} aria-hidden />
        </button>
        {menu && (
          <div className="absolute left-0 top-4 w-72 border border-ligne bg-fond shadow-xl">
            <div className="border-b border-ligne p-2">
              <ChampRecherche valeur={recherche} onChange={setRecherche} autoFocus />
            </div>
            <div className="max-h-80 overflow-y-auto py-1">
              {visibles.length === 0 && <p className="px-3 py-2 text-sm text-texte-doux">Aucun élément ne correspond.</p>}
              {grouper(visibles).map(([groupe, liste]) => (
                <div key={groupe}>
                  <p className="px-3 pb-1 pt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-texte-doux">{groupe}</p>
                  {liste.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => {
                        onInserer(e, fin);
                        setMenu(false);
                        setCible(null);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-or-clair"
                    >
                      <e.Icone className="size-4 shrink-0 text-or-fonce" aria-hidden />
                      {e.libelle}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/** Onglet « Publicités » : campagnes de transition à glisser dans l'article (ou à insérer au curseur). */
export function PanneauPublicites({
  editor,
  campagnes,
  minimum,
  onInserer,
}: {
  editor: Editor;
  campagnes: CampagneTransition[];
  minimum: number;
  onInserer: (publicite: string | null) => void;
}) {
  const bilan = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      let places = 0;
      ed.state.doc.descendants((b) => {
        if (b.type.name === "encartPub") places += 1;
        return b.type.name === "section";
      });
      return { places, auto: positionsTransitionsAuto(ed.state.doc, minimum).length };
    },
  });
  const tuile = (id: string, publicite: string | null, contenu: React.ReactNode, titre: string) => (
    <button
      key={id}
      type="button"
      draggable
      onDragStart={(ev) => {
        ev.dataTransfer.setData(TYPE_GLISSER, `pub:${publicite ?? "auto"}`);
        ev.dataTransfer.setData("text/plain", titre);
        ev.dataTransfer.effectAllowed = "copy";
      }}
      onMouseDown={(ev) => ev.preventDefault()}
      onClick={() => onInserer(publicite)}
      title={`${titre} : cliquez pour l'insérer au curseur, ou glissez-la dans l'article`}
      className="flex w-full cursor-grab items-center gap-3 border border-ligne bg-fond p-2 text-left text-xs transition-colors hover:border-or hover:bg-or-clair active:cursor-grabbing"
    >
      {contenu}
    </button>
  );
  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="font-titre text-sm uppercase tracking-[0.14em]">Publicités</p>
        <p className="mt-1 text-xs text-texte-doux">Glissez une campagne à sa place dans l&apos;article, ou cliquez pour l&apos;insérer au curseur.</p>
      </div>
      <p className="border-l-4 border-or bg-fond-2 px-3 py-2 text-xs">
        <strong>{bilan.places}</strong> placée{bilan.places > 1 ? "s" : ""} par la rédaction ·{" "}
        <strong>{bilan.auto}</strong> automatique{bilan.auto > 1 ? "s" : ""} (en gris pointillé dans le texte, à fixer avec « Fixer ici »).
      </p>
      <div className="space-y-2">
        {tuile(
          "auto",
          null,
          <>
            <span className="grid h-12 w-20 shrink-0 place-items-center border border-dashed border-or bg-fond-2">
              <Megaphone className="size-5 text-or-fonce" aria-hidden />
            </span>
            <span>
              <strong className="block text-sm">Automatique</strong>
              La campagne la plus prioritaire du moment
            </span>
          </>,
          "Publicité automatique",
        )}
        {campagnes.map((c) =>
          tuile(
            c.id,
            c.id,
            <>
              <VignetteCampagne visuel={c.visuel} className="h-12 w-20 shrink-0 border border-ligne" />
              <span className="min-w-0">
                <strong className="block truncate text-sm">{c.annonceur}</strong>
                <span className="block truncate">{c.nom}</span>
                {!c.enLigne && <span className="text-danger">Pas en ligne</span>}
              </span>
            </>,
            `${c.annonceur} : ${c.nom}`,
          ),
        )}
        {campagnes.length === 0 && <p className="text-xs text-texte-doux">Aucune campagne de transition (ART-02) en cours.</p>}
      </div>
    </div>
  );
}
