"use client";

// Bibliothèque de l'éditeur : modèles enregistrés (presets, sections, modèles d'article) partagés entre rédacteurs,
// éléments favoris et récemment utilisés (propres à chaque compte), fenêtre « Enregistrer comme modèle » et aperçu.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Bookmark, FileText, LayoutTemplate, X } from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import { cn } from "@/lib/cn";
import type { TiptapNode } from "@/lib/content";
import { TexteRiche } from "@/components/site/texte-riche";
import {
  basculerFavori,
  chargerBibliotheque,
  dupliquerModele,
  enregistrerModele,
  modifierModele,
  noterRecent,
  supprimerModele,
  type CategorieModele,
  type ModeleBlocLeger,
  type TypeArticle,
} from "@/lib/actions/modeles-blocs";
import type { ElementBloc } from "@/components/admin/panneau-elements";

export const GROUPES_MODELES: Record<CategorieModele, string> = {
  PRESET: "Mes presets",
  SECTION: "Mes sections",
  ARTICLE: "Mes modèles d'article",
};
const ORDRE: CategorieModele[] = ["PRESET", "SECTION", "ARTICLE"];
const ICONES = { PRESET: Bookmark, SECTION: LayoutTemplate, ARTICLE: FileText } as const;

/** Clé d'un élément dans les favoris et récents : identifiant du catalogue, ou « m:<id> » pour un modèle enregistré. */
export const cleModele = (id: string) => `m:${id}`;

function contient(blocs: TiptapNode[], types: string[]): boolean {
  return blocs.some((b) => types.includes(b.type) || contient(b.content ?? [], types));
}

/** Un modèle enregistré devient un élément du panneau, inséré comme les autres (clic, glisser, bouton « + »). */
export function elementDepuisModele(m: ModeleBlocLeger): ElementBloc {
  const blocs = m.contenu;
  const aSection = blocs.some((b) => b.type === "section");
  return {
    id: cleModele(m.id),
    libelle: m.nom,
    groupe: GROUPES_MODELES[m.categorie],
    Icone: ICONES[m.categorie],
    description: m.description ?? undefined,
    modele: m,
    section: aSection,
    racine: !aSection && contient(blocs, ["colonnes", "encartPub", "youtube"]),
    horsEncadre: contient(blocs, ["encadre"]),
    contenu: () => structuredClone(blocs) as JSONContent[],
  };
}

/** État de la bibliothèque du rédacteur connecté ; les changements sont enregistrés aussitôt (favoris : affichage immédiat). */
export function useBibliotheque() {
  const [modeles, setModeles] = useState<ModeleBlocLeger[]>([]);
  const [favoris, setFavoris] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    chargerBibliotheque()
      .then((b) => {
        if (!actif) return;
        setModeles(b.modeles);
        setFavoris(b.favoris);
        setRecents(b.recents);
      })
      .catch(() => actif && setErreur("Bibliothèque indisponible pour le moment."));
    return () => {
      actif = false;
    };
  }, []);

  const favori = useCallback((cle: string) => {
    setFavoris((f) => (f.includes(cle) ? f.filter((x) => x !== cle) : [...f, cle]));
    basculerFavori(cle)
      .then(setFavoris)
      .catch(() => setErreur("Le favori n'a pas pu être enregistré."));
  }, []);

  const utilise = useCallback((cle: string) => {
    setRecents((r) => [cle, ...r.filter((x) => x !== cle)].slice(0, 8));
    noterRecent(cle).catch(() => {});
  }, []);

  const remplacer = useCallback((m: ModeleBlocLeger) => setModeles((ms) => [...ms.filter((x) => x.id !== m.id), m].sort((a, b) => a.nom.localeCompare(b.nom, "fr"))), []);

  const gerer = useCallback(
    async (m: ModeleBlocLeger, action: "renommer" | "dupliquer" | "archiver" | "supprimer") => {
      setErreur(null);
      if (action === "renommer") {
        const nom = prompt("Nouveau nom du modèle", m.nom)?.trim();
        if (!nom || nom === m.nom) return;
        const description = prompt("Description (facultative)", m.description ?? "") ?? m.description ?? "";
        const r = await modifierModele(m.id, { nom, description });
        return r.ok ? remplacer(r.valeur) : setErreur(r.message);
      }
      if (action === "dupliquer") {
        const r = await dupliquerModele(m.id);
        return r.ok ? remplacer(r.valeur) : setErreur(r.message);
      }
      if (action === "archiver") {
        const r = await modifierModele(m.id, { archive: !m.archive });
        return r.ok ? remplacer(r.valeur) : setErreur(r.message);
      }
      if (!confirm(`Supprimer définitivement le modèle « ${m.nom} » pour tous les rédacteurs ? Les articles où il a été inséré ne changent pas.`)) return;
      const r = await supprimerModele(m.id);
      if (!r.ok) return setErreur(r.message);
      setModeles((ms) => ms.filter((x) => x.id !== m.id));
      setFavoris((f) => f.filter((x) => x !== cleModele(m.id)));
    },
    [remplacer],
  );

  // Groupes dans l'ordre presets, sections, modèles d'article ; par nom dans chaque groupe.
  const elements = useMemo(() => [...modeles].sort((a, b) => ORDRE.indexOf(a.categorie) - ORDRE.indexOf(b.categorie) || a.nom.localeCompare(b.nom, "fr")).map(elementDepuisModele), [modeles]);
  return { modeles, elements, favoris, recents, erreur, favori, utilise, gerer, ajouter: remplacer };
}

export type Bibliotheque = ReturnType<typeof useBibliotheque>;

const TYPES_ARTICLE: { valeur: TypeArticle; libelle: string }[] = [
  { valeur: "ACTUALITE", libelle: "Actualité" },
  { valeur: "INTERVIEW", libelle: "Interview" },
  { valeur: "DOSSIER", libelle: "Dossier" },
  { valeur: "VIDEO", libelle: "Vidéo" },
];

export type DemandeEnregistrement = { categorie: CategorieModele; blocs: TiptapNode[]; nomPropose: string };

/** Fenêtre « Enregistrer comme modèle » : nom, description, (type d'article), avec un aperçu de ce qui sera enregistré. */
export function DialogueModele({ demande, onFermer, onEnregistre }: { demande: DemandeEnregistrement; onFermer: () => void; onEnregistre: (m: ModeleBlocLeger) => void }) {
  const [nom, setNom] = useState(demande.nomPropose);
  const [description, setDescription] = useState("");
  const [typeArticle, setTypeArticle] = useState<TypeArticle>("ACTUALITE");
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const dialogue = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
  }, []);

  // Double clic : un seul enregistrement (l'état « envoi » n'est pas encore à jour au second clic).
  const enCours = useRef(false);
  const valider = async () => {
    if (enCours.current) return;
    enCours.current = true;
    setEnvoi(true);
    setMessage(null);
    const r = await enregistrerModele({ nom, description, categorie: demande.categorie, typeArticle: demande.categorie === "ARTICLE" ? typeArticle : null, contenu: JSON.stringify(demande.blocs) }).catch(() => ({
      ok: false as const,
      message: "Enregistrement impossible : vérifiez la connexion.",
    }));
    setEnvoi(false);
    enCours.current = false;
    if (!r.ok) return setMessage(r.message);
    onEnregistre(r.valeur);
    onFermer();
  };

  const titre = { PRESET: "Enregistrer comme preset", SECTION: "Enregistrer la section", ARTICLE: "Enregistrer l'article comme modèle" }[demande.categorie];
  return createPortal(
    <dialog
      ref={dialogue}
      onClose={onFermer}
      onCancel={onFermer}
      aria-labelledby="titre-dialogue-modele"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] border border-ligne bg-fond p-0 text-encre backdrop:bg-noir/50"
    >
      <div className="flex items-center justify-between border-b border-ligne px-5 py-3">
        <h2 id="titre-dialogue-modele" className="font-titre text-lg">
          {titre}
        </h2>
        <button type="button" aria-label="Fermer" className="p-1 hover:text-or-fonce" onClick={onFermer}>
          <X className="size-5" />
        </button>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-[1fr_14rem]">
        <div className="space-y-3">
          <label className="block text-sm font-semibold">
            Nom
            <input
              autoFocus
              value={nom}
              maxLength={80}
              onChange={(e) => setNom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                void valider();
              }}
              className="mt-1 h-10 w-full border border-ligne bg-fond px-2 font-normal outline-none focus:border-or"
            />
          </label>
          <label className="block text-sm font-semibold">
            Description <span className="font-normal text-texte-doux">(facultative)</span>
            <textarea value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} className="mt-1 h-20 w-full border border-ligne bg-fond px-2 py-1.5 font-normal outline-none focus:border-or" />
          </label>
          {demande.categorie === "ARTICLE" && (
            <label className="block text-sm font-semibold">
              Type d&apos;article proposé
              <select value={typeArticle} onChange={(e) => setTypeArticle(e.target.value as TypeArticle)} className="mt-1 h-10 w-full border border-ligne bg-fond px-2 font-normal outline-none focus:border-or">
                {TYPES_ARTICLE.map((t) => (
                  <option key={t.valeur} value={t.valeur}>
                    {t.libelle}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="text-xs text-texte-doux">Le modèle est partagé avec tous les rédacteurs. Vous seul (ou un super administrateur) pourrez le renommer, l&apos;archiver ou le supprimer.</p>
          {message && (
            <p role="alert" className="text-sm text-danger">
              {message}
            </p>
          )}
        </div>
        <Vignette blocs={demande.blocs} className="h-56 sm:h-full" />
      </div>
      <div className="flex justify-end gap-2 border-t border-ligne px-5 py-3">
        <button type="button" onClick={onFermer} className="h-10 px-4 text-sm font-semibold hover:text-or-fonce">
          Annuler
        </button>
        <button type="button" disabled={envoi || nom.trim().length < 2} onClick={() => void valider()} className="h-10 bg-noir px-4 text-sm font-semibold text-white hover:bg-or hover:text-noir disabled:opacity-40">
          {envoi ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

/** Rendu réduit d'un contenu, tel qu'il paraîtra sur le site (vignette et aperçu des modèles). */
export function Vignette({ blocs, className }: { blocs: TiptapNode[]; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden border border-ligne bg-white", className)} aria-hidden>
      <div className="pointer-events-none absolute left-0 top-0 w-[200%] origin-top-left scale-50 p-4 [container-type:inline-size] [container-name:article]">
        <TexteRiche doc={{ type: "doc", content: blocs }} />
      </div>
    </div>
  );
}

/** Aperçu flottant d'un élément survolé dans le panneau (modèles et sections prédéfinies). */
export function ApercuElement({ element, ancre }: { element: ElementBloc; ancre: DOMRect }) {
  const blocs = useMemo(() => {
    if (!element.contenu) return [];
    const c = element.contenu();
    return (Array.isArray(c) ? c : [c]) as TiptapNode[];
  }, [element]);
  if (!blocs.length) return null;
  const haut = Math.max(8, Math.min(ancre.top, window.innerHeight - 330));
  return createPortal(
    <div role="tooltip" style={{ left: ancre.right + 8, top: haut }} className="fixed z-50 w-80 border border-ligne bg-fond p-3 shadow-xl">
      <p className="font-titre text-sm">{element.libelle}</p>
      {element.description && <p className="mt-0.5 text-xs text-texte-doux">{element.description}</p>}
      {element.modele?.auteur && <p className="mt-0.5 text-[11px] text-texte-doux">Par {element.modele.auteur}</p>}
      <Vignette blocs={blocs} className="mt-2 h-60" />
    </div>,
    document.body,
  );
}

/** Lien vers un autre modèle (page « Nouvel article ») : demande confirmation si le formulaire a des changements non enregistrés. */
export function LienModele(props: React.ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        if (document.querySelector("form[data-modifie]") && !confirm("Changer de modèle remplace le contenu que vous avez saisi et qui n'est pas enregistré. Continuer ?")) e.preventDefault();
      }}
    />
  );
}
