"use client";

// « Appliquer un modèle » dans l'éditeur : choix d'un modèle d'article (fourni ou enregistré), aperçu à la largeur
// d'un ordinateur, d'une tablette ou d'un téléphone, puis application.
// Le texte et les médias déjà présents ne sont jamais perdus sans confirmation : par défaut le modèle s'ajoute après
// (ou avant) le contenu actuel ; « Remplacer » demande une confirmation explicite et reste annulable (Ctrl + Z).

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import type { Node as PmNode } from "@tiptap/pm/model";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { TiptapNode } from "@/lib/content";
import { LIBELLES_TYPE } from "@/lib/format";
import { CATEGORIES_MODELES, MODELES_ARTICLE } from "@/lib/modeles-article";
import type { ModeleBlocLeger } from "@/lib/actions/modeles-blocs";
import { TexteRiche } from "@/components/site/texte-riche";
import { Vignette } from "@/components/admin/bibliotheque-modeles";

type Choix = { id: string; nom: string; description: string; categorie: string; type: keyof typeof LIBELLES_TYPE; auteur: string | null; blocs: () => TiptapNode[] };
type Mode = "apres" | "avant" | "remplacer";

const MES_MODELES = "Mes modèles";
const LARGEURS = [
  { valeur: 760, libelle: "Ordinateur" },
  { valeur: 560, libelle: "Tablette" },
  { valeur: 360, libelle: "Téléphone" },
] as const;

/** Ce que contient l'article actuel : sert à dire ce qu'un remplacement ferait perdre. */
function bilan(doc: PmNode) {
  let paragraphes = 0;
  let images = 0;
  let autres = 0;
  let verrous = 0;
  doc.descendants((n) => {
    if (n.attrs.verrouille) verrous++;
    if (n.type.name === "paragraph" && n.content.size > 0) paragraphes++;
    else if (n.type.name === "image" || n.type.name === "youtube") images++;
    else if (["encadre", "colonnes", "blockquote", "lireAussi", "encartPub", "bulletList", "orderedList"].includes(n.type.name)) autres++;
    return n.type.name !== "image";
  });
  const vide = !doc.textContent.trim() && images === 0 && autres === 0;
  return { paragraphes, images, autres, verrous, vide };
}

const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

export function AppliquerModele({ editor, enregistres, onFermer }: { editor: Editor; enregistres: ModeleBlocLeger[]; onFermer: () => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const choix = useMemo<Choix[]>(
    () => [
      ...MODELES_ARTICLE.map((m) => ({ id: m.id, nom: m.nom, description: m.description, categorie: m.categorie, type: m.type, auteur: null, blocs: () => m.contenu().content })),
      ...enregistres.map((m) => ({
        id: `perso-${m.id}`,
        nom: m.nom,
        description: m.description ?? "Modèle enregistré.",
        categorie: MES_MODELES,
        type: m.typeArticle ?? "ACTUALITE",
        auteur: m.auteur,
        blocs: () => structuredClone(m.contenu),
      })),
    ],
    [enregistres],
  );
  const [categorie, setCategorie] = useState<string>("Tous");
  const [selection, setSelection] = useState<string>(choix[0]?.id ?? "");
  const [largeur, setLargeur] = useState<number>(760);
  const etat = useMemo(() => bilan(editor.state.doc), [editor]);
  const [mode, setMode] = useState<Mode>(etat.vide ? "remplacer" : "apres");
  const [confirme, setConfirme] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
  }, []);

  const categories = ["Tous", ...CATEGORIES_MODELES, ...(enregistres.length ? [MES_MODELES] : [])];
  const visibles = choix.filter((m) => categorie === "Tous" || m.categorie === categorie);
  const modele = choix.find((m) => m.id === selection);
  const blocs = useMemo(() => modele?.blocs() ?? [], [modele]);

  const appliquer = () => {
    if (!modele) return;
    const contenu = modele.blocs();
    const fin = editor.state.doc.content.size;
    const avant = editor.state.doc;
    const chaine = editor.chain().focus();
    if (mode === "remplacer" && !etat.vide) {
      if (!confirme) return setErreur("Cochez la case de confirmation pour remplacer le contenu actuel.");
    }
    if (mode === "remplacer") chaine.insertContentAt({ from: 0, to: fin }, contenu);
    else if (mode === "avant") chaine.insertContentAt(0, contenu);
    else chaine.insertContentAt(fin, contenu);
    chaine.scrollIntoView().run();
    // Un bloc verrouillé bloque la modification (filtre de StructureBlocs) : on le signale au lieu d'échouer sans rien dire.
    if (editor.state.doc.eq(avant)) return setErreur("Le modèle n'a pas pu être appliqué : l'article contient des blocs verrouillés. Déverrouillez-les ou ajoutez le modèle après le texte.");
    onFermer();
  };

  return createPortal(
    <dialog
      ref={dialogue}
      onClose={onFermer}
      onCancel={onFermer}
      aria-labelledby="titre-appliquer-modele"
      className="m-auto h-[min(54rem,calc(100vh-2rem))] w-[min(76rem,calc(100vw-2rem))] max-w-none border border-ligne bg-fond p-0 text-encre backdrop:bg-noir/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-ligne px-5 py-3">
          <h2 id="titre-appliquer-modele" className="font-titre text-lg">
            Appliquer un modèle
          </h2>
          <button type="button" aria-label="Fermer" className="p-1 hover:text-or-fonce" onClick={onFermer}>
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1 border-b border-ligne px-5 py-2" role="tablist" aria-label="Catégories de modèles">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={categorie === c}
              onClick={() => setCategorie(c)}
              className={cn("h-8 border px-3 text-xs font-semibold", categorie === c ? "border-or bg-or-clair" : "border-ligne hover:border-or")}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ul className="grid content-start gap-2 overflow-y-auto p-4 sm:grid-cols-2" aria-label="Modèles">
            {visibles.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={selection === m.id}
                  onClick={() => setSelection(m.id)}
                  className={cn("block w-full border p-2 text-left text-xs transition-colors", selection === m.id ? "border-or bg-or-clair" : "border-ligne hover:border-or")}
                >
                  <Vignette blocs={m.blocs()} className="mb-2 h-24" />
                  <strong className="block text-sm">{m.nom}</strong>
                  <span className="font-titre uppercase tracking-[0.1em] text-or-fonce">{m.categorie} · </span>
                  <span className="text-texte-doux">{m.description}</span>
                  {m.auteur && <span className="mt-1 block text-[11px] text-texte-doux">Enregistré par {m.auteur}</span>}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex min-h-0 flex-col border-t border-ligne md:border-l md:border-t-0">
            <div className="flex flex-wrap items-center gap-1 border-b border-ligne px-4 py-2 text-xs">
              <span className="mr-auto font-semibold">{modele ? `Aperçu : ${modele.nom}` : "Choisissez un modèle"}</span>
              {LARGEURS.map((l) => (
                <button key={l.valeur} type="button" aria-pressed={largeur === l.valeur} onClick={() => setLargeur(l.valeur)} className={cn("h-7 px-2", largeur === l.valeur ? "bg-noir text-or" : "hover:text-or-fonce")}>
                  {l.libelle}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-fond-2 p-3">
              {/* Même largeur de colonne de texte que sur le site : les colonnes s'empilent comme sur cet écran. */}
              <div className="mx-auto border border-ligne bg-fond p-4" style={{ maxWidth: largeur, containerType: "inline-size", containerName: "article" }}>
                {blocs.length > 0 && <TexteRiche doc={{ type: "doc", content: blocs }} />}
              </div>
            </div>
            {modele && <p className="border-t border-ligne px-4 py-1.5 text-[11px] text-texte-doux">Type d&apos;article conseillé : {LIBELLES_TYPE[modele.type]} (à régler dans le formulaire).</p>}
          </div>
        </div>
        <div className="space-y-2 border-t border-ligne px-5 py-3 text-sm">
          {etat.vide ? (
            <p className="text-xs text-texte-doux">L&apos;article est vide : le modèle prend sa place.</p>
          ) : (
            <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
              <legend className="sr-only">Comment appliquer le modèle</legend>
              {(
                [
                  ["apres", "Ajouter après le texte actuel"],
                  ["avant", "Ajouter avant le texte actuel"],
                  ["remplacer", "Remplacer le contenu actuel"],
                ] as const
              ).map(([v, libelle]) => (
                <label key={v} className={cn("flex items-center gap-1.5", v === "remplacer" && "text-danger")}>
                  <input type="radio" name="mode-modele" checked={mode === v} onChange={() => (setMode(v), setConfirme(false), setErreur(null))} /> {libelle}
                </label>
              ))}
            </fieldset>
          )}
          {mode === "remplacer" && !etat.vide && (
            <label className="flex items-start gap-2 border border-danger/40 bg-danger/5 px-3 py-2 text-xs">
              <input type="checkbox" checked={confirme} onChange={(e) => setConfirme(e.target.checked)} className="mt-0.5" />
              <span>
                Je comprends que le contenu actuel sera retiré : {pluriel(etat.paragraphes, "paragraphe")}, {pluriel(etat.images, "image ou vidéo", "images ou vidéos")}
                {etat.autres ? `, ${pluriel(etat.autres, "autre bloc", "autres blocs")}` : ""}. Les images restent dans la médiathèque, et Ctrl + Z annule le remplacement.
                {etat.verrous > 0 && <strong className="block">L&apos;article contient {pluriel(etat.verrous, "bloc verrouillé", "blocs verrouillés")} : déverrouillez-les d&apos;abord.</strong>}
              </span>
            </label>
          )}
          {erreur && (
            <p role="alert" className="text-xs text-danger">
              {erreur}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onFermer} className="h-10 px-4 text-sm font-semibold hover:text-or-fonce">
              Annuler
            </button>
            <button
              type="button"
              disabled={!modele || (mode === "remplacer" && !etat.vide && (!confirme || etat.verrous > 0))}
              onClick={appliquer}
              className={cn("h-10 px-4 text-sm font-semibold disabled:opacity-40", mode === "remplacer" && !etat.vide ? "bg-danger text-white" : "bg-or text-noir hover:bg-or-fonce")}
            >
              {mode === "remplacer" && !etat.vide ? "Remplacer par ce modèle" : "Appliquer"}
            </button>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
