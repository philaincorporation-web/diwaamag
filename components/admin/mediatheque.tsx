"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { FileText, ImagePlus, Loader2, RefreshCw, Trash2, Upload, Video, X } from "lucide-react";
import { supprimerMedia } from "@/lib/actions/gestion";
import { classesBouton, classesChamp } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { imageOptimisable } from "@/lib/images";

export type MediaLeger = { id: string; url: string; type: "IMAGE" | "VIDEO" | "PDF"; texteAlternatif: string; legende: string | null; pointFocal?: string | null };

/** Formulaire de téléversement (texte alternatif obligatoire pour les images). */
export function Televersement({ onTermine, accept = "image/*,video/mp4,video/webm,application/pdf" }: { onTermine: (m: MediaLeger) => void; accept?: string }) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [legende, setLegende] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const envoyer = async () => {
    if (!fichier) return;
    setEnCours(true);
    setErreur(null);
    const fd = new FormData();
    fd.set("fichier", fichier);
    fd.set("texteAlternatif", alt);
    fd.set("legende", legende);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) {
      setErreur(data.erreur ?? "Échec du téléversement.");
      return;
    }
    onTermine(data.media);
    setFichier(null);
    setAlt("");
    setLegende("");
    if (input.current) input.current.value = "";
  };

  return (
    <div className="space-y-3 border border-dashed border-ligne bg-fond-2 p-4">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <Upload className="size-4 text-or-fonce" aria-hidden />
        <span>{fichier ? fichier.name : "Choisir un fichier (image, vidéo MP4 ou PDF, 25 Mo max.)"}</span>
        <input ref={input} type="file" accept={accept} className="sr-only" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
      </label>
      {fichier && (
        <>
          <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Texte alternatif (décrire l'image) *" className={classesChamp} aria-label="Texte alternatif" />
          <input value={legende} onChange={(e) => setLegende(e.target.value)} placeholder="Légende / crédit photo (facultatif)" className={classesChamp} aria-label="Légende" />
          <button type="button" onClick={envoyer} disabled={enCours} className={classesBouton.principal}>
            {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} Téléverser
          </button>
        </>
      )}
      {erreur && <p className="text-sm font-medium text-danger">{erreur}</p>}
    </div>
  );
}

const ACCEPTE: Record<MediaLeger["type"], string> = {
  IMAGE: "image/jpeg,image/png,image/webp,image/gif,image/avif",
  VIDEO: "video/mp4,video/webm",
  PDF: "application/pdf",
};

/**
 * Remplacer / Supprimer un média de la bibliothèque. Le remplacement garde la fiche (texte alternatif,
 * légende) et met le nouveau fichier partout où l'ancien était utilisé ; la suppression retire le média
 * de la bibliothèque (refusée s'il sert d'image de Une).
 */
export function ActionsMedia({
  media,
  onRemplace,
  onSupprime,
  rafraichir = false,
  className,
}: {
  media: Pick<MediaLeger, "id" | "type">;
  /** Page Médias : recharger la liste après l'action. */
  rafraichir?: boolean;
  onRemplace?: (m: MediaLeger) => void;
  onSupprime?: (id: string) => void;
  className?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [suppression, demarrer] = useTransition();
  const [retour, setRetour] = useState<{ ok: boolean; message: string } | null>(null);
  const afficher = (r: { ok: boolean; message: string }) => {
    setRetour(r);
    setTimeout(() => setRetour(null), 4000);
  };

  const remplacer = async (fichier: File) => {
    const nature = media.type === "IMAGE" ? "cette image" : media.type === "VIDEO" ? "cette vidéo" : "ce PDF";
    if (!confirm(`Remplacer ${nature} par « ${fichier.name} » ? Le nouveau fichier apparaîtra partout où l'ancien est utilisé.`)) return;
    setEnvoi(true);
    const fd = new FormData();
    fd.set("fichier", fichier);
    fd.set("remplace", media.id);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setEnvoi(false);
    if (!res.ok) return afficher({ ok: false, message: data.erreur ?? "Le remplacement a échoué." });
    afficher({ ok: true, message: "Média remplacé." });
    onRemplace?.(data.media);
    if (rafraichir) router.refresh();
  };

  const supprimer = () => {
    if (!confirm("Supprimer ce média de la bibliothèque ?")) return;
    demarrer(async () => {
      const r = await supprimerMedia(media.id);
      if (r) afficher(r);
      if (r?.ok) onSupprime?.(media.id);
      if (r?.ok && rafraichir) router.refresh();
    });
  };

  const occupe = envoi || suppression;
  return (
    <div className={cn("relative flex gap-1.5", className)}>
      <button
        type="button"
        disabled={occupe}
        onClick={() => input.current?.click()}
        className="inline-flex h-7 flex-1 items-center justify-center gap-1 border border-ligne bg-fond px-2 text-[11px] font-semibold hover:border-or hover:text-or-fonce disabled:opacity-50"
      >
        {envoi ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />} Remplacer
      </button>
      <button
        type="button"
        disabled={occupe}
        onClick={supprimer}
        title="Supprimer"
        aria-label="Supprimer"
        className="inline-flex h-7 items-center justify-center border border-ligne bg-fond px-2 text-danger hover:border-danger disabled:opacity-50"
      >
        {suppression ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Trash2 className="size-3.5" aria-hidden />}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPTE[media.type]}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void remplacer(f);
        }}
      />
      {retour && (
        <p role="status" className={cn("absolute inset-x-0 top-full z-10 mt-1 bg-fond px-1.5 py-1 text-[11px] font-medium shadow ring-1 ring-ligne", retour.ok ? "text-succes" : "text-danger")}>
          {retour.message}
        </p>
      )}
    </div>
  );
}

function Vignette({ m }: { m: MediaLeger }) {
  if (m.type === "IMAGE") return <Image src={m.url} unoptimized={!imageOptimisable(m.url)} alt={m.texteAlternatif} fill sizes="160px" className="object-cover" />;
  const Icone = m.type === "VIDEO" ? Video : FileText;
  return (
    <div className="grid size-full place-items-center bg-noir text-or">
      <Icone className="size-8" aria-hidden />
    </div>
  );
}

/** Fenêtre de sélection dans la bibliothèque partagée. */
export function SelecteurMedia({
  medias,
  type = "IMAGE",
  onChoisir,
  libelle = "Bibliothèque",
  ouvert: ouvertExterne,
  onFermer,
}: {
  medias: MediaLeger[];
  type?: "IMAGE" | "VIDEO" | "PDF";
  onChoisir: (m: MediaLeger) => void;
  libelle?: string;
  /** Mode piloté (panneau d'éléments, menu « + ») : pas de bouton, ouverture décidée par le parent. */
  ouvert?: boolean;
  onFermer?: () => void;
}) {
  const [ouvertInterne, setOuvertInterne] = useState(false);
  const pilote = ouvertExterne !== undefined;
  const ouvert = pilote ? ouvertExterne : ouvertInterne;
  const fermer = () => (pilote ? onFermer?.() : setOuvertInterne(false));
  const [liste, setListe] = useState(medias);
  const filtres = liste.filter((m) => m.type === type);
  return (
    <>
      {!pilote && (
        <button type="button" onClick={() => setOuvertInterne(true)} className={classesBouton.secondaire}>
          <ImagePlus className="size-4" aria-hidden /> {libelle}
        </button>
      )}
      {ouvert && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal aria-label="Bibliothèque de médias">
          <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col bg-fond">
            <div className="flex items-center justify-between border-b border-ligne px-5 py-3">
              <h2 className="font-titre text-lg tracking-tight font-semibold">Bibliothèque de médias</h2>
              <button type="button" onClick={() => fermer()} aria-label="Fermer">
                <X className="size-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">
              <Televersement
                accept={type === "IMAGE" ? "image/*" : type === "VIDEO" ? "video/mp4,video/webm" : "application/pdf"}
                onTermine={(m) => {
                  setListe((l) => [m, ...l]);
                  onChoisir(m);
                  fermer();
                }}
              />
              {filtres.length === 0 ? (
                <p className="py-8 text-center text-sm text-texte-doux">Aucun média de ce type pour l&apos;instant.</p>
              ) : (
                <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                  {filtres.map((m) => (
                    <li key={m.id} className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onChoisir(m);
                          fermer();
                        }}
                        className={cn("group block w-full text-left")}
                      >
                        <div className="relative aspect-square overflow-hidden border-2 border-transparent group-hover:border-or">
                          <Vignette m={m} />
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-texte-doux">{m.texteAlternatif}</p>
                      </button>
                      <ActionsMedia
                        media={m}
                        onRemplace={(n) => setListe((l) => l.map((x) => (x.id === n.id ? { ...x, ...n } : x)))}
                        onSupprime={(id) => setListe((l) => l.filter((x) => x.id !== id))}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
