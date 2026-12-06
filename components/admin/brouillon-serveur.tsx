"use client";

// Enregistrement automatique du brouillon de travail sur le serveur (lib/actions/brouillons.ts) et signalement
// des modifications concurrentes : un autre rédacteur modifie l'article, ou en a enregistré une version depuis
// son ouverture. Le brouillon n'est jamais publié ; la copie locale du navigateur reste un secours hors connexion.

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CloudCheck, CloudOff, GitCompare, Loader2, RotateCcw, Save, Users, X } from "lucide-react";
import { abandonnerBrouillon, etatEdition, sauverBrouillon, type EtatEdition } from "@/lib/actions/brouillons";
import type { TiptapDoc } from "@/lib/content";
import { ComparaisonVersions } from "@/components/admin/comparaison-versions";
import { cn } from "@/lib/cn";

/** Attente après la dernière frappe, et délai maximal pendant une saisie continue. */
const ATTENTE_MS = 3000;
const ATTENTE_MAX_MS = 20000;
const SONDAGE_MS = 30000;

export type Saisie = { titre: string; chapeau: string; contenu: TiptapDoc };
type Statut = "inactif" | "attente" | "envoi" | "ok" | "erreur";

const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dateHeure = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/**
 * Enregistre la saisie en brouillon quelques secondes après chaque modification (article existant seulement),
 * et interroge régulièrement le serveur sur les autres rédacteurs de l'article.
 */
export function useBrouillonServeur({ articleId, saisie, modifie, versionBase }: { articleId?: string; saisie: Saisie; modifie: boolean; versionBase: string | null }) {
  const [statut, setStatut] = useState<Statut>("inactif");
  const [majLe, setMajLe] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [edition, setEdition] = useState<EtatEdition>({ autres: [], nouvelleVersion: null });
  const envoye = useRef<string | null>(null);
  const debutAttente = useRef<number | null>(null);

  // Article enregistré : le serveur a supprimé le brouillon, tout repart de zéro.
  useEffect(() => {
    if (modifie) return;
    envoye.current = null;
    debutAttente.current = null;
  }, [modifie]);

  useEffect(() => {
    if (!articleId || !modifie) return;
    const cle = JSON.stringify(saisie);
    if (cle === envoye.current) return;
    debutAttente.current ??= Date.now();
    const delai = Math.max(0, Math.min(ATTENTE_MS, ATTENTE_MAX_MS - (Date.now() - debutAttente.current)));
    setStatut((s) => (s === "envoi" ? s : "attente"));
    const minuterie = setTimeout(async () => {
      setStatut("envoi");
      try {
        const r = await sauverBrouillon({ articleId, titre: saisie.titre, chapeau: saisie.chapeau, contenu: JSON.stringify(saisie.contenu), versionBase });
        if (r.ok) {
          envoye.current = cle;
          debutAttente.current = null;
          setMajLe(r.majLe);
          setEdition(r.edition);
          setErreur(null);
          setStatut("ok");
        } else {
          setErreur(r.message);
          setStatut("erreur");
        }
      } catch {
        setErreur("Serveur injoignable : la copie de secours reste dans ce navigateur.");
        setStatut("erreur");
      }
    }, delai);
    return () => clearTimeout(minuterie);
  }, [articleId, saisie, modifie, versionBase]);

  // Présence des autres rédacteurs et nouvelles versions, même sans rien modifier.
  useEffect(() => {
    if (!articleId) return;
    let actif = true;
    const sonder = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const e = await etatEdition(articleId, versionBase);
        if (actif) setEdition(e);
      } catch {
        // Hors connexion : on réessaiera au prochain passage.
      }
    };
    void sonder();
    const t = setInterval(sonder, SONDAGE_MS);
    return () => {
      actif = false;
      clearInterval(t);
    };
  }, [articleId, versionBase]);

  return { statut: modifie ? statut : ("inactif" as Statut), majLe, erreur, edition };
}

/** Petit état de l'enregistrement automatique (« Brouillon enregistré à 14:32 »). */
export function IndicateurBrouillon({ statut, majLe, erreur, className }: { statut: Statut; majLe: string | null; erreur: string | null; className?: string }) {
  if (statut === "inactif") return null;
  const contenu =
    statut === "erreur" ? (
      <>
        <CloudOff className="size-3.5 shrink-0 text-danger" aria-hidden /> <span>Brouillon non enregistré</span>
      </>
    ) : statut === "ok" && majLe ? (
      <>
        <CloudCheck className="size-3.5 shrink-0 text-succes" aria-hidden /> <span>Brouillon enregistré à {heure(majLe)} (non publié)</span>
      </>
    ) : (
      <>
        <Loader2 className={cn("size-3.5 shrink-0", statut === "envoi" && "animate-spin")} aria-hidden /> <span>{statut === "envoi" ? "Enregistrement du brouillon…" : "Modifications en attente…"}</span>
      </>
    );
  return (
    <p role="status" title={statut === "erreur" ? (erreur ?? undefined) : "Enregistré automatiquement sur le serveur, sans rien mettre en ligne. Enregistrez ou publiez pour valider."} className={cn("flex items-center gap-1.5 text-xs text-texte-doux", className)}>
      {contenu}
    </p>
  );
}

/** Brouillon automatique retrouvé à l'ouverture de l'article. */
export function BandeauBrouillon({ date, perime, onReprendre, onSupprimer }: { date: string; perime: boolean; onReprendre: () => void; onSupprimer: () => void }) {
  return (
    <div className="border-l-4 border-or bg-or-clair/50 px-3 py-2 text-sm">
      <p>
        <strong>Brouillon retrouvé</strong> : vos modifications du {dateHeure(date)} n&apos;ont pas été enregistrées. Elles sont gardées sur le serveur, sans être publiées.
      </p>
      {perime && (
        <p className="mt-1 text-xs">
          L&apos;article a été enregistré depuis ce brouillon : si vous le reprenez, l&apos;enregistrement vous proposera de comparer les deux versions avant d&apos;écraser quoi que ce soit.
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={onReprendre} className="inline-flex h-8 items-center gap-1.5 border border-noir bg-noir px-3 text-xs font-semibold text-white dark:border-or dark:bg-or dark:text-noir">
          <RotateCcw className="size-3.5" aria-hidden /> Reprendre le brouillon
        </button>
        <button type="button" onClick={onSupprimer} className="inline-flex h-8 items-center gap-1.5 border border-ligne bg-fond px-3 text-xs font-semibold hover:border-or">
          <X className="size-3.5" aria-hidden /> Supprimer le brouillon
        </button>
      </div>
    </div>
  );
}

/** Autres rédacteurs sur l'article, ou version plus récente enregistrée depuis l'ouverture. */
export function BandeauEdition({ edition, onComparer, onRecharger }: { edition: EtatEdition; onComparer: () => void; onRecharger: () => void }) {
  if (!edition.autres.length && !edition.nouvelleVersion) return null;
  return (
    <div className="space-y-1 border-l-4 border-amber-500 bg-amber-500/10 px-3 py-2 text-sm">
      {edition.autres.length > 0 && (
        <p className="flex items-start gap-2">
          <Users className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
          <span>
            <strong>{edition.autres.map((a) => a.nom).join(", ")}</strong> modifie{edition.autres.length > 1 ? "nt" : ""} aussi cet article en ce moment. Mettez-vous d&apos;accord avant
            d&apos;enregistrer : le premier enregistrement l&apos;emporte, le second devra comparer.
          </span>
        </p>
      )}
      {edition.nouvelleVersion && (
        <div className="flex flex-wrap items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
          <span className="min-w-0 flex-1">
            <strong>{edition.nouvelleVersion.par}</strong> a enregistré une nouvelle version à {heure(edition.nouvelleVersion.le)}, après votre ouverture de l&apos;article.
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={onComparer} className="inline-flex h-7 items-center gap-1 border border-ligne bg-fond px-2 text-xs font-semibold hover:border-or">
              <GitCompare className="size-3.5" aria-hidden /> Comparer
            </button>
            <button type="button" onClick={onRecharger} className="inline-flex h-7 items-center gap-1 border border-ligne bg-fond px-2 text-xs font-semibold hover:border-or">
              <RotateCcw className="size-3.5" aria-hidden /> Recharger sa version
            </button>
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Conflit à l'enregistrement : rien n'a été écrit. Le rédacteur compare sa saisie à la version enregistrée,
 * puis enregistre quand même (sa saisie remplace l'autre version, qui reste dans l'historique) ou recharge l'article.
 */
export function PanneauConflit({
  message,
  comparaison,
  onComparer,
  onForcer,
  onRecharger,
  enCours,
}: {
  message: string;
  comparaison: { titre: string; contenu: TiptapDoc; par: string; le: string; maSaisie: Saisie } | null;
  onComparer: () => void;
  onForcer: () => void;
  onRecharger: () => void;
  enCours: boolean;
}) {
  return (
    <div className="border-2 border-danger/60 bg-danger/5 p-4 text-sm" role="alert">
      <p className="flex items-start gap-2 font-semibold text-danger">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {message}
      </p>
      <p className="mt-1 text-texte-doux">
        Comparez sa version à votre saisie, puis choisissez. « Enregistrer ma version » la remplace (elle reste dans l&apos;historique des versions et peut être restaurée).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onComparer} className="inline-flex h-9 items-center gap-1.5 border border-ligne bg-fond px-3 font-semibold hover:border-or">
          <GitCompare className="size-4" aria-hidden /> {comparaison ? "Actualiser la comparaison" : "Comparer avec ma saisie"}
        </button>
        <button type="button" onClick={onForcer} disabled={enCours} className="inline-flex h-9 items-center gap-1.5 border border-noir bg-noir px-3 font-semibold text-white disabled:opacity-50 dark:border-or dark:bg-or dark:text-noir">
          <Save className="size-4" aria-hidden /> Enregistrer ma version
        </button>
        <button type="button" onClick={onRecharger} className="inline-flex h-9 items-center gap-1.5 border border-danger/40 bg-fond px-3 font-semibold text-danger hover:bg-danger hover:text-white">
          <RotateCcw className="size-4" aria-hidden /> Abandonner ma saisie et recharger
        </button>
      </div>
      {comparaison && (
        <div className="mt-4 max-h-[60vh] overflow-y-auto border-t border-ligne pt-4">
          <p className="mb-3 text-xs text-texte-doux">
            Version de {comparaison.par} ({dateHeure(comparaison.le)}) → votre saisie. En vert, ce que votre saisie ajoute ; en rouge barré, ce qu&apos;elle retire de sa version.
          </p>
          <ComparaisonVersions titreAvant={comparaison.titre} titreApres={comparaison.maSaisie.titre} avant={comparaison.contenu} apres={comparaison.maSaisie.contenu} libelles={{ avant: "Sa version", apres: "Votre saisie", resume: false }} />
        </div>
      )}
    </div>
  );
}

/** Supprime le brouillon serveur (abandon de la saisie) ; les erreurs réseau sont sans conséquence. */
export async function supprimerBrouillon(articleId: string) {
  try {
    await abandonnerBrouillon(articleId);
  } catch {
    // Le brouillon sera remplacé au prochain enregistrement automatique.
  }
}

