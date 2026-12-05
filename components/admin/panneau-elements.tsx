"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/react";
import type { EditorView } from "@tiptap/pm/view";
import {
  Clapperboard,
  Columns2,
  Columns3,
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
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { REPARTITIONS_COLONNES, STYLES_ENCADRE, nombreColonnes } from "@/lib/blocs";

/** Type MIME du glisser-déposer depuis le panneau (l'identifiant de l'élément). */
export const TYPE_GLISSER = "application/x-diwa-element";

export type ElementBloc = {
  id: string;
  libelle: string;
  groupe: "Texte" | "Médias" | "Mise en page" | "Publicité";
  Icone: LucideIcon;
  /** Contenu inséré ; absent pour l'image (bibliothèque) et la vidéo (lien demandé). */
  contenu?: () => JSONContent;
  /** Bloc qui ne se place qu'au premier niveau de l'article (pas dans des colonnes ni un encadré). */
  racine?: boolean;
};

const paragraphe = (): JSONContent => ({ type: "paragraph" });
const liste = (type: string): JSONContent => ({ type, content: [{ type: "listItem", content: [paragraphe()] }] });

function catalogue(pubs: boolean): ElementBloc[] {
  const elements: ElementBloc[] = [
    { id: "paragraphe", libelle: "Paragraphe", groupe: "Texte", Icone: Pilcrow, contenu: paragraphe },
    { id: "intertitre", libelle: "Intertitre", groupe: "Texte", Icone: Heading2, contenu: () => ({ type: "heading", attrs: { level: 2 } }) },
    { id: "sous-intertitre", libelle: "Sous-intertitre", groupe: "Texte", Icone: Heading3, contenu: () => ({ type: "heading", attrs: { level: 3 } }) },
    { id: "citation", libelle: "Citation", groupe: "Texte", Icone: Quote, contenu: () => ({ type: "blockquote", content: [paragraphe()] }) },
    { id: "puces", libelle: "Liste à puces", groupe: "Texte", Icone: List, contenu: () => liste("bulletList") },
    { id: "numeros", libelle: "Liste numérotée", groupe: "Texte", Icone: ListOrdered, contenu: () => liste("orderedList") },
    { id: "image", libelle: "Image", groupe: "Médias", Icone: IconeImage },
    { id: "video", libelle: "Vidéo YouTube", groupe: "Médias", Icone: Clapperboard, racine: true },
    ...REPARTITIONS_COLONNES.map(
      (r): ElementBloc => ({
        id: `colonnes-${r.valeur}`,
        libelle: r.libelle,
        groupe: "Mise en page",
        Icone: nombreColonnes(r.valeur) === 3 ? Columns3 : Columns2,
        racine: true,
        contenu: () => ({
          type: "colonnes",
          attrs: { repartition: r.valeur },
          content: Array.from({ length: nombreColonnes(r.valeur) }, () => ({ type: "colonne", content: [paragraphe()] })),
        }),
      }),
    ),
    ...STYLES_ENCADRE.map(
      (s): ElementBloc => ({
        id: `encadre-${s.valeur}`,
        libelle: `Encadré ${s.libelle.split(" (")[0].toLowerCase()}`,
        groupe: "Mise en page",
        Icone: NotebookText,
        racine: true,
        contenu: () => ({
          type: "encadre",
          attrs: { style: s.valeur },
          content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "À retenir" }] }, paragraphe()],
        }),
      }),
    ),
    { id: "separateur", libelle: "Séparateur", groupe: "Mise en page", Icone: Minus, contenu: () => ({ type: "horizontalRule" }) },
  ];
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
  return q ? elements.filter((e) => sansAccents(`${e.libelle} ${e.groupe}`).includes(q)) : elements;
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

/** Panneau latéral « Ajouter un élément » : clic = insertion au curseur, glisser = insertion à l'endroit du dépôt. */
export function PanneauElements({ elements, onInserer }: { elements: ElementBloc[]; onInserer: (e: ElementBloc) => void }) {
  const [recherche, setRecherche] = useState("");
  const visibles = filtrer(elements, recherche);
  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="font-titre text-sm uppercase tracking-[0.14em]">Ajouter un élément</p>
        <p className="mt-1 text-xs text-texte-doux">Cliquez pour l&apos;insérer au curseur, ou glissez-le à sa place dans l&apos;article.</p>
      </div>
      <ChampRecherche valeur={recherche} onChange={setRecherche} />
      {visibles.length === 0 && <p className="text-sm text-texte-doux">Aucun élément ne correspond.</p>}
      {grouper(visibles).map(([groupe, liste]) => (
        <section key={groupe}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-texte-doux">{groupe}</h3>
          <div className="grid grid-cols-2 gap-2">
            {liste.map((e) => (
              <button
                key={e.id}
                type="button"
                draggable
                onDragStart={(ev) => {
                  ev.dataTransfer.setData(TYPE_GLISSER, e.id);
                  // Texte de secours : sans lui, certains navigateurs refusent le dépôt dans la zone éditable.
                  ev.dataTransfer.setData("text/plain", e.libelle);
                  ev.dataTransfer.effectAllowed = "copy";
                }}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => onInserer(e)}
                className="flex min-h-20 cursor-grab flex-col items-center justify-center gap-1.5 border border-ligne bg-fond px-2 py-3 text-center text-xs leading-tight transition-colors hover:border-or hover:bg-or-clair active:cursor-grabbing"
              >
                <e.Icone className="size-5 text-or-fonce" aria-hidden />
                {e.libelle}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Où insérer un élément déposé : entre deux blocs, avant ou après celui sous la souris selon la moitié visée.
 * Dans des colonnes ou un encadré, au même niveau que leurs blocs, sauf pour un élément « racine ».
 */
export function positionDepot(view: EditorView, pos: number, y: number, racine: boolean) {
  const $p = view.state.doc.resolve(pos);
  let d = $p.depth;
  while (d > 0) {
    const nom = $p.node(d).type.name;
    if (!racine && (nom === "colonne" || nom === "encadre")) break;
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

/** Position juste après le bloc de premier niveau affiché par cet élément du DOM. */
function positionApres(editor: Editor, dom: Element) {
  let resultat: number | null = null;
  editor.state.doc.forEach((noeud, decalage) => {
    if (resultat === null && editor.view.nodeDOM(decalage) === dom) resultat = decalage + noeud.nodeSize;
  });
  return resultat;
}

/**
 * Bouton « + » rond qui apparaît sous le bloc survolé : il ouvre la liste des éléments et insère le choix juste après.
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
  const [cible, setCible] = useState<{ haut: number; gauche: number; pos: number } | null>(null);
  const [menu, setMenu] = useState(false);
  const [recherche, setRecherche] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conteneur = zone.current;
    if (!conteneur || menu) return;
    const survol = (ev: MouseEvent) => {
      const t = ev.target as Element;
      if (t.closest("[data-insereur]")) return;
      const bloc = t.closest(".ProseMirror > *");
      if (!bloc || !editor.view.dom.contains(bloc)) return;
      const pos = positionApres(editor, bloc);
      if (pos === null) return;
      const rz = conteneur.getBoundingClientRect();
      const rb = bloc.getBoundingClientRect();
      const rp = editor.view.dom.getBoundingClientRect();
      const marge = parseFloat(getComputedStyle(bloc).marginBottom) || 0;
      setCible({ haut: rb.bottom - rz.top + marge / 2, gauche: rp.left - rz.left + 12, pos });
    };
    const sortie = () => setCible(null);
    conteneur.addEventListener("mousemove", survol);
    conteneur.addEventListener("mouseleave", sortie);
    return () => {
      conteneur.removeEventListener("mousemove", survol);
      conteneur.removeEventListener("mouseleave", sortie);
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
  const visibles = filtrer(elements, recherche);
  return (
    <div ref={menuRef} data-insereur className="absolute z-20" style={{ top: cible.haut, left: cible.gauche }}>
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
                      onInserer(e, cible.pos);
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
  );
}
