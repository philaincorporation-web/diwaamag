"use client";

// Plan de l'article (Navigator) et menu du clic droit.
// - Le plan montre l'arbre des blocs (sections, colonnes, encadrés et leur contenu) : on y replie les conteneurs,
//   on glisse un bloc pour le déplacer, on masque ou verrouille un bloc d'un clic.
// - Le menu du clic droit (dans le plan ou dans l'article) réunit les actions d'un bloc : copier, coller, dupliquer,
//   copier le style, monter, descendre, masquer, verrouiller, supprimer. Il permet aussi de viser un bloc parent.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditorState, type Editor } from "@tiptap/react";
import type { Node as PmNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Columns3,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  Film,
  Heading2,
  Heading3,
  Image as IconeImage,
  List,
  ListOrdered,
  Link2,
  LayoutGrid,
  Lock,
  LockOpen,
  Megaphone,
  Minus,
  MonitorOff,
  MoveVertical,
  Paintbrush,
  PaintRoller,
  PanelTop,
  Pilcrow,
  Quote,
  RectangleVertical,
  Smartphone,
  SquareDashed,
  TabletSmartphone,
  Trash2,
  type LucideIcon,
  BookmarkPlus,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { positionsTransitionsAuto } from "@/components/admin/transitions-auto";
import { TYPES_STRUCTURE } from "@/components/admin/structure-blocs";
import { lireCacher } from "@/lib/appareils";
import {
  aDuStyle,
  allerAuBloc,
  basculer,
  blocCopie,
  collerApres,
  collerStyle,
  copierBloc,
  copierStyle,
  deplacerA,
  deplacerVers,
  dupliquerBloc,
  estVerrouille,
  noeudA,
  peutDeplacer,
  styleCompatible,
  supprimerBlocA,
  type Emplacement,
} from "@/components/admin/actions-blocs";

const NOMS: Record<string, string> = {
  paragraph: "Paragraphe",
  heading: "Intertitre",
  blockquote: "Citation",
  bulletList: "Liste à puces",
  orderedList: "Liste numérotée",
  horizontalRule: "Séparateur",
  image: "Image",
  youtube: "Vidéo",
  section: "Section",
  colonnes: "Colonnes",
  colonne: "Colonne",
  encadre: "Encadré",
  espaceur: "Espaceur",
  encartPub: "Publicité",
  lireAussi: "Lire aussi",
  collage: "Collage photo",
};

const ICONES: Record<string, LucideIcon> = {
  paragraph: Pilcrow,
  heading: Heading2,
  blockquote: Quote,
  bulletList: List,
  orderedList: ListOrdered,
  horizontalRule: Minus,
  image: IconeImage,
  youtube: Film,
  section: SquareDashed,
  colonnes: Columns3,
  colonne: RectangleVertical,
  encadre: PanelTop,
  espaceur: MoveVertical,
  encartPub: Megaphone,
  lireAussi: Link2,
  collage: LayoutGrid,
};

const ICONES_APPAREILS: Record<string, LucideIcon> = { ordinateur: MonitorOff, tablette: TabletSmartphone, telephone: Smartphone };
const NOMS_APPAREILS: Record<string, string> = { ordinateur: "ordinateur", tablette: "tablette", telephone: "téléphone" };

/** Blocs dont le plan montre le contenu (repliables). */
const CONTENEURS = ["section", "colonnes", "colonne", "encadre"];

export function nomDuBloc(n: PmNode) {
  if (n.type.name === "heading" && n.attrs.level === 3) return "Sous-intertitre";
  if (n.type.name === "section" && n.attrs.nom) return `Section · ${n.attrs.nom}`;
  return NOMS[n.type.name] ?? "Bloc";
}

// ——— Menu du clic droit ———

type Cible = { pos: number; nom: string };
export type EtatMenu = { x: number; y: number; niveaux: Cible[] };

/** Blocs sous un point de l'article, du plus extérieur au plus intérieur (pour le menu du clic droit). */
export function niveauxAuPoint(view: EditorView, x: number, y: number): Cible[] {
  const coords = view.posAtCoords({ left: x, top: y });
  if (!coords) return [];
  const { doc } = view.state;
  const $p = doc.resolve(coords.pos);
  const liste: Cible[] = [];
  for (let d = 1; d <= $p.depth; d++) {
    const n = $p.node(d);
    if ($p.node(d - 1).type.name === "listItem") break;
    if (TYPES_STRUCTURE.includes(n.type.name)) liste.push({ pos: $p.before(d), nom: nomDuBloc(n) });
  }
  // Bloc sans texte (image, espaceur, publicité…) sous le pointeur.
  if (coords.inside >= 0) {
    const n = doc.nodeAt(coords.inside);
    if (n && n.isAtom && TYPES_STRUCTURE.includes(n.type.name) && !liste.some((c) => c.pos === coords.inside)) {
      liste.push({ pos: coords.inside, nom: nomDuBloc(n) });
    }
  }
  return liste;
}

export function MenuBloc({ editor, menu, onFermer, onEnregistrer }: { editor: Editor; menu: EtatMenu; onFermer: () => void; onEnregistrer?: (pos: number) => void }) {
  const [choix, setChoix] = useState(menu.niveaux.length - 1);
  const boite = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ x: menu.x, y: menu.y });
  const cible = menu.niveaux[choix];
  const noeud = cible ? noeudA(editor, cible.pos) : null;

  useLayoutEffect(() => {
    const b = boite.current?.getBoundingClientRect();
    if (!b) return;
    setPlace({ x: Math.max(8, Math.min(menu.x, window.innerWidth - b.width - 8)), y: Math.max(8, Math.min(menu.y, window.innerHeight - b.height - 8)) });
  }, [menu.x, menu.y, choix]);

  useEffect(() => {
    const fermer = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Node && boite.current?.contains(e.target)) return;
      onFermer();
    };
    window.addEventListener("mousedown", fermer);
    window.addEventListener("keydown", fermer);
    window.addEventListener("resize", fermer);
    window.addEventListener("wheel", fermer, { passive: true });
    return () => {
      window.removeEventListener("mousedown", fermer);
      window.removeEventListener("keydown", fermer);
      window.removeEventListener("resize", fermer);
      window.removeEventListener("wheel", fermer);
    };
  }, [onFermer]);

  useEffect(() => boite.current?.querySelector<HTMLButtonElement>("[role=menuitem]:not(:disabled)")?.focus(), []);

  if (!cible || !noeud) return null;
  const pos = cible.pos;
  const verrou = estVerrouille(editor, pos);
  const verrouPropre = Boolean(noeud.attrs.verrouille);
  const copie = blocCopie();
  const type = noeud.type.name;

  const action = (fn: () => void) => () => {
    fn();
    onFermer();
  };
  const items: ({ libelle: string; icone: LucideIcon; faire: () => void; inactif?: boolean; danger?: boolean; titre?: string } | "—")[] = [
    { libelle: "Copier le bloc", icone: Copy, faire: () => copierBloc(editor, pos) },
    { libelle: copie ? `Coller après (${NOMS[copie] ?? "bloc"})` : "Coller après", icone: ClipboardPaste, faire: () => collerApres(editor, pos), inactif: !copie },
    { libelle: "Dupliquer", icone: CopyPlus, faire: () => dupliquerBloc(editor, pos), inactif: type === "colonne" },
    "—",
    { libelle: "Copier le style", icone: Paintbrush, faire: () => copierStyle(editor, pos), inactif: !aDuStyle(type) },
    { libelle: "Coller le style", icone: PaintRoller, faire: () => collerStyle(editor, pos), inactif: verrou || !styleCompatible(type) },
    "—",
    { libelle: "Monter", icone: ArrowUp, faire: () => deplacerA(editor, pos, -1), inactif: verrou || !peutDeplacer(editor, pos, -1) },
    { libelle: "Descendre", icone: ArrowDown, faire: () => deplacerA(editor, pos, 1), inactif: verrou || !peutDeplacer(editor, pos, 1) },
    "—",
    {
      libelle: noeud.attrs.masque ? "Afficher sur le site" : "Masquer sur le site",
      icone: noeud.attrs.masque ? Eye : EyeOff,
      faire: () => basculer(editor, pos, "masque"),
      inactif: verrou && !verrouPropre,
    },
    {
      libelle: verrouPropre ? "Déverrouiller" : "Verrouiller",
      icone: verrouPropre ? LockOpen : Lock,
      faire: () => basculer(editor, pos, "verrouille"),
      inactif: verrou && !verrouPropre,
      titre: verrou && !verrouPropre ? "Un bloc parent est verrouillé" : undefined,
    },
    "—",
    ...(onEnregistrer
      ? [{ libelle: type === "section" ? "Enregistrer la section comme modèle…" : "Enregistrer comme preset…", icone: BookmarkPlus, faire: () => onEnregistrer(pos), inactif: type === "colonne" }, "—" as const]
      : []),
    { libelle: "Supprimer", icone: Trash2, faire: () => supprimerBlocA(editor, pos), inactif: verrou || type === "colonne", danger: true },
  ];

  return createPortal(
    <div
      ref={boite}
      role="menu"
      aria-label={`Actions : ${cible.nom}`}
      style={{ left: place.x, top: place.y }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const liste = [...(boite.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? [])];
        const i = liste.indexOf(document.activeElement as HTMLButtonElement);
        liste[(i + (e.key === "ArrowDown" ? 1 : -1) + liste.length) % liste.length]?.focus();
      }}
      className="fixed z-[70] w-64 border border-ligne bg-fond py-1 text-sm text-encre shadow-xl"
    >
      {menu.niveaux.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b border-ligne px-2 pb-2 pt-1">
          {menu.niveaux.map((n, i) => (
            <button
              key={n.pos}
              type="button"
              onClick={() => setChoix(i)}
              aria-pressed={i === choix}
              className={cn("max-w-full truncate border px-1.5 py-0.5 text-[0.6875rem]", i === choix ? "border-or bg-or-clair font-semibold" : "border-ligne text-texte-doux hover:border-or")}
            >
              {n.nom}
            </button>
          ))}
        </div>
      )}
      {menu.niveaux.length <= 1 && <p className="truncate px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-[0.08em] text-texte-doux">{cible.nom}</p>}
      {verrou && <p className="mx-2 my-1 flex items-center gap-1.5 bg-fond-2 px-2 py-1 text-xs text-texte-doux"><Lock className="size-3" aria-hidden /> Verrouillé : contenu protégé</p>}
      {items.map((it, i) =>
        it === "—" ? (
          <hr key={i} className="my-1 border-ligne" />
        ) : (
          <button
            key={it.libelle}
            type="button"
            role="menuitem"
            disabled={it.inactif}
            title={it.titre}
            onClick={action(it.faire)}
            className={cn(
              "flex w-full items-center gap-2.5 px-3 py-1.5 text-left outline-none hover:bg-or-clair focus-visible:bg-or-clair disabled:pointer-events-none disabled:opacity-40",
              it.danger && "text-danger",
            )}
          >
            <it.icone className="size-4 shrink-0" aria-hidden /> {it.libelle}
          </button>
        ),
      )}
      <p className="border-t border-ligne px-3 pt-1.5 text-[0.6875rem] text-texte-doux">Maj + clic droit : menu du navigateur (correcteur)</p>
    </div>,
    document.body,
  );
}

// ——— Plan de l'article ———

type Ligne = {
  cle: string;
  pos: number;
  type: string;
  nom: string;
  texte: string;
  profondeur: number;
  ancetres: string[];
  conteneur: boolean;
  masque: boolean;
  verrouille: boolean;
  /** Appareils sur lesquels le bloc est caché (onglet Responsive). */
  cacher: string[];
  /** Masqué ou verrouillé par un bloc parent. */
  masqueParent: boolean;
  verrouParent: boolean;
  actif: boolean;
  auto?: number;
};

function lignesDuPlan(doc: PmNode, from: number, autos: Set<number>, campagnes: CampagneTransition[]): Ligne[] {
  const lignes: Ligne[] = [];
  let rangAuto = 0;
  const parcourir = (parent: PmNode, base: number, profondeur: number, ancetres: string[], masqueParent: boolean, verrouParent: boolean) => {
    parent.forEach((n, decalage, index) => {
      const pos = base + decalage;
      const type = n.type.name;
      const cle = typeof n.attrs.bid === "string" && n.attrs.bid ? n.attrs.bid : `${type}@${pos}`;
      let texte = n.textContent.trim().slice(0, 70);
      if (type === "section" || type === "colonnes" || type === "colonne") texte = "";
      if (type === "image") texte = String(n.attrs.title || n.attrs.alt || "");
      if (type === "lireAussi") texte = String(n.attrs.titre || "à choisir");
      if (type === "encartPub") {
        const c = campagnes.find((x) => x.id === n.attrs.publicite);
        texte = c ? `${c.annonceur} : ${c.nom}` : "Automatique";
      }
      const conteneur = CONTENEURS.includes(type);
      lignes.push({
        cle,
        pos,
        type,
        nom: type === "colonne" ? `Colonne ${index + 1}` : nomDuBloc(n),
        texte,
        profondeur,
        ancetres,
        conteneur,
        masque: Boolean(n.attrs.masque),
        verrouille: Boolean(n.attrs.verrouille),
        cacher: lireCacher(n.attrs.cacher),
        masqueParent,
        verrouParent,
        actif: !conteneur && from >= pos && from <= pos + n.nodeSize,
      });
      if (conteneur) parcourir(n, pos + 1, profondeur + 1, [...ancetres, cle], masqueParent || Boolean(n.attrs.masque), verrouParent || Boolean(n.attrs.verrouille));
      if (autos.has(pos + n.nodeSize)) {
        lignes.push({
          cle: `auto-${rangAuto}`,
          pos: pos + n.nodeSize,
          type: "auto",
          nom: "Publicité automatique",
          texte: "Ajoutée par le site",
          profondeur,
          ancetres,
          conteneur: false,
          masque: false,
          verrouille: false,
          cacher: [],
          masqueParent,
          verrouParent,
          actif: false,
          auto: rangAuto++,
        });
      }
    });
  };
  parcourir(doc, 0, 0, [], false, false);
  return lignes;
}

type Survol = { cle: string; ou: Emplacement } | null;

/** Onglet « Structure » : l'arbre des blocs de l'article. */
export function PanneauStructure({ editor, minimum, campagnes, onEnregistrer }: { editor: Editor; minimum: number; campagnes: CampagneTransition[]; onEnregistrer?: (pos: number) => void }) {
  const plan = useEditorState({
    editor,
    selector: ({ editor: ed }) => lignesDuPlan(ed.state.doc, ed.state.selection.from, new Set(positionsTransitionsAuto(ed.state.doc, minimum)), campagnes),
  });
  const [replies, setReplies] = useState<Set<string>>(() => new Set());
  const [menu, setMenu] = useState<EtatMenu | null>(null);
  const [glisse, setGlisse] = useState<number | null>(null);
  const [survol, setSurvol] = useState<Survol>(null);

  const visibles = plan.filter((l) => !l.ancetres.some((a) => replies.has(a)));
  const basculerRepli = (cle: string) =>
    setReplies((r) => {
      const s = new Set(r);
      if (s.has(cle)) s.delete(cle);
      else s.add(cle);
      return s;
    });

  const aller = (l: Ligne) => {
    if (l.type === "auto") {
      const dom = editor.view.dom.querySelectorAll("[data-transition-auto]")[l.auto ?? 0];
      if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    allerAuBloc(editor, l.pos);
  };

  /** Ancêtres d'une ligne (pour viser un parent depuis le menu). */
  const niveauxDe = (l: Ligne): Cible[] => {
    const parents = l.ancetres.map((c) => plan.find((x) => x.cle === c)).filter((x): x is Ligne => Boolean(x));
    return [...parents, l].map((x) => ({ pos: x.pos, nom: x.nom }));
  };

  const zone = (e: React.DragEvent, l: Ligne): Emplacement => {
    const r = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    if (l.conteneur && l.type !== "colonnes" && y > 0.3 && y < 0.7) return "dedans";
    return y < 0.5 ? "avant" : "apres";
  };

  return (
    <div className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-titre text-sm uppercase tracking-[0.14em]">Structure</p>
        <span className="flex gap-2 text-[0.6875rem]">
          <button type="button" className="text-texte-doux underline-offset-2 hover:text-encre hover:underline" onClick={() => setReplies(new Set())}>
            Tout déplier
          </button>
          <button
            type="button"
            className="text-texte-doux underline-offset-2 hover:text-encre hover:underline"
            onClick={() => setReplies(new Set(plan.filter((l) => l.conteneur).map((l) => l.cle)))}
          >
            Tout replier
          </button>
        </span>
      </div>
      <p className="mb-3 mt-1 text-xs text-texte-doux">Cliquez pour aller au bloc, glissez pour le déplacer, clic droit pour plus d&apos;actions.</p>
      <ol role="tree" aria-label="Plan de l'article" className="space-y-px" onDragEnd={() => {
          setGlisse(null);
          setSurvol(null);
        }}>
        {visibles.map((l) => {
          const Icone = l.type === "heading" && l.nom === "Sous-intertitre" ? Heading3 : (ICONES[l.type] ?? Megaphone);
          const repli = replies.has(l.cle);
          const bloque = l.verrouille || l.verrouParent;
          const s = survol?.cle === l.cle ? survol.ou : null;
          return (
            <li key={l.cle} role="treeitem" aria-expanded={l.conteneur ? !repli : undefined} aria-selected={l.actif}>
              <div
                draggable={l.type !== "auto" && !bloque}
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-diwa-bloc", String(l.pos));
                  e.dataTransfer.effectAllowed = "move";
                  setGlisse(l.pos);
                }}
                onDragOver={(e) => {
                  if (glisse === null || l.type === "auto" || l.pos === glisse) return;
                  e.preventDefault();
                  const ou = zone(e, l);
                  if (survol?.cle !== l.cle || survol.ou !== ou) setSurvol({ cle: l.cle, ou });
                }}
                onDragLeave={() => survol?.cle === l.cle && setSurvol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (glisse !== null && l.type !== "auto") deplacerVers(editor, glisse, l.pos, zone(e, l));
                  setGlisse(null);
                  setSurvol(null);
                }}
                onContextMenu={(e) => {
                  if (l.type === "auto" || e.shiftKey) return;
                  e.preventDefault();
                  setMenu({ x: e.clientX, y: e.clientY, niveaux: niveauxDe(l) });
                }}
                style={{ paddingLeft: 4 + l.profondeur * 14 }}
                className={cn(
                  "group relative flex items-center gap-1 border-l-2 pr-1 text-xs transition-colors hover:bg-or-clair",
                  l.actif ? "border-or bg-or-clair/60" : "border-transparent",
                  glisse === l.pos && "opacity-40",
                  s === "dedans" && "outline outline-2 -outline-offset-2 outline-or",
                  (l.masque || l.masqueParent) && "text-texte-doux",
                )}
              >
                {s === "avant" && <span aria-hidden className="pointer-events-none absolute inset-x-0 -top-px h-0.5 bg-or" />}
                {s === "apres" && <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-or" />}
                {l.conteneur ? (
                  <button type="button" onClick={() => basculerRepli(l.cle)} aria-label={repli ? "Déplier" : "Replier"} className="grid size-5 shrink-0 place-items-center text-texte-doux hover:text-encre">
                    {repli ? <ChevronRight className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
                  </button>
                ) : (
                  <span className="size-5 shrink-0" />
                )}
                <button
                  type="button"
                  onClick={() => aller(l)}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left",
                    l.auto !== undefined && "italic text-texte-doux",
                    (l.type === "heading" || l.type === "section") && "font-semibold text-encre",
                    l.masque && "line-through decoration-texte-doux/60",
                  )}
                >
                  <Icone className={cn("size-3.5 shrink-0", l.type === "encartPub" || l.auto !== undefined ? "text-or-fonce" : "text-texte-doux")} aria-hidden />
                  <span className="shrink-0">{l.nom}</span>
                  {l.texte && <span className="min-w-0 truncate font-normal text-texte-doux">{l.texte}</span>}
                  {l.cacher.length > 0 && (
                    <span className="ml-auto flex shrink-0 gap-0.5 text-texte-doux" title={`Caché sur : ${l.cacher.map((a) => NOMS_APPAREILS[a]).join(", ")}`}>
                      {l.cacher.map((a) => {
                        const I = ICONES_APPAREILS[a];
                        return I ? <I key={a} className="size-3 opacity-70" aria-hidden /> : null;
                      })}
                      <span className="sr-only">Caché sur : {l.cacher.map((a) => NOMS_APPAREILS[a]).join(", ")}</span>
                    </span>
                  )}
                </button>
                {l.type !== "auto" && (
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => basculer(editor, l.pos, "masque")}
                      disabled={l.verrouParent}
                      aria-label={l.masque ? "Afficher sur le site" : "Masquer sur le site"}
                      title={l.masque ? "Masqué sur le site : cliquer pour l'afficher" : "Masquer sur le site"}
                      className={cn("grid size-6 place-items-center hover:text-encre disabled:opacity-30", l.masque ? "text-or-fonce" : "text-texte-doux opacity-0 focus:opacity-100 group-hover:opacity-100")}
                    >
                      {l.masque ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
                    </button>
                    <button
                      type="button"
                      onClick={() => basculer(editor, l.pos, "verrouille")}
                      disabled={l.verrouParent}
                      aria-label={l.verrouille ? "Déverrouiller" : "Verrouiller"}
                      title={l.verrouParent ? "Un bloc parent est verrouillé" : l.verrouille ? "Verrouillé : cliquer pour déverrouiller" : "Verrouiller (contenu protégé)"}
                      className={cn("grid size-6 place-items-center hover:text-encre disabled:opacity-30", l.verrouille ? "text-or-fonce" : "text-texte-doux opacity-0 focus:opacity-100 group-hover:opacity-100")}
                    >
                      {l.verrouille ? <Lock className="size-3.5" aria-hidden /> : <LockOpen className="size-3.5" aria-hidden />}
                    </button>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {menu && <MenuBloc key={`${menu.x}-${menu.y}`} editor={editor} menu={menu} onFermer={() => setMenu(null)} onEnregistrer={onEnregistrer} />}
    </div>
  );
}
