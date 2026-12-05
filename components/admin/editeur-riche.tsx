"use client";

import { useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
  Unlink,
  Clapperboard as IconeVideo,
  Captions,
  Trash2,
  Megaphone,
  Columns2,
  NotebookText,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";
import type { TiptapDoc } from "@/lib/content";
import { SelecteurMedia, type MediaLeger } from "@/components/admin/mediatheque";
import { EncartPub, type CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { cn } from "@/lib/cn";
import {
  BLOCS_MISE_EN_PAGE,
  DeplacementBlocs,
  deplacerBloc,
  blocParent,
  changerRepartition,
  changerStyleEncadre,
  insererColonnes,
  insererEncadre,
  paragrapheApres,
  supprimerBloc,
} from "@/components/admin/blocs-editeur";
import {
  ALIGNEMENTS_IMAGE,
  FORMATS_IMAGE,
  POINTS_IMAGE,
  REPARTITIONS_COLONNES,
  STYLES_ENCADRE,
  TAILLES_IMAGE,
  lireAlignement,
  lireFormat,
  lirePoint,
  lireRepartition,
  lireStyleEncadre,
  lireTaille,
  type RepartitionColonnes,
  type StyleEncadre,
} from "@/lib/blocs";

/** Même minimum que le site (components/site/texte-riche.tsx) : module client, valeur recopiée. */
const TRANSITIONS_MINIMUM = 3;

function Outil({ actif, onClick, label, children, desactive }: { actif?: boolean; onClick: () => void; label: string; children: React.ReactNode; desactive?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={desactive}
      title={label}
      aria-label={label}
      aria-pressed={actif}
      className={cn("grid size-9 place-items-center transition-colors disabled:opacity-30", actif ? "bg-noir text-or" : "hover:bg-fond-2")}
    >
      {children}
    </button>
  );
}

function BarreOutils({ editor, medias, pubs }: { editor: Editor; medias: MediaLeger[]; pubs: boolean }) {
  const e = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      gras: ed.isActive("bold"),
      italique: ed.isActive("italic"),
      barre: ed.isActive("strike"),
      h2: ed.isActive("heading", { level: 2 }),
      h3: ed.isActive("heading", { level: 3 }),
      puces: ed.isActive("bulletList"),
      numeros: ed.isActive("orderedList"),
      citation: ed.isActive("blockquote"),
      lien: ed.isActive("link"),
      image: ed.isActive("image"),
      monter: deplacerBloc(ed.state, undefined, -1),
      descendre: deplacerBloc(ed.state, undefined, 1),
      annuler: ed.can().undo(),
      refaire: ed.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const lien = () => {
    const actuel = editor.getAttributes("link").href as string | undefined;
    const url = prompt("Adresse du lien (https://…)", actuel ?? "https://");
    if (url === null) return;
    if (url === "" || url === "https://") c().unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  const video = () => {
    const url = prompt("Lien de la vidéo YouTube (dont les interventions de l'avatar AFDY)");
    if (url) c().setYoutubeVideo({ src: url }).run();
  };
  return (
    <div className="sticky top-14 z-10 flex flex-wrap items-center gap-0.5 border-b border-ligne bg-fond p-1 lg:top-0">
      <Outil label="Gras" actif={e.gras} onClick={() => c().toggleBold().run()}><Bold className="size-4" /></Outil>
      <Outil label="Italique" actif={e.italique} onClick={() => c().toggleItalic().run()}><Italic className="size-4" /></Outil>
      <Outil label="Barré" actif={e.barre} onClick={() => c().toggleStrike().run()}><Strikethrough className="size-4" /></Outil>
      <span className="mx-1 h-6 w-px bg-ligne" />
      <Outil label="Intertitre" actif={e.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" /></Outil>
      <Outil label="Sous-intertitre" actif={e.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 className="size-4" /></Outil>
      <Outil label="Liste à puces" actif={e.puces} onClick={() => c().toggleBulletList().run()}><List className="size-4" /></Outil>
      <Outil label="Liste numérotée" actif={e.numeros} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="size-4" /></Outil>
      <Outil label="Citation" actif={e.citation} onClick={() => c().toggleBlockquote().run()}><Quote className="size-4" /></Outil>
      <Outil label="Séparateur" onClick={() => c().setHorizontalRule().run()}><Minus className="size-4" /></Outil>
      <span className="mx-1 h-6 w-px bg-ligne" />
      <Outil label="Lien" actif={e.lien} onClick={lien}><Link2 className="size-4" /></Outil>
      {e.lien && <Outil label="Retirer le lien" onClick={() => c().unsetLink().run()}><Unlink className="size-4" /></Outil>}
      <Outil label="Vidéo YouTube" onClick={video}><IconeVideo className="size-4" /></Outil>
      <span className="mx-1 h-6 w-px bg-ligne" />
      <MenuBloc
        label="Colonnes"
        icone={<Columns2 className="size-4" />}
        options={REPARTITIONS_COLONNES}
        onChoisir={(v) => insererColonnes(editor, v as RepartitionColonnes)}
      />
      <MenuBloc
        label="Encadré"
        icone={<NotebookText className="size-4" />}
        options={STYLES_ENCADRE}
        onChoisir={(v) => insererEncadre(editor, v as StyleEncadre)}
      />
      {pubs && (
        <Outil label="Insérer une publicité (transition)" onClick={() => c().insertContent({ type: "encartPub", attrs: { publicite: null } }).run()}>
          <Megaphone className="size-4" />
        </Outil>
      )}
      <span className="ml-1">
        <SelecteurMedia
          medias={medias}
          libelle="Image"
          onChoisir={(m) => c().setImage({ src: m.url, alt: m.texteAlternatif, title: m.legende ?? undefined }).run()}
        />
      </span>
      {e.image && (
        <Outil label="Légende de l'image" actif onClick={() => document.getElementById("legende-image")?.focus()}>
          <Captions className="size-4" />
        </Outil>
      )}
      <span className="mx-1 h-6 w-px bg-ligne" />
      <Outil label="Monter le bloc (Alt+↑)" desactive={!e.monter} onClick={() => deplacerBloc(editor.state, editor.view.dispatch, -1)}><ArrowUp className="size-4" /></Outil>
      <Outil label="Descendre le bloc (Alt+↓)" desactive={!e.descendre} onClick={() => deplacerBloc(editor.state, editor.view.dispatch, 1)}><ArrowDown className="size-4" /></Outil>
      <span className="ml-auto flex">
        <Outil label="Annuler" desactive={!e.annuler} onClick={() => c().undo().run()}><Undo2 className="size-4" /></Outil>
        <Outil label="Rétablir" desactive={!e.refaire} onClick={() => c().redo().run()}><Redo2 className="size-4" /></Outil>
      </span>
    </div>
  );
}

/** Bouton de la barre d'outils qui ouvre une liste de variantes (bloc à insérer). */
function MenuBloc({ label, icone, options, onChoisir }: { label: string; icone: React.ReactNode; options: readonly { valeur: string; libelle: string }[]; onChoisir: (v: string) => void }) {
  return (
    <details className="group relative">
      <summary
        title={`Insérer : ${label.toLowerCase()}`}
        className="flex h-9 cursor-pointer list-none items-center gap-1 px-2 text-sm hover:bg-fond-2 group-open:bg-fond-2 [&::-webkit-details-marker]:hidden"
        onMouseDown={(e) => e.preventDefault()}
      >
        {icone}
        <span className="hidden sm:inline">{label}</span>
      </summary>
      <div className="absolute left-0 top-full z-20 mt-1 min-w-64 border border-ligne bg-fond py-1 shadow-lg">
        {options.map((o) => (
          <button
            key={o.valeur}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              onChoisir(o.valeur);
              e.currentTarget.closest("details")?.removeAttribute("open");
            }}
            className="block w-full px-3 py-2 text-left text-sm hover:bg-or-clair"
          >
            {o.libelle}
          </button>
        ))}
      </div>
    </details>
  );
}

const classesChampPanneau = "h-9 w-full border border-ligne bg-fond px-2 text-sm outline-none focus:border-or";

function Reglage({ label, children, large }: { label: string; children: React.ReactNode; large?: boolean }) {
  return (
    <label className={cn("block text-sm", large && "sm:col-span-2")}>
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
    </label>
  );
}

function Choix({ valeur, options, onChange }: { valeur: string; options: readonly { valeur: string; libelle: string }[]; onChange: (v: string) => void }) {
  return (
    <select className={classesChampPanneau} value={valeur} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.valeur} value={o.valeur}>
          {o.libelle}
        </option>
      ))}
    </select>
  );
}

const classesBoutonPanneau = "inline-flex h-9 items-center gap-1 border px-3 text-sm font-semibold";

/**
 * Réglages du bloc sélectionné : image (clic sur l'image), sinon colonnes ou encadré (curseur à l'intérieur).
 * Pas de focus() lors des réglages : la saisie reste dans le champ, le bloc reste sélectionné.
 */
function PanneauReglages({ editor }: { editor: Editor }) {
  const etat = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      if (ed.isActive("image")) {
        const a = ed.getAttributes("image");
        return {
          type: "image" as const,
          alt: String(a.alt ?? ""),
          legende: String(a.title ?? ""),
          credit: String(a.credit ?? ""),
          taille: lireTaille(a.taille),
          alignement: lireAlignement(a.alignement),
          format: lireFormat(a.format),
          point: lirePoint(a.point),
        };
      }
      const colonnes = blocParent(ed, "colonnes");
      if (colonnes) return { type: "colonnes" as const, repartition: lireRepartition(colonnes.node.attrs.repartition) };
      const encadre = blocParent(ed, "encadre");
      if (encadre) return { type: "encadre" as const, style: lireStyleEncadre(encadre.node.attrs.style) };
      return null;
    },
  });

  if (!etat) {
    return (
      <p className="border-b border-ligne bg-fond-2/60 px-3 py-1.5 text-xs text-texte-doux">
        Astuce : cliquez sur une image pour régler sa taille, son placement et son cadrage ; placez le curseur dans des colonnes ou un encadré pour les modifier.
      </p>
    );
  }

  if (etat.type === "image") {
    const maj = (attrs: Record<string, string | null>) => editor.chain().updateAttributes("image", attrs).run();
    return (
      <div className="grid gap-3 border-b border-or/50 bg-or-clair/40 px-3 py-3 sm:grid-cols-2 lg:grid-cols-4">
        <Reglage label="Taille">
          <Choix valeur={etat.taille} options={TAILLES_IMAGE} onChange={(v) => maj({ taille: v })} />
        </Reglage>
        <Reglage label="Placement">
          <Choix valeur={etat.alignement} options={ALIGNEMENTS_IMAGE} onChange={(v) => maj({ alignement: v, ...(v !== "centre" && etat.taille === "pleine" ? { taille: "petite" } : {}) })} />
        </Reglage>
        <Reglage label="Cadrage">
          <Choix valeur={etat.format} options={FORMATS_IMAGE} onChange={(v) => maj({ format: v })} />
        </Reglage>
        <Reglage label="Partie gardée au recadrage">
          <Choix valeur={etat.point} options={POINTS_IMAGE} onChange={(v) => maj({ point: v })} />
        </Reglage>
        <Reglage label="Légende (sous l'image)" large>
          <input
            id="legende-image"
            className={classesChampPanneau}
            value={etat.legende}
            maxLength={300}
            placeholder="Ex. : Remise des prix à Libreville, décembre 2025."
            onChange={(ev) => maj({ title: ev.target.value || null })}
          />
        </Reglage>
        <Reglage label="Crédit photo">
          <input className={classesChampPanneau} value={etat.credit} maxLength={120} placeholder="Ex. : Studio Akanda" onChange={(ev) => maj({ credit: ev.target.value || null })} />
        </Reglage>
        <Reglage label="Texte alternatif (lecteurs d'écran)">
          <input className={classesChampPanneau} value={etat.alt} maxLength={300} placeholder="Ce que montre l'image" onChange={(ev) => maj({ alt: ev.target.value })} />
        </Reglage>
        <div className="flex items-end sm:col-span-2 lg:col-span-4">
          <button type="button" onClick={() => editor.chain().focus().deleteSelection().run()} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
            <Trash2 className="size-4" aria-hidden /> Retirer l&apos;image
          </button>
        </div>
      </div>
    );
  }

  const nom = etat.type;
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-or/50 bg-or-clair/40 px-3 py-3">
      {etat.type === "colonnes" ? (
        <Reglage label="Colonnes (empilées sur téléphone)">
          <Choix valeur={etat.repartition} options={REPARTITIONS_COLONNES} onChange={(v) => changerRepartition(editor, v as RepartitionColonnes)} />
        </Reglage>
      ) : (
        <Reglage label="Style de l'encadré">
          <Choix valeur={etat.style} options={STYLES_ENCADRE} onChange={(v) => changerStyleEncadre(editor, v as StyleEncadre)} />
        </Reglage>
      )}
      <button type="button" onClick={() => paragrapheApres(editor, nom)} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
        <CornerDownLeft className="size-4" aria-hidden /> Paragraphe après le bloc
      </button>
      <button type="button" onClick={() => supprimerBloc(editor, nom)} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
        <Trash2 className="size-4" aria-hidden /> Supprimer {nom === "colonnes" ? "les colonnes" : "l'encadré"}
      </button>
    </div>
  );
}

/** Nombre de blocs « Publicité » placés et rappel de la règle des transitions. */
function BilanPubs({ editor }: { editor: Editor }) {
  const places = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      let n = 0;
      ed.state.doc.forEach((b) => {
        if (b.type.name === "encartPub") n += 1;
      });
      return n;
    },
  });
  const auto = Math.max(0, TRANSITIONS_MINIMUM - places);
  return (
    <p className="flex items-center gap-2 border-t border-ligne bg-fond-2/60 px-3 py-1.5 text-xs text-texte-doux">
      <Megaphone className="size-3.5 shrink-0 text-or-fonce" aria-hidden />
      <span>
        <strong className="text-encre">{places}</strong> publicité{places > 1 ? "s" : ""} placée{places > 1 ? "s" : ""} dans le texte
        {auto > 0
          ? ` · ${auto} autre${auto > 1 ? "s" : ""} ajoutée${auto > 1 ? "s" : ""} automatiquement (minimum ${TRANSITIONS_MINIMUM} par article).`
          : " · aucune ajoutée automatiquement."}{" "}
        Bouton <Megaphone className="inline size-3" aria-label="Publicité" /> de la barre d&apos;outils pour en insérer une à l&apos;endroit du curseur.
      </span>
    </p>
  );
}

/** Largeur d'aperçu : celle de l'écran (marges de l'éditeur = marges du site, px-6). */
const APERCUS = [
  { valeur: "ordinateur", libelle: "Ordinateur", largeur: null, Icone: Monitor },
  { valeur: "tablette", libelle: "Tablette", largeur: 768, Icone: Tablet },
  { valeur: "telephone", libelle: "Téléphone", largeur: 375, Icone: Smartphone },
] as const;
type Apercu = (typeof APERCUS)[number]["valeur"];

function BarreApercu({ apercu, onChange }: { apercu: Apercu; onChange: (a: Apercu) => void }) {
  return (
    <div className="flex items-center justify-end gap-1 border-b border-ligne bg-fond-2/60 px-2 py-1 text-xs text-texte-doux">
      <span className="mr-1">Aperçu de la mise en page :</span>
      {APERCUS.map(({ valeur, libelle, Icone }) => (
        <button
          key={valeur}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(valeur)}
          aria-pressed={apercu === valeur}
          title={libelle}
          className={cn("inline-flex h-7 items-center gap-1 px-2", apercu === valeur ? "bg-noir text-or" : "hover:bg-fond")}
        >
          <Icone className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">{libelle}</span>
        </button>
      ))}
    </div>
  );
}

export function EditeurRiche({
  initial,
  onChange,
  medias,
  campagnes,
}: {
  initial: TiptapDoc;
  onChange: (doc: TiptapDoc) => void;
  medias: MediaLeger[];
  /** Campagnes de transition (ART-02) proposées dans les blocs « Publicité ». Sans elles, pas d'insertion de pub. */
  campagnes?: CampagneTransition[];
}) {
  const pubs = campagnes !== undefined;
  const [apercu, setApercu] = useState<Apercu>("ordinateur");
  const largeur = APERCUS.find((a) => a.valeur === apercu)?.largeur ?? null;
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener nofollow" } },
      }),
      ...BLOCS_MISE_EN_PAGE,
      DeplacementBlocs,
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
      // Toujours chargé : un bloc « Publicité » déjà présent n'est jamais perdu (traductions comprises).
      EncartPub.configure({ campagnes: campagnes ?? [] }),
      Placeholder.configure({ placeholder: "Rédigez votre article… Utilisez les intertitres pour structurer la lecture." }),
    ],
    content: initial,
    editorProps: { attributes: { class: "corps-article sans-lettrine px-6 py-5", "aria-label": "Contenu de l'article" } },
    onUpdate: ({ editor: ed }) => onChange(ed.getJSON() as TiptapDoc),
  });
  return (
    <div className="editeur border border-ligne bg-fond focus-within:border-or">
      {editor ? (
        <>
          <BarreOutils editor={editor} medias={medias} pubs={pubs} />
          <PanneauReglages editor={editor} />
          <BarreApercu apercu={apercu} onChange={setApercu} />
        </>
      ) : (
        <div className="h-11 border-b border-ligne" />
      )}
      {/* Aperçu tablette ou téléphone : l'éditeur prend la largeur de la colonne de texte de cet écran ; les
          blocs (colonnes, images placées, encadrés) s'adaptent à cette largeur comme sur le site. */}
      <div className={cn(largeur && "bg-fond-2 px-2 py-4")}>
        <div className={cn(largeur && "mx-auto border border-ligne bg-fond shadow-sm")} style={largeur ? { maxWidth: largeur } : undefined}>
          <EditorContent editor={editor} />
        </div>
      </div>
      {editor && pubs && <BilanPubs editor={editor} />}
    </div>
  );
}
