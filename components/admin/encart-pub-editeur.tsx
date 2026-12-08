"use client";
// Bloc « Publicité » de l'éditeur d'article : marque l'emplacement d'une transition publicitaire (ART-02).
// Enregistré dans le contenu sous la forme { type: "encartPub", attrs: { publicite: <id> | null } } :
// null = campagne choisie automatiquement selon la priorité, sinon la campagne imposée par la rédaction.

import { useRef, useState } from "react";
import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type ReactNodeViewProps } from "@tiptap/react";
import { GripVertical, Loader2, Megaphone, Trash2, Upload, X } from "lucide-react";
import { creerPubliciteDepuisEditeur } from "@/lib/actions/publicites";

export type CampagneTransition = { id: string; nom: string; annonceur: string; enLigne: boolean; /** Visuel (image ou vidéo) de la campagne. */ visuel?: string; /** Emplacement d'origine de la campagne (libellé du back-office). */ emplacement?: string };

const VIDEO = /\.(mp4|webm)(\?|#|$)/i;

/** Vignette du visuel d'une campagne (image, ou première image de la vidéo). */
export function VignetteCampagne({ visuel, className }: { visuel?: string; className?: string }) {
  if (!visuel) return <span className={`grid place-items-center bg-fond-2 ${className ?? ""}`}><Megaphone className="size-5 text-or-fonce" aria-hidden /></span>;
  return VIDEO.test(visuel) ? (
    <video src={visuel} muted playsInline preload="metadata" className={`object-cover ${className ?? ""}`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- vignette du back-office, adresse quelconque (médiathèque, /pubs)
    <img src={visuel} alt="" className={`object-cover ${className ?? ""}`} />
  );
}

/** Campagnes regroupées par emplacement d'origine, dans l'ordre reçu. */
function groupes(campagnes: CampagneTransition[]): [string, CampagneTransition[]][] {
  const m = new Map<string, CampagneTransition[]>();
  for (const c of campagnes) {
    const g = c.emplacement ?? "Campagnes";
    m.set(g, [...(m.get(g) ?? []), c]);
  }
  return [...m];
}

const CHAMP = "h-9 w-full border border-ligne bg-fond px-2 text-sm outline-none focus:border-or";

/**
 * Nouvelle publicité depuis l'ordinateur : le visuel est choisi dans l'explorateur de fichiers, envoyé dans la
 * médiathèque, puis une campagne de transition est créée et placée dans ce bloc.
 */
function NouvellePublicite({ onCreee, onFermer }: { onCreee: (c: CampagneTransition) => void; onFermer: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [annonceur, setAnnonceur] = useState("");
  const [lien, setLien] = useState("https://");
  const [alt, setAlt] = useState("");
  const [partout, setPartout] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const choisir = (f: File | null) => {
    setFichier(f);
    setApercu((ancien) => {
      if (ancien) URL.revokeObjectURL(ancien);
      return f ? URL.createObjectURL(f) : null;
    });
  };

  const envoyer = async () => {
    if (!fichier || enCours) return;
    setErreur(null);
    if (annonceur.trim().length < 2) return setErreur("Indiquez l'annonceur.");
    if (!/^https?:\/\/.+\..+/i.test(lien.trim())) return setErreur("Le lien doit être une adresse complète, ex. https://annonceur.ga");
    if (alt.trim().length < 3) return setErreur("Décrivez le visuel (texte alternatif).");
    setEnCours(true);
    const fd = new FormData();
    fd.set("fichier", fichier);
    fd.set("texteAlternatif", alt.trim());
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setEnCours(false);
      return setErreur(data.erreur ?? "L'envoi du visuel a échoué.");
    }
    const r = await creerPubliciteDepuisEditeur({ annonceur, lien, imageUrl: data.media.url, imageAlt: alt, partout });
    setEnCours(false);
    if (!r.ok) return setErreur(r.message);
    choisir(null);
    onCreee(r.campagne);
  };

  return (
    <div className="w-full space-y-2.5 border border-ligne bg-fond p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-or-fonce">Nouvelle publicité</p>
        <button type="button" onClick={onFermer} aria-label="Fermer" className="text-texte-doux hover:text-encre">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} className="inline-flex h-9 items-center gap-1.5 border border-or bg-or-clair/40 px-3 text-sm font-semibold hover:bg-or-clair">
          <Upload className="size-4" aria-hidden /> {fichier ? "Changer de fichier" : "Choisir le visuel sur l'ordinateur"}
        </button>
        {fichier && <span className="min-w-0 truncate text-xs text-texte-doux">{fichier.name}</span>}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => choisir(e.target.files?.[0] ?? null)}
        />
      </div>
      {apercu && fichier && (
        <div className="grid h-24 place-items-center bg-fond-2">
          {fichier.type.startsWith("video/") ? (
            <video src={apercu} muted playsInline className="max-h-full max-w-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local du fichier choisi
            <img src={apercu} alt="" className="max-h-full max-w-full object-contain" />
          )}
        </div>
      )}
      <p className="text-[11px] text-texte-doux">Format conseillé : bannière 1456 × 180 px (affichée 728 × 90 sur ordinateur). Le visuel est montré en entier, jamais rogné.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={annonceur} onChange={(e) => setAnnonceur(e.target.value)} maxLength={120} placeholder="Annonceur *" aria-label="Annonceur" className={CHAMP} />
        <input value={lien} onChange={(e) => setLien(e.target.value)} maxLength={1000} placeholder="Lien au clic (https://…) *" aria-label="Lien au clic" className={CHAMP} />
      </div>
      <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} placeholder="Texte alternatif : que montre le visuel ? *" aria-label="Texte alternatif" className={CHAMP} />
      <label className="flex items-start gap-2 text-xs">
        <input type="checkbox" checked={partout} onChange={(e) => setPartout(e.target.checked)} className="mt-0.5" />
        <span>Diffuser aussi dans les autres articles (sinon : seulement ici et là où la rédaction l&apos;insère)</span>
      </label>
      {erreur && <p className="text-sm font-medium text-danger">{erreur}</p>}
      <button type="button" onClick={() => void envoyer()} disabled={!fichier || enCours} className="inline-flex h-9 items-center gap-1.5 bg-noir px-4 text-sm font-semibold text-or disabled:opacity-50">
        {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} Créer et insérer ici
      </button>
    </div>
  );
}

function VueEncartPub({ node, updateAttributes, deleteNode, selected, extension }: ReactNodeViewProps) {
  const campagnes = (extension.options as { campagnes: CampagneTransition[] }).campagnes;
  const valeur = (node.attrs.publicite as string | null) ?? "";
  const inconnue = valeur && !campagnes.some((c) => c.id === valeur);
  const choisie = campagnes.find((c) => c.id === valeur);
  const [nouvelle, setNouvelle] = useState(false);
  return (
    <NodeViewWrapper
      contentEditable={false}
      className={`not-prose my-6 flex flex-wrap items-center gap-3 border-2 border-dashed px-4 py-3 ${selected ? "border-or bg-or-clair/40" : "border-or/50 bg-fond-2"}`}
    >
      <span data-drag-handle className="cursor-grab text-texte-doux" title="Glisser pour déplacer">
        <GripVertical className="size-4" aria-hidden />
      </span>
      {choisie ? (
        <VignetteCampagne visuel={choisie.visuel} className="vignette-campagne shrink-0 border border-ligne" />
      ) : (
        <Megaphone className="size-5 shrink-0 text-or-fonce" aria-hidden />
      )}
      <span className="font-titre text-xs uppercase tracking-[0.18em] text-or-fonce">Publicité · transition</span>
      <select
        value={valeur}
        onChange={(e) => updateAttributes({ publicite: e.target.value || null })}
        className="h-9 min-w-0 flex-1 border border-ligne bg-fond px-2 text-sm outline-none focus:border-or"
        aria-label="Campagne affichée à cet endroit"
      >
        <option value="">Automatique, selon la priorité des campagnes</option>
        {inconnue && <option value={valeur}>Campagne supprimée (remplacée automatiquement)</option>}
        {groupes(campagnes).map(([groupe, liste]) => (
          <optgroup key={groupe} label={groupe}>
            {liste.map((c) => (
              <option key={c.id} value={c.id}>
                {c.annonceur} : {c.nom}
                {c.enLigne ? "" : " (pas en ligne)"}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <button
        type="button"
        onClick={() => setNouvelle((v) => !v)}
        aria-expanded={nouvelle}
        className="inline-flex h-9 items-center gap-1.5 border border-ligne bg-fond px-2.5 text-xs font-semibold hover:border-or hover:text-or-fonce"
        title="Téléverser un visuel depuis l'ordinateur et créer la campagne"
      >
        <Upload className="size-4" aria-hidden /> Téléverser
      </button>
      <button type="button" onClick={deleteNode} className="grid size-9 place-items-center text-danger hover:bg-danger hover:text-white" title="Retirer cette publicité" aria-label="Retirer cette publicité">
        <Trash2 className="size-4" />
      </button>
      {nouvelle && (
        <NouvellePublicite
          onFermer={() => setNouvelle(false)}
          onCreee={(c) => {
            // La liste est partagée par tous les blocs « Publicité » de l'article : la nouvelle campagne y apparaît partout.
            campagnes.unshift(c);
            updateAttributes({ publicite: c.id });
            setNouvelle(false);
          }}
        />
      )}
    </NodeViewWrapper>
  );
}

export const EncartPub = Node.create<{ campagnes: CampagneTransition[] }>({
  name: "encartPub",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addOptions() {
    return { campagnes: [] };
  },
  addAttributes() {
    return {
      publicite: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-publicite") || null,
        renderHTML: (attrs) => (attrs.publicite ? { "data-publicite": attrs.publicite } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-encart-pub]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-encart-pub": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(VueEncartPub);
  },
});
