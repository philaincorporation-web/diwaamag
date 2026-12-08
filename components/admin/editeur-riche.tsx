"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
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
  Maximize2,
  LayoutTemplate,
  Minimize2,
  SlidersHorizontal,
  SquareDashed,
  Ungroup,
} from "lucide-react";
import { TRANSITIONS_MINIMUM } from "@/lib/plan-encarts";
import { TransitionsAuto } from "@/components/admin/transitions-auto";
import { ConsignesModele } from "@/components/admin/consignes-modele";
import { AppliquerModele } from "@/components/admin/appliquer-modele";
import { DialogueModele, useBibliotheque, type DemandeEnregistrement } from "@/components/admin/bibliotheque-modeles";
import { MenuBloc as MenuActionsBloc, PanneauStructure, niveauxAuPoint, type EtatMenu } from "@/components/admin/navigateur-structure";
import { META_IDS, StructureBlocs } from "@/components/admin/structure-blocs";
import { InsereurBlocs, PanneauElements, PanneauPublicites, TYPE_GLISSER, positionDepot, useCatalogue, type ElementBloc } from "@/components/admin/panneau-elements";
import type { TiptapDoc, TiptapNode } from "@/lib/content";
import { SelecteurMedia, type MediaLeger } from "@/components/admin/mediatheque";
import { EncartPub, type CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { Collage } from "@/components/admin/collage-editeur";
import { cn } from "@/lib/cn";
import { sourceAutorisee } from "@/lib/image-studio/adresses";
import { BoutonRetoucher } from "@/components/admin/image-studio/modale";
import { positionImageSelectionnee, remplacerImageBloc } from "@/components/admin/image-studio/remplacer-bloc";
import { Choix, Reglage, classesBoutonPanneau, classesChampPanneau } from "@/components/admin/controles-panneau";
import { PanneauProprietes } from "@/components/admin/panneau-proprietes";
import { cssAppareils } from "@/lib/appareils";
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
  changerSection,
  retirerSection,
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
  REGLAGES_TEXTE,
  lireReglageTexte,
  type RepartitionColonnes,
  type StyleEncadre,
  FONDS_SECTION,
  LARGEURS_SECTION,
  ESPACEMENTS_SECTION,
  HAUTEURS_ESPACEUR,
  lireFondSection,
  lireLargeurSection,
  lireEspacementSection,
  lireHauteurEspaceur,
} from "@/lib/blocs";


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

function BarreOutils({ editor, medias, pubs, pleinEcran }: { editor: Editor; medias: MediaLeger[]; pubs: boolean; pleinEcran: boolean }) {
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
    <div className={cn("sticky z-10 flex flex-wrap items-center gap-0.5 border-b border-ligne bg-fond p-1", pleinEcran ? "top-0" : "top-14 lg:top-0")}>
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


/**
 * Réglages du bloc sélectionné : image (clic sur l'image), sinon colonnes ou encadré (curseur à l'intérieur).
 * Pas de focus() lors des réglages : la saisie reste dans le champ, le bloc reste sélectionné.
 */
function PanneauReglages({ editor, vertical }: { editor: Editor; vertical?: boolean }) {
  // Bloc image dont le studio est ouvert (position notée à l'ouverture).
  const blocRetouche = useRef<number | null>(null);
  const etat = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      if (ed.isActive("image")) {
        const a = ed.getAttributes("image");
        return {
          type: "image" as const,
          src: String(a.src ?? ""),
          alt: String(a.alt ?? ""),
          legende: String(a.title ?? ""),
          credit: String(a.credit ?? ""),
          taille: lireTaille(a.taille),
          alignement: lireAlignement(a.alignement),
          format: lireFormat(a.format),
          point: lirePoint(a.point),
        };
      }
      if (ed.isActive("espaceur")) return { type: "espaceur" as const, hauteur: lireHauteurEspaceur(ed.getAttributes("espaceur").hauteur) };
      const colonnes = blocParent(ed, "colonnes");
      if (colonnes) return { type: "colonnes" as const, repartition: lireRepartition(colonnes.node.attrs.repartition) };
      const encadre = blocParent(ed, "encadre");
      if (encadre) return { type: "encadre" as const, style: lireStyleEncadre(encadre.node.attrs.style) };
      // Dans une section : ses réglages s'affichent dans ReglagesSection, pas d'astuce ici.
      if (blocParent(ed, "section")) return { type: "section" as const };
      return null;
    },
  });

  if (etat?.type === "section") return null;
  if (etat?.type === "espaceur") {
    return (
      <div className={cn("flex gap-3", vertical ? "flex-col items-stretch p-4" : "flex-wrap items-end border-b border-or/50 bg-or-clair/40 px-3 py-3")}>
        <Reglage label="Hauteur de l'espaceur">
          <Choix valeur={etat.hauteur} options={HAUTEURS_ESPACEUR} onChange={(v) => editor.chain().updateAttributes("espaceur", { hauteur: v }).run()} />
        </Reglage>
        <button type="button" onClick={() => editor.chain().focus().deleteSelection().run()} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
          <Trash2 className="size-4" aria-hidden /> Retirer l&apos;espaceur
        </button>
      </div>
    );
  }

  if (!etat) {
    if (vertical) {
      return (
        <div className="p-4 text-sm text-texte-doux">
          <SlidersHorizontal className="mb-2 size-5 text-or-fonce" aria-hidden />
          Cliquez sur une image ou un espaceur, ou placez le curseur dans une section, des colonnes ou un encadré : ses réglages s&apos;affichent ici.
        </div>
      );
    }
    return (
      <p className="border-b border-ligne bg-fond-2/60 px-3 py-1.5 text-xs text-texte-doux">
        Astuce : cliquez sur une image pour régler sa taille, son placement et son cadrage ; placez le curseur dans des colonnes ou un encadré pour les modifier.
      </p>
    );
  }

  if (etat.type === "image") {
    const maj = (attrs: Record<string, string | null>) => editor.chain().updateAttributes("image", attrs).run();
    return (
      <div className={cn("grid gap-3", vertical ? "p-4" : "border-b border-or/50 bg-or-clair/40 px-3 py-3 sm:grid-cols-2 lg:grid-cols-4")}>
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
        <div className={cn("flex flex-wrap items-end gap-2", !vertical && "sm:col-span-2 lg:col-span-4")}>
          {sourceAutorisee(etat.src) && (
            <BoutonRetoucher
              url={etat.src}
              alt={etat.alt}
              libelle="Utiliser dans ce bloc"
              className={cn(classesBoutonPanneau, "border-or bg-fond text-encre hover:bg-or")}
              onOuvrir={() => {
                blocRetouche.current = positionImageSelectionnee(editor);
              }}
              onUtiliser={(i) => {
                if (!remplacerImageBloc(editor, blocRetouche.current, etat.src, i)) alert("Ce bloc image n'existe plus dans l'article : la nouvelle version reste disponible dans la médiathèque.");
              }}
            />
          )}
          <button type="button" onClick={() => editor.chain().focus().deleteSelection().run()} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
            <Trash2 className="size-4" aria-hidden /> Retirer l&apos;image
          </button>
        </div>
      </div>
    );
  }

  const nom = etat.type;
  return (
    <div className={cn("flex gap-3", vertical ? "flex-col items-stretch p-4" : "flex-wrap items-end border-b border-or/50 bg-or-clair/40 px-3 py-3")}>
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

/** Réglages de la section qui contient le curseur : nom (plan de l'article), fond, largeur, espacement. */
function ReglagesSection({ editor, vertical }: { editor: Editor; vertical?: boolean }) {
  const etat = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const s = blocParent(ed, "section");
      if (!s) return null;
      return {
        nom: String(s.node.attrs.nom ?? ""),
        fond: lireFondSection(s.node.attrs.fond),
        largeur: lireLargeurSection(s.node.attrs.largeur),
        espacement: lireEspacementSection(s.node.attrs.espacement),
      };
    },
  });
  if (!etat) return null;
  return (
    <div className={cn("grid gap-3", vertical ? "border-t border-ligne p-4" : "border-b border-or/50 bg-or-clair/40 px-3 py-3 sm:grid-cols-2 lg:grid-cols-4")}>
      {vertical && (
        <p className="flex items-center gap-1.5 font-titre text-xs uppercase tracking-[0.14em] text-or-fonce">
          <SquareDashed className="size-3.5" aria-hidden /> Section{etat.nom ? ` · ${etat.nom}` : ""}
        </p>
      )}
      <Reglage label="Nom (plan de l'article)">
        <input
          className={classesChampPanneau}
          value={etat.nom}
          maxLength={60}
          placeholder="Ex. : Témoignages"
          onChange={(ev) => changerSection(editor, { nom: ev.target.value || null })}
          onKeyDown={(ev) => ev.key === "Enter" && ev.preventDefault()}
        />
      </Reglage>
      <Reglage label="Fond">
        <Choix valeur={etat.fond} options={FONDS_SECTION} onChange={(v) => changerSection(editor, { fond: v })} />
      </Reglage>
      <Reglage label="Largeur du contenu">
        <Choix valeur={etat.largeur} options={LARGEURS_SECTION} onChange={(v) => changerSection(editor, { largeur: v })} />
      </Reglage>
      <Reglage label="Espacement">
        <Choix valeur={etat.espacement} options={ESPACEMENTS_SECTION} onChange={(v) => changerSection(editor, { espacement: v })} />
      </Reglage>
      <div className={cn("flex flex-wrap gap-2", !vertical && "sm:col-span-2 lg:col-span-4")}>
        <button type="button" onClick={() => paragrapheApres(editor, "section")} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")}>
          <CornerDownLeft className="size-4" aria-hidden /> Paragraphe après la section
        </button>
        <button type="button" onClick={() => retirerSection(editor)} className={cn(classesBoutonPanneau, "border-ligne bg-fond hover:border-or")} title="Le contenu reste à sa place, seul le regroupement disparaît">
          <Ungroup className="size-4" aria-hidden /> Retirer la section
        </button>
        <button type="button" onClick={() => supprimerBloc(editor, "section")} className={cn(classesBoutonPanneau, "border-danger/30 bg-fond text-danger hover:bg-danger hover:text-white")}>
          <Trash2 className="size-4" aria-hidden /> Supprimer avec son contenu
        </button>
      </div>
    </div>
  );
}


/**
 * Taille, alignement, style et couleur du paragraphe ou de l'intertitre où se trouve le curseur
 * (tous ceux de la sélection). Gras et italique restent dans la barre d'outils.
 */
function ReglagesTexte({ editor, vertical }: { editor: Editor; vertical?: boolean }) {
  const etat = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const bloc = ed.state.selection.$from.parent;
      const type = bloc.type.name;
      if ((type !== "paragraph" && type !== "heading") || ed.isActive("image")) return null;
      const nom = type === "heading" ? (bloc.attrs.level === 3 ? "Sous-intertitre" : "Intertitre") : "Paragraphe";
      return {
        type,
        nom,
        valeurs: Object.fromEntries(REGLAGES_TEXTE.map((x) => [x.attribut, lireReglageTexte(x.options, bloc.attrs[x.attribut]) ?? x.options[0].valeur])),
      };
    },
  });
  if (!etat) return null;
  return (
    <div className={cn("grid gap-3", vertical ? "border-t border-ligne p-4" : "border-b border-ligne bg-fond-2/60 px-3 py-2 sm:grid-cols-2 lg:grid-cols-4")}>
      {vertical && <p className="font-titre text-xs uppercase tracking-[0.14em] text-or-fonce">Texte · {etat.nom}</p>}
      {REGLAGES_TEXTE.map((x) => (
        <Reglage key={x.attribut} label={x.libelle}>
          <Choix
            valeur={etat.valeurs[x.attribut]}
            options={x.options}
            onChange={(v) => editor.chain().updateAttributes(etat.type, { [x.attribut]: v === x.options[0].valeur ? null : v }).run()}
          />
        </Reglage>
      ))}
    </div>
  );
}

/** Nombre de blocs « Publicité » placés et rappel de la règle des transitions. */
function BilanPubs({ editor }: { editor: Editor }) {
  const places = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      let n = 0;
      ed.state.doc.descendants((b) => {
        if (b.type.name === "encartPub") n += 1;
        return b.type.name === "section";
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
          ? ` · ${auto} autre${auto > 1 ? "s" : ""} ajoutée${auto > 1 ? "s" : ""} automatiquement (minimum ${TRANSITIONS_MINIMUM} par article), en gris pointillé dans le texte.`
          : " · aucune ajoutée automatiquement."}{" "}
        Bouton <Megaphone className="inline size-3" aria-label="Publicité" /> de la barre d&apos;outils pour en insérer une à l&apos;endroit du curseur.
      </span>
    </p>
  );
}

/** Largeur d'aperçu : celle de l'écran (marges de l'éditeur = marges du site, px-6). */
const CSS_APPAREILS_EDITEUR = cssAppareils("editeur");

const APERCUS = [
  { valeur: "ordinateur", libelle: "Ordinateur", largeur: null, Icone: Monitor },
  { valeur: "tablette", libelle: "Tablette", largeur: 768, Icone: Tablet },
  { valeur: "telephone", libelle: "Téléphone", largeur: 375, Icone: Smartphone },
] as const;
type Apercu = (typeof APERCUS)[number]["valeur"];

function ChoixApercu({ apercu, onChange }: { apercu: Apercu; onChange: (a: Apercu) => void }) {
  return (
    <>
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
    </>
  );
}

function BarreApercu({ apercu, onChange, onPleinEcran, onModele }: { apercu: Apercu; onChange: (a: Apercu) => void; onPleinEcran: () => void; onModele: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1 border-b border-ligne bg-fond-2/60 px-2 py-1 text-xs text-texte-doux">
      <button
        type="button"
        onClick={onPleinEcran}
        className="inline-flex h-7 items-center gap-1.5 bg-noir px-2.5 font-semibold text-or hover:bg-noir/85"
      >
        <Maximize2 className="size-3.5" aria-hidden /> Mise en page plein écran
      </button>
      <button type="button" onClick={onModele} className="mr-auto inline-flex h-7 items-center gap-1.5 border border-ligne bg-fond px-2.5 font-semibold text-encre hover:border-or">
        <LayoutTemplate className="size-3.5 text-or-fonce" aria-hidden /> Appliquer un modèle
      </button>
      <span className="mr-1">Aperçu :</span>
      <ChoixApercu apercu={apercu} onChange={onChange} />
    </div>
  );
}

export function EditeurRiche({
  initial,
  onChange,
  medias,
  campagnes,
  titre,
  actions,
  retour,
}: {
  initial: TiptapDoc;
  onChange: (doc: TiptapDoc) => void;
  medias: MediaLeger[];
  /** Campagnes de transition (ART-02) proposées dans les blocs « Publicité ». Sans elles, pas d'insertion de pub. */
  campagnes?: CampagneTransition[];
  /** Titre de l'article, rappelé dans la barre du plein écran. */
  titre?: string;
  /** Boutons du formulaire (enregistrer, publier) repris dans la barre du plein écran. */
  actions?: React.ReactNode;
  /** Message du dernier enregistrement, affiché sous la barre du plein écran (le formulaire est masqué derrière). */
  retour?: React.ReactNode;
}) {
  const pubs = campagnes !== undefined;
  const [apercu, setApercu] = useState<Apercu>("ordinateur");
  const [pleinEcran, setPleinEcran] = useState(false);
  const [onglet, setOnglet] = useState<"elements" | "pubs" | "structure">("elements");
  // Image à choisir dans la bibliothèque, puis à insérer à cette position (null : au curseur).
  const [image, setImage] = useState<{ pos: number | null } | null>(null);
  // Menu du clic droit sur un bloc de l'article.
  const [menu, setMenu] = useState<EtatMenu | null>(null);
  const catalogue = useCatalogue(pubs);
  const bibliotheque = useBibliotheque();
  // Catalogue et modèles enregistrés de la bibliothèque partagée (les archivés ne s'insèrent que depuis le panneau).
  const tousElements = useMemo(() => [...catalogue, ...bibliotheque.elements], [catalogue, bibliotheque.elements]);
  const elements = useMemo(() => tousElements.filter((e) => !e.modele?.archive), [tousElements]);
  // « Enregistrer comme modèle » en cours (bloc, section ou article entier).
  const [demandeModele, setDemandeModele] = useState<DemandeEnregistrement | null>(null);
  // Fenêtre « Appliquer un modèle » ouverte.
  const [appliquer, setAppliquer] = useState(false);
  const modelesArticle = useMemo(() => bibliotheque.modeles.filter((m) => m.categorie === "ARTICLE" && !m.archive), [bibliotheque.modeles]);
  const zone = useRef<HTMLDivElement>(null);
  const depot = useRef<((id: string, view: Parameters<typeof positionDepot>[0], pos: number, y: number) => void) | null>(null);
  const largeur = APERCUS.find((a) => a.valeur === apercu)?.largeur ?? (pleinEcran ? 760 : null);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // Remplacé par DocumentArticle (BLOCS_MISE_EN_PAGE) : l'article admet aussi des sections.
        document: false,
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener nofollow" } },
      }),
      ...BLOCS_MISE_EN_PAGE,
      StructureBlocs,
      DeplacementBlocs,
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
      // Toujours chargé : un bloc « Publicité » déjà présent n'est jamais perdu (traductions comprises).
      EncartPub.configure({ campagnes: campagnes ?? [] }),
      Collage.configure({ medias }),
      TransitionsAuto.configure({ minimum: pubs ? TRANSITIONS_MINIMUM : 0 }),
      ConsignesModele,
      Placeholder.configure({ placeholder: "Rédigez votre article… Utilisez les intertitres pour structurer la lecture." }),
    ],
    content: initial,
    editorProps: {
      attributes: { class: "corps-article sans-lettrine px-6 py-5", "aria-label": "Contenu de l'article" },
      // Élément glissé depuis le panneau « Ajouter un élément ».
      // Clic droit : menu des actions du bloc (Maj + clic droit garde le menu du navigateur et son correcteur).
      handleDOMEvents: {
        contextmenu: (view, event) => {
          if (event.shiftKey) return false;
          const niveaux = niveauxAuPoint(view, event.clientX, event.clientY);
          if (!niveaux.length) return false;
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, niveaux });
          return true;
        },
      },
      handleDrop: (view, event) => {
        const id = event.dataTransfer?.getData(TYPE_GLISSER);
        if (!id) return false;
        event.preventDefault();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (coords) depot.current?.(id, view, coords.pos, event.clientY);
        return true;
      },
    },
    onUpdate: ({ editor: ed, transaction }) => {
      // Identifiants de blocs ajoutés au chargement : l'article n'est pas modifié pour autant.
      if (transaction.getMeta(META_IDS)) return;
      onChange(ed.getJSON() as TiptapDoc);
    },
  });

  /**
   * Place un contenu à `pos`, ou sinon sous le bloc du curseur (à la place d'un paragraphe vide), puis met le curseur
   * dans l'élément inséré. Un bloc « racine » placé au curseur sort des colonnes ou de l'encadré.
   */
  const poser = useCallback(
    (contenu: object, pos: number | null, racine?: boolean, section?: boolean, horsEncadre?: boolean) => {
      if (!editor) return;
      let debut: number;
      let fin: number;
      // Une section se place au premier niveau de l'article ; un bloc « racine » sort des colonnes ou de l'encadré.
      const parent =
        pos !== null
          ? null
          : section
            ? blocParent(editor, "section")
            : racine
              ? (blocParent(editor, "colonnes") ?? blocParent(editor, "encadre"))
              : horsEncadre
                ? blocParent(editor, "encadre")
                : null;
      if (pos !== null) {
        // Une section demandée à l'intérieur d'une autre se place juste après celle-ci.
        const $p = editor.state.doc.resolve(pos);
        debut = fin = section && $p.depth > 0 ? $p.after(1) : pos;
      } else if (parent) debut = fin = parent.pos + parent.node.nodeSize;
      else {
        const { selection } = editor.state;
        const $f = selection.$from;
        if (!$f.parent.isTextblock || $f.depth === 0) debut = fin = selection.to;
        else {
          // Bloc de premier niveau du conteneur (article, colonne, encadré) : on ne glisse rien dans une liste ou une citation.
          let d = $f.depth;
          while (d > 1 && !["doc", "section", "colonne", "encadre"].includes($f.node(d - 1).type.name)) d--;
          // Une section se place hors des colonnes et encadrés, au premier niveau.
          if (section) d = 1;
          const vide = d === $f.depth && $f.parent.type.name === "paragraph" && $f.parent.content.size === 0;
          debut = vide ? $f.before(d) : $f.after(d);
          fin = $f.after(d);
        }
      }
      const tailleAvant = editor.state.doc.content.size;
      editor
        .chain()
        .focus()
        .insertContentAt({ from: debut, to: fin }, contenu)
        .command(({ tr }) => {
          // Curseur dans le premier bloc de texte vide de l'élément (le paragraphe sous « À retenir »), sinon à son début.
          const finInsere = Math.min(debut + tr.doc.content.size - tailleAvant + (fin - debut), tr.doc.content.size);
          let cible = Math.min(debut + 1, tr.doc.content.size);
          let trouve = false;
          tr.doc.nodesBetween(debut, finInsere, (n, p) => {
            if (trouve) return false;
            if (n.isTextblock && n.content.size === 0) {
              cible = p + 1;
              trouve = true;
            }
          });
          tr.setSelection(Selection.near(tr.doc.resolve(cible)));
          return true;
        })
        .scrollIntoView()
        .run();
    },
    [editor],
  );

  const { utilise } = bibliotheque;
  const inserer = useCallback(
    (el: ElementBloc, pos: number | null) => {
      utilise(el.id);
      if (el.id === "image") return setImage({ pos });
      if (el.id === "video") {
        const url = prompt("Lien de la vidéo YouTube (dont les interventions de l'avatar AFDY)");
        if (!url) return;
        if (!/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//.test(url.trim())) {
          alert("Ce lien n'est pas une vidéo YouTube.");
          return;
        }
        return poser({ type: "youtube", attrs: { src: url.trim() } }, pos, true);
      }
      if (el.contenu) poser(el.contenu(), pos, el.racine, el.section, el.horsEncadre);
    },
    [poser, utilise],
  );

  const insererPub = useCallback(
    (publicite: string | null, pos: number | null) => poser({ type: "encartPub", attrs: { publicite } }, pos, true),
    [poser],
  );

  useEffect(() => {
    depot.current = (id, view, pos, y) => {
      if (id.startsWith("pub:")) {
        const publicite = id.slice(4);
        return insererPub(publicite === "auto" ? null : publicite, positionDepot(view, pos, y, true));
      }
      const el = tousElements.find((e) => e.id === id);
      if (el) inserer(el, positionDepot(view, pos, y, !!el.racine || el.id === "image", el.section, el.horsEncadre));
    };
  }, [tousElements, inserer, insererPub]);

  /** Bloc (ou section) à la position `pos`, proposé à l'enregistrement dans la bibliothèque. */
  const enregistrerBloc = useCallback(
    (pos: number) => {
      const noeud = editor?.state.doc.nodeAt(pos);
      if (!noeud || noeud.type.name === "colonne") return;
      const json = noeud.toJSON() as TiptapNode;
      const section = noeud.type.name === "section";
      const extrait = noeud.textContent.trim().slice(0, 50);
      setDemandeModele({ categorie: section ? "SECTION" : "PRESET", blocs: [json], nomPropose: (section && noeud.attrs.nom ? String(noeud.attrs.nom) : extrait) || "" });
    },
    [editor],
  );
  const enregistrerArticle = useCallback(() => {
    if (!editor) return;
    setDemandeModele({ categorie: "ARTICLE", blocs: (editor.getJSON().content ?? []) as TiptapNode[], nomPropose: titre?.trim().slice(0, 80) ?? "" });
  }, [editor, titre]);

  // « Voir le bloc dans l'éditeur » (contrôle multi-écrans) : ?bloc=3 ou ?bloc=3.2 sélectionne ce bloc à l'ouverture.
  const blocDemande = useRef(false);
  useEffect(() => {
    if (!editor || blocDemande.current) return;
    blocDemande.current = true;
    const repere = new URLSearchParams(window.location.search).get("bloc");
    const m = repere?.match(/^(\d{1,4})(?:\.(\d{1,4}))?$/);
    if (!m) return;
    const doc = editor.state.doc;
    const [a, b] = [Number(m[1]), m[2] === undefined ? null : Number(m[2])];
    if (a >= doc.childCount) return;
    let pos = 0;
    for (let i = 0; i < a; i++) pos += doc.child(i).nodeSize;
    if (b !== null) {
      const section = doc.child(a);
      if (b >= section.childCount) return;
      pos += 1;
      for (let k = 0; k < b; k++) pos += section.child(k).nodeSize;
    }
    editor.commands.setNodeSelection(pos);
    const el = editor.view.nodeDOM(pos);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center" });
      el.animate([{ outline: "3px solid var(--danger)", outlineOffset: "4px" }, { outline: "3px solid transparent", outlineOffset: "4px" }], { duration: 2400 });
    }
  }, [editor]);

  // Plein écran : la page derrière ne défile plus ; Échap en sort (sauf si une fenêtre est ouverte).
  useEffect(() => {
    if (!pleinEcran) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const clavier = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog]")) setPleinEcran(false);
    };
    document.addEventListener("keydown", clavier);
    return () => {
      document.body.style.overflow = avant;
      document.removeEventListener("keydown", clavier);
    };
  }, [pleinEcran]);

  return (
    <div data-apercu={apercu} className={cn("editeur bg-fond", pleinEcran ? "fixed inset-0 z-50 flex flex-col" : "border border-ligne focus-within:border-or")}>
      {/* Réglages par appareil : l'aperçu Tablette / Téléphone les applique (sans attendre un vrai petit écran). */}
      <style href="diwa-reglages-appareils-editeur" precedence="medium">
        {CSS_APPAREILS_EDITEUR}
      </style>
      {pleinEcran && (
        <div className="flex flex-wrap items-center gap-2 border-b border-ligne bg-fond px-3 py-2">
          <div className="mr-auto min-w-0">
            <p className="font-titre text-xs uppercase tracking-[0.14em] text-or-fonce">Mise en page</p>
            <p className="max-w-[40ch] truncate text-sm font-semibold">{titre?.trim() || "Article sans titre"}</p>
          </div>
          <div className="flex items-center gap-1 text-xs">
            <ChoixApercu apercu={apercu} onChange={setApercu} />
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          <button
            type="button"
            onClick={() => setPleinEcran(false)}
            className="inline-flex h-9 items-center gap-1.5 border border-ligne px-3 text-sm font-semibold hover:border-or"
          >
            <Minimize2 className="size-4" aria-hidden /> Quitter le plein écran
          </button>
        </div>
      )}
      {pleinEcran && retour}
      {menu && editor && <MenuActionsBloc key={`${menu.x}-${menu.y}`} editor={editor} menu={menu} onFermer={() => setMenu(null)} onEnregistrer={enregistrerBloc} />}
      {appliquer && editor && <AppliquerModele editor={editor} enregistres={modelesArticle} onFermer={() => setAppliquer(false)} />}
      {demandeModele && <DialogueModele demande={demandeModele} onFermer={() => setDemandeModele(null)} onEnregistre={bibliotheque.ajouter} />}
      <div className={cn(pleinEcran && "flex min-h-0 flex-1")}>
        {pleinEcran && editor && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-r border-ligne bg-fond md:block" aria-label="Ajouter un élément">
            <div className="sticky top-0 z-10 grid grid-cols-3 border-b border-ligne bg-fond text-xs font-semibold" role="tablist">
              {(
                [
                  ["elements", "Éléments"],
                  ["pubs", "Publicités"],
                  ["structure", "Structure"],
                ] as const
              )
                .filter(([v]) => pubs || v !== "pubs")
                .map(([v, libelle]) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={onglet === v}
                    onClick={() => setOnglet(v)}
                    className={cn("h-10 border-b-2", onglet === v ? "border-or text-encre" : "border-transparent text-texte-doux hover:text-encre")}
                  >
                    {libelle}
                  </button>
                ))}
            </div>
            {onglet === "elements" && (
              <PanneauElements
                elements={tousElements}
                favoris={bibliotheque.favoris}
                recents={bibliotheque.recents}
                erreur={bibliotheque.erreur}
                onInserer={(el) => inserer(el, null)}
                onFavori={bibliotheque.favori}
                onGerer={(el, action) => el.modele && void bibliotheque.gerer(el.modele, action)}
                onEnregistrerArticle={enregistrerArticle}
                onAppliquerModele={() => setAppliquer(true)}
              />
            )}
            {onglet === "pubs" && pubs && (
              <PanneauPublicites editor={editor} campagnes={campagnes ?? []} minimum={TRANSITIONS_MINIMUM} onInserer={(pub) => insererPub(pub, null)} />
            )}
            {onglet === "structure" && <PanneauStructure editor={editor} minimum={pubs ? TRANSITIONS_MINIMUM : 0} campagnes={campagnes ?? []} onEnregistrer={enregistrerBloc} />}
          </aside>
        )}
        <div className={cn(pleinEcran && "min-w-0 flex-1 overflow-y-auto bg-fond-2")}>
          {editor ? (
            <>
              <BarreOutils editor={editor} medias={medias} pubs={pubs} pleinEcran={pleinEcran} />
              {!pleinEcran && <PanneauReglages editor={editor} />}
              {!pleinEcran && <ReglagesSection editor={editor} />}
              {!pleinEcran && <ReglagesTexte editor={editor} />}
              {!pleinEcran && <BarreApercu apercu={apercu} onChange={setApercu} onPleinEcran={() => setPleinEcran(true)} onModele={() => setAppliquer(true)} />}
            </>
          ) : (
            <div className="h-11 border-b border-ligne" />
          )}
          {/* Aperçu tablette ou téléphone : l'éditeur prend la largeur de la colonne de texte de cet écran ; les
              blocs (colonnes, images placées, encadrés) s'adaptent à cette largeur comme sur le site. */}
          <div className={cn(largeur && "bg-fond-2 px-2 py-4", pleinEcran && "py-8")}>
            <div
              ref={zone}
              className={cn("relative", largeur && "mx-auto border border-ligne bg-fond shadow-sm")}
              style={largeur ? { maxWidth: largeur } : undefined}
            >
              <EditorContent editor={editor} />
              {editor && <InsereurBlocs editor={editor} zone={zone} elements={elements} onInserer={inserer} />}
            </div>
          </div>
          {editor && pubs && <BilanPubs editor={editor} />}
        </div>
        {pleinEcran && editor && (
          <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-ligne bg-fond lg:block" aria-label="Propriétés du bloc">
            <PanneauProprietes editor={editor} apercu={apercu} onApercu={setApercu} />
          </aside>
        )}
      </div>
      {editor && (
        <SelecteurMedia
          medias={medias}
          ouvert={image !== null}
          onFermer={() => setImage(null)}
          onChoisir={(m) => poser({ type: "image", attrs: { src: m.url, alt: m.texteAlternatif, title: m.legende ?? null } }, image?.pos ?? null)}
        />
      )}
    </div>
  );
}
