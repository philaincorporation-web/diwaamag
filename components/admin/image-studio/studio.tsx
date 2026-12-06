"use client";
// DIWAA IMAGE STUDIO — interface de retouche. Tout se fait sur une recette (JSON) : l'aperçu est instantané dans le
// navigateur (Cropper.js + filtre SVG des couleurs), le fichier final est calculé par le serveur sur l'original.
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft, Check, Eye, FlipHorizontal2, FlipVertical2, Loader2, Redo2, RotateCcw, RotateCw, Undo2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { apercuExact, enregistrerPointFocal, enregistrerVersion, type MetaVersion } from "@/lib/actions/image-studio";
import { ApercusCadres, ChoixPointFocal } from "@/components/admin/point-focal";
import {
  FORMATS_EXPORT, LARGEURS_MAX, POSITIONS_FILIGRANE, PREREGLAGES, RATIOS, RECETTE_VIDE, ZONES_MAX, normaliserRotation, valeursFeColorMatrix, couleursNeutres,
  type Filigrane, type Zone,
  type Recette, type Reglages,
} from "@/lib/image-studio/recette";
import { classesBouton, classesChamp } from "@/components/admin/styles";
import { Recadreur, type CommandesRecadreur, type Geometrie } from "@/components/admin/image-studio/recadreur";
import { EditeurZones } from "@/components/admin/image-studio/zones";

export type MediaStudio = {
  /** null : image du site pas encore dans la médiathèque (elle y sera enregistrée comme original). */
  id: string | null;
  url: string;
  apercuUrl: string;
  alt: string;
  legende: string;
  credit: string;
  source: string;
  droits: string;
  largeur: number | null;
  hauteur: number | null;
  poids: number | null;
  pointFocal: string | null;
  original: { id: string; alt: string } | null;
};

const egales = (a: Recette, b: Recette) => JSON.stringify(a) === JSON.stringify(b);

/** Historique annuler / rétablir : les changements rapprochés (curseur que l'on fait glisser) forment une étape. */
type Pile = { present: Recette; valide: Recette; passe: Recette[]; futur: Recette[] };

function valider(p: Pile): Pile {
  if (egales(p.present, p.valide)) return p;
  return { ...p, passe: [...p.passe, p.valide].slice(-100), futur: [], valide: p.present };
}

function useHistorique(initiale: Recette) {
  const [pile, setPile] = useState<Pile>({ present: initiale, valide: initiale, passe: [], futur: [] });
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);

  const definir = useCallback((f: (r: Recette) => Recette) => {
    setPile((p) => {
      const present = f(p.present);
      return present === p.present ? p : { ...p, present };
    });
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setPile(valider), 450);
  }, []);

  /** Annule ou rétablit ; renvoie la recette obtenue (pour resynchroniser Cropper.js). */
  const deplacer = (sens: "passe" | "futur"): Recette | null => {
    clearTimeout(minuteur.current);
    const p = valider(pile);
    const pris = p[sens];
    const cible = pris.at(-1);
    if (!cible) {
      setPile(p);
      return null;
    }
    const autre = sens === "passe" ? "futur" : "passe";
    setPile({ ...p, [sens]: pris.slice(0, -1), [autre]: [...p[autre], p.valide], valide: cible, present: cible });
    return cible;
  };

  return {
    present: pile.present,
    definir,
    annuler: () => deplacer("passe"),
    retablir: () => deplacer("futur"),
    peutAnnuler: pile.passe.length > 0 || !egales(pile.present, pile.valide),
    peutRetablir: pile.futur.length > 0,
  };
}

const FILIGRANE_DEFAUT: Filigrane = { logo: "blanc", position: "bas-droite", taille: "petit", opacite: 80 };

const octets = (n: number | null | undefined) =>
  n == null ? "—" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

type Onglet = "recadrer" | "couleurs" | "proteger" | "ecrans" | "export" | "infos";
type Exact = { src: string; largeur: number; hauteur: number; poids: number; format: string; poidsOriginal: number; pour: string };

/** Résultat rendu à l'éditeur quand le studio est ouvert depuis un bloc image ou l'image de Une. */
export type ImageRetouchee = { url: string; alt: string; legende: string; credit: string; pointFocal: string | null };

export type StudioIntegre = {
  /** Libellé du bouton qui reprend l'image enregistrée (ex. « Utiliser dans ce bloc »). */
  libelle: string;
  onUtiliser: (image: ImageRetouchee) => void;
  onFermer: () => void;
};

export function Studio({ media, integre }: { media: MediaStudio; integre?: StudioIntegre }) {
  const ref = media.id ? { id: media.id } : { url: media.url };
  const h = useHistorique(RECETTE_VIDE);
  const recette = h.present;
  const commandes = useRef<CommandesRecadreur | null>(null);
  const [pret, setPret] = useState(false);
  const [onglet, setOnglet] = useState<Onglet>("recadrer");
  const [ratio, setRatio] = useState<string>("libre");
  const [avant, setAvant] = useState(false);
  const [exact, setExact] = useState<Exact | null>(null);
  const [voirExact, setVoirExact] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enregistre, setEnregistre] = useState<{ id: string; url: string } | null>(null);
  const [calcul, demarrerCalcul] = useTransition();
  const [sauvegarde, demarrerSauvegarde] = useTransition();
  const [meta, setMeta] = useState<MetaVersion>({ alt: media.alt, legende: media.legende, credit: media.credit, source: media.source, droits: media.droits, pointFocal: media.pointFocal });
  // Onglet Écrans : résultat du cadrage calculé dans le navigateur (adresse blob), régénéré quand la géométrie change.
  const [resultat, setResultat] = useState<string | null>(null);
  // Onglet Protéger : zone sélectionnée et mode des nouvelles zones.
  const [zoneChoisie, setZoneChoisie] = useState<number | null>(null);
  const [modeZone, setModeZone] = useState<Zone["mode"]>("flou");
  const [pointEnregistre, setPointEnregistre] = useState(media.pointFocal);
  const [pointEnCours, demarrerPoint] = useTransition();
  const filtreId = `filtre-studio-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const modifie = !egales(recette, RECETTE_VIDE) && !enregistre;
  const cleRecette = JSON.stringify(recette);
  const exactAJour = exact?.pour === cleRecette;

  // Géométrie lue dans Cropper.js → recette.
  const { definir } = h;
  const surGeometrie = useCallback((g: Geometrie) => definir((r) => (egales({ ...r, ...g }, r) ? r : { ...r, ...g })), [definir]);

  const synchroniser = (r: Recette | null) => {
    if (!r) return;
    setRatio("libre");
    commandes.current?.appliquer(r);
  };

  // Raccourcis : Ctrl+Z / Ctrl+Maj+Z (ou Ctrl+Y). Quitter la page avec des retouches non enregistrées : confirmation.
  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement)?.closest("input[type=text], textarea")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        synchroniser(h.annuler());
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        synchroniser(h.retablir());
      }
    };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  });
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const reglage = (cle: keyof Reglages, v: number) => h.definir((r) => ({ ...r, reglages: { ...r.reglages, [cle]: v } }));
  const zones = recette.zones ?? [];
  const filigrane = (p: Partial<Filigrane>) => h.definir((r) => (r.filigrane ? { ...r, filigrane: { ...r.filigrane, ...p } } : r));
  const exporter = (p: Partial<Recette["export"]>) => h.definir((r) => ({ ...r, export: { ...r.export, ...p } }));

  const choisirRatio = (v: string) => {
    setRatio(v);
    const r = RATIOS.find((x) => x.valeur === v);
    commandes.current?.ratio(v === "original" ? commandes.current.ratioOriginal() : (r?.ratio ?? null));
  };

  const calculerExact = () => {
    setMessage(null);
    const pour = cleRecette;
    demarrerCalcul(async () => {
      const r = await apercuExact(ref, recette);
      if (r.ok) {
        setExact({ ...r, pour });
        setVoirExact(true);
      } else setMessage({ ok: false, texte: r.message });
    });
  };

  const enregistrer = () => {
    setMessage(null);
    if (meta.alt.trim().length < 3) {
      setOnglet("infos");
      setMessage({ ok: false, texte: "Le texte alternatif est obligatoire (3 caractères minimum)." });
      return;
    }
    demarrerSauvegarde(async () => {
      const r = await enregistrerVersion(ref, recette, meta);
      if (r.ok) {
        setEnregistre({ id: r.id, url: r.url });
        setMessage({ ok: true, texte: "Nouvelle version enregistrée dans la médiathèque. L'original et les articles qui l'utilisent sont inchangés." });
      } else setMessage({ ok: false, texte: r.message });
    });
  };

  const quart = Math.round(recette.rotation / 90) * 90;
  const fin = Math.round((recette.rotation - quart) * 10) / 10;
  const cleGeometrie = JSON.stringify([recette.rotation, recette.retournementH, recette.retournementV, recette.recadrage]);
  useEffect(() => {
    if ((onglet !== "ecrans" && onglet !== "proteger") || !pret) return;
    let annule = false;
    const minuteur = setTimeout(async () => {
      const blob = await commandes.current?.rendu();
      if (annule) return;
      const url = blob ? URL.createObjectURL(blob) : null;
      setResultat((precedent) => {
        if (precedent) URL.revokeObjectURL(precedent);
        return url;
      });
    }, 250);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [onglet, pret, cleGeometrie]);

  const filtreActif = !avant && !couleursNeutres(recette.reglages);
  const sansRetouche = egales(recette, RECETTE_VIDE);

  return (
    <div className="flex min-h-dvh flex-col bg-noir text-white lg:h-dvh">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={filtreId} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={valeursFeColorMatrix(recette.reglages)} />
        </filter>
      </svg>
      <style>{`.studio-zone .cropper-canvas img, .studio-zone .cropper-view-box img { filter: var(--filtre-studio, none); }`}</style>

      {/* Barre supérieure */}
      <header className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 sm:px-4">
        {integre ? (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 px-2 text-sm text-white/80 hover:text-or"
            onClick={() => (!modifie || confirm("Fermer le studio ? Les retouches non enregistrées seront perdues.")) && integre.onFermer()}
          >
            <ArrowLeft className="size-4" aria-hidden /> Retour à l&apos;article
          </button>
        ) : (
          <Link href="/admin/medias" className="inline-flex h-9 items-center gap-1.5 px-2 text-sm text-white/80 hover:text-or">
            <ArrowLeft className="size-4" aria-hidden /> Médiathèque
          </Link>
        )}
        <h1 className="mr-auto font-titre text-sm font-semibold uppercase tracking-[0.2em] text-or">Studio image</h1>
        <BoutonOutil titre="Annuler (Ctrl+Z)" disabled={!h.peutAnnuler} onClick={() => synchroniser(h.annuler())}><Undo2 className="size-4" /></BoutonOutil>
        <BoutonOutil titre="Rétablir (Ctrl+Maj+Z)" disabled={!h.peutRetablir} onClick={() => synchroniser(h.retablir())}><Redo2 className="size-4" /></BoutonOutil>
        <button
          type="button"
          className="inline-flex h-9 items-center gap-1.5 border border-white/20 px-3 text-sm hover:border-or disabled:opacity-40"
          disabled={egales(recette, RECETTE_VIDE)}
          onClick={() => {
            h.definir(() => RECETTE_VIDE);
            synchroniser(RECETTE_VIDE);
            setExact(null);
          }}
        >
          Réinitialiser
        </button>
        <button
          type="button"
          className="inline-flex h-9 select-none items-center gap-1.5 border border-white/20 px-3 text-sm hover:border-or aria-pressed:bg-white aria-pressed:text-noir"
          aria-pressed={avant}
          title="Maintenir pour voir l'original"
          onPointerDown={() => setAvant(true)}
          onPointerUp={() => setAvant(false)}
          onPointerLeave={() => setAvant(false)}
          onKeyDown={(e) => e.key === " " && setAvant(true)}
          onKeyUp={() => setAvant(false)}
        >
          <Eye className="size-4" aria-hidden /> Avant
        </button>
        <button type="button" className={`${classesBouton.or} h-9`} disabled={!pret || sauvegarde} onClick={enregistrer}>
          {sauvegarde ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
          Enregistrer comme nouvelle version
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Zone de travail */}
        <section className="relative h-[55vh] min-h-72 flex-1 bg-[#1b1b1b] lg:h-auto" aria-label="Image">
          <div className={`absolute inset-3 ${(voirExact && exact) || (onglet === "proteger" && resultat) ? "invisible" : ""}`}>
            <Recadreur src={media.apercuUrl} alt={media.alt} filtre={filtreActif ? filtreId : null} commandes={commandes} onChange={surGeometrie} onPret={() => setPret(true)} />
          </div>
          {avant && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={media.apercuUrl} alt="Original" className="absolute inset-3 z-10 m-auto max-h-[calc(100%-1.5rem)] max-w-[calc(100%-1.5rem)] object-contain" />
          )}
          {onglet === "proteger" && resultat && !(voirExact && exact) && !avant && (
            <EditeurZones
              src={resultat}
              zones={zones}
              onChange={(z) => h.definir((r) => ({ ...r, zones: z }))}
              modeNouvelle={modeZone}
              selection={zoneChoisie}
              onSelection={setZoneChoisie}
              filigrane={recette.filigrane ?? null}
              filtre={filtreActif ? `url(#${filtreId})` : undefined}
            />
          )}
          {voirExact && exact && !avant && (
            <div className="absolute inset-3 grid place-items-center bg-[#1b1b1b]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={exact.src} alt="Aperçu exact du fichier qui sera enregistré" className="max-h-full max-w-full object-contain" />
            </div>
          )}
          {!pret && (
            <div className="absolute inset-0 grid place-items-center">
              <Loader2 className="size-8 animate-spin text-or" aria-label="Chargement de l'image" />
            </div>
          )}
          {exact && (
            <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 bg-noir/85 px-2 py-1.5 text-xs">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={voirExact} onChange={(e) => setVoirExact(e.target.checked)} className="accent-[var(--color-or)]" />
                Aperçu exact (serveur)
              </label>
              {!exactAJour && <span className="text-or">· plus à jour</span>}
            </div>
          )}
        </section>

        {/* Panneau de réglages */}
        <aside className="flex w-full flex-col border-white/10 bg-noir lg:w-[22rem] lg:border-l">
          <div role="tablist" className="grid grid-cols-3 border-b border-white/10 text-[11px] font-semibold sm:grid-cols-6">
            {(
              [
                ["recadrer", "Cadrage"],
                ["couleurs", "Réglages"],
                ["proteger", "Protéger"],
                ["ecrans", "Écrans"],
                ["export", "Export"],
                ["infos", "Infos"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={onglet === v} onClick={() => setOnglet(v)} className="h-11 border-b-2 border-transparent text-white/60 hover:text-white aria-selected:border-or aria-selected:text-white">
                {l}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto p-4 text-sm">
            {onglet === "recadrer" && (
              <>
                <Groupe titre="Format du cadre">
                  <div className="grid grid-cols-4 gap-1.5">
                    {RATIOS.map((r) => (
                      <button key={r.valeur} type="button" aria-pressed={ratio === r.valeur} onClick={() => choisirRatio(r.valeur)} className="h-9 border border-white/15 text-xs hover:border-or aria-pressed:border-or aria-pressed:bg-or aria-pressed:text-noir">
                        {r.libelle}
                      </button>
                    ))}
                  </div>
                </Groupe>
                <Groupe titre="Rotation et miroir">
                  <div className="flex flex-wrap gap-1.5">
                    <BoutonOutil titre="Tourner de 90° à gauche" onClick={() => commandes.current?.tourner(-90)}><RotateCcw className="size-4" /></BoutonOutil>
                    <BoutonOutil titre="Tourner de 90° à droite" onClick={() => commandes.current?.tourner(90)}><RotateCw className="size-4" /></BoutonOutil>
                    <BoutonOutil titre="Miroir horizontal" actif={recette.retournementH} onClick={() => commandes.current?.retourner("h")}><FlipHorizontal2 className="size-4" /></BoutonOutil>
                    <BoutonOutil titre="Miroir vertical" actif={recette.retournementV} onClick={() => commandes.current?.retourner("v")}><FlipVertical2 className="size-4" /></BoutonOutil>
                    <BoutonOutil titre="Zoom avant" onClick={() => commandes.current?.zoomer(0.1)}><ZoomIn className="size-4" /></BoutonOutil>
                    <BoutonOutil titre="Zoom arrière" onClick={() => commandes.current?.zoomer(-0.1)}><ZoomOut className="size-4" /></BoutonOutil>
                  </div>
                  <Curseur
                    libelle="Redresser"
                    unite="°"
                    min={-45}
                    max={45}
                    pas={0.5}
                    valeur={fin}
                    onChange={(v) => commandes.current?.tournerVers(normaliserRotation(quart + v))}
                  />
                </Groupe>
                <p className="text-xs leading-relaxed text-white/50">
                  Faites glisser l&apos;image pour la déplacer, la molette ou les boutons pour zoomer, les poignées pour ajuster le cadre. Le
                  recadrage est appliqué sur l&apos;original en pleine définition.
                </p>
              </>
            )}

            {onglet === "couleurs" && (
              <>
              <Groupe titre="Préréglages">
                <div className="flex flex-wrap gap-1.5">
                  {PREREGLAGES.map((p) => (
                    <button
                      key={p.valeur}
                      type="button"
                      className="h-8 border border-white/15 px-2.5 text-xs hover:border-or"
                      onClick={() => h.definir((r) => ({ ...r, reglages: { ...p.reglages } }))}
                    >
                      {p.libelle}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-white/50">Un préréglage règle seulement les curseurs ci-dessous : ajustez-les ensuite, ou annulez (Ctrl+Z).</p>
              </Groupe>
              <Groupe titre="Lumière et couleur">
                <Curseur libelle="Luminosité" min={-100} max={100} valeur={recette.reglages.luminosite} onChange={(v) => reglage("luminosite", v)} />
                <Curseur libelle="Contraste" min={-100} max={100} valeur={recette.reglages.contraste} onChange={(v) => reglage("contraste", v)} />
                <Curseur libelle="Saturation" min={-100} max={100} valeur={recette.reglages.saturation} onChange={(v) => reglage("saturation", v)} />
                <Curseur libelle="Température" min={-100} max={100} valeur={recette.reglages.temperature} onChange={(v) => reglage("temperature", v)} />
                <Curseur libelle="Netteté" min={0} max={100} valeur={recette.reglages.nettete} onChange={(v) => reglage("nettete", v)} />
                {recette.reglages.nettete > 0 && <p className="text-xs text-white/50">La netteté n&apos;est visible que dans l&apos;aperçu exact (onglet Export).</p>}
              </Groupe>
              </>
            )}

            {onglet === "proteger" && (
              <>
                <Groupe titre="Masquer des zones">
                  <p className="text-xs leading-relaxed text-white/60">
                    Tracez un rectangle sur l&apos;image (visage, plaque, document) : il sera flouté ou pixellisé <strong>dans le fichier</strong>,
                    de façon irréversible. Faites le cadrage avant : les zones suivent le cadre.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Effet des nouvelles zones">
                    {(
                      [
                        ["flou", "Flou"],
                        ["pixels", "Pixellisation"],
                      ] as const
                    ).map(([v, l]) => (
                      <button key={v} type="button" role="radio" aria-checked={modeZone === v} onClick={() => setModeZone(v)} className="h-9 border border-white/15 text-xs hover:border-or aria-checked:border-or aria-checked:bg-or aria-checked:text-noir">
                        {l}
                      </button>
                    ))}
                  </div>
                  {zones.length > 0 ? (
                    <ul className="space-y-1.5">
                      {zones.map((z, i) => (
                        <li key={i} className={`flex items-center gap-2 border px-2 py-1.5 text-xs ${i === zoneChoisie ? "border-or" : "border-white/15"}`}>
                          <button type="button" className="mr-auto text-left hover:text-or" onClick={() => setZoneChoisie(i)}>
                            Zone {i + 1} · {z.mode === "flou" ? "flou" : "pixellisation"}
                          </button>
                          <button
                            type="button"
                            className="underline hover:text-or"
                            onClick={() => h.definir((r) => ({ ...r, zones: (r.zones ?? []).map((x, j) => (j === i ? { ...x, mode: x.mode === "flou" ? "pixels" : "flou" } : x)) }))}
                          >
                            {z.mode === "flou" ? "Pixelliser" : "Flouter"}
                          </button>
                          <button
                            type="button"
                            aria-label={`Retirer la zone ${i + 1}`}
                            className="text-red-300 hover:text-red-200"
                            onClick={() => {
                              h.definir((r) => ({ ...r, zones: (r.zones ?? []).filter((_, j) => j !== i) }));
                              setZoneChoisie(null);
                            }}
                          >
                            <X className="size-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-white/40">Aucune zone masquée.</p>
                  )}
                  {zones.length >= ZONES_MAX && <p className="text-xs text-or">{ZONES_MAX} zones au maximum.</p>}
                </Groupe>
                <Groupe titre="Filigrane DIWA MAG">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-[var(--color-or)]"
                      checked={Boolean(recette.filigrane)}
                      onChange={(e) => h.definir((r) => ({ ...r, filigrane: e.target.checked ? FILIGRANE_DEFAUT : null }))}
                    />
                    Ajouter le logo sur l&apos;image
                  </label>
                  {recette.filigrane && (
                    <>
                      <label className="block">
                        <span className="mb-1 block text-xs text-white/60">Logo</span>
                        <select className={`${classesChamp} border-white/20 bg-noir text-white`} value={recette.filigrane.logo} onChange={(e) => filigrane({ logo: e.target.value as Filigrane["logo"] })}>
                          <option value="blanc">Blanc (photos sombres)</option>
                          <option value="couleur">Couleur (photos claires)</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-white/60">Position</span>
                        <select className={`${classesChamp} border-white/20 bg-noir text-white`} value={recette.filigrane.position} onChange={(e) => filigrane({ position: e.target.value as Filigrane["position"] })}>
                          {POSITIONS_FILIGRANE.map((p) => <option key={p.valeur} value={p.valeur}>{p.libelle}</option>)}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-white/60">Taille</span>
                        <select className={`${classesChamp} border-white/20 bg-noir text-white`} value={recette.filigrane.taille} onChange={(e) => filigrane({ taille: e.target.value as Filigrane["taille"] })}>
                          <option value="petit">Petit</option>
                          <option value="moyen">Moyen</option>
                          <option value="grand">Grand</option>
                        </select>
                      </label>
                      <Curseur libelle="Opacité" unite=" %" min={20} max={100} valeur={recette.filigrane.opacite} onChange={(v) => filigrane({ opacite: v })} />
                    </>
                  )}
                </Groupe>
              </>
            )}

            {onglet === "ecrans" && (
              <>
                <Groupe titre="Point focal">
                  <ChoixPointFocal
                    sombre
                    src={resultat ?? media.apercuUrl}
                    alt="Résultat du cadrage"
                    valeur={meta.pointFocal}
                    filtre={filtreActif ? `url(#${filtreId})` : undefined}
                    onChange={(v) => setMeta((m) => ({ ...m, pointFocal: v }))}
                  />
                  {sansRetouche ? (
                    <button
                      type="button"
                      className={`${classesBouton.secondaire} w-full border-white/20 bg-transparent text-white hover:border-or`}
                      disabled={pointEnCours || meta.pointFocal === pointEnregistre}
                      onClick={() =>
                        demarrerPoint(async () => {
                          const r = await enregistrerPointFocal(ref, meta.pointFocal, meta.alt);
                          setMessage({ ok: r.ok, texte: r.message });
                          if (r.ok) {
                            setPointEnregistre(meta.pointFocal);
                            // Studio intégré : l'image (inchangée) peut être reprise avec son point focal.
                            if (integre) setEnregistre({ id: media.id ?? "", url: media.url });
                          }
                        })
                      }
                    >
                      {pointEnCours && <Loader2 className="size-4 animate-spin" aria-hidden />} Enregistrer le point focal sur cette image
                    </button>
                  ) : (
                    <p className="text-xs text-white/50">Le point focal sera enregistré avec la nouvelle version. Choisissez-le après le cadrage.</p>
                  )}
                </Groupe>
                <Groupe titre="Sur les écrans du site">
                  <ApercusCadres sombre src={resultat ?? media.apercuUrl} point={meta.pointFocal} filtre={filtreActif ? `url(#${filtreId})` : undefined} />
                  <p className="text-xs text-white/50">
                    Chaque cadre recadre l&apos;image automatiquement en gardant le point focal visible. Les articles reprennent le point focal
                    quand l&apos;image est choisie comme image de Une.
                  </p>
                </Groupe>
              </>
            )}

            {onglet === "export" && (
              <>
                <Groupe titre="Fichier enregistré">
                  <label className="block">
                    <span className="mb-1 block text-xs text-white/60">Format</span>
                    <select className={`${classesChamp} border-white/20 bg-noir text-white`} value={recette.export.format} onChange={(e) => exporter({ format: e.target.value as Recette["export"]["format"] })}>
                      {FORMATS_EXPORT.map((f) => <option key={f.valeur} value={f.valeur}>{f.libelle}</option>)}
                    </select>
                  </label>
                  {recette.export.format !== "png" && (
                    <Curseur libelle="Qualité" min={50} max={95} valeur={recette.export.qualite} onChange={(v) => exporter({ qualite: v })} />
                  )}
                  <label className="block">
                    <span className="mb-1 block text-xs text-white/60">Largeur maximale</span>
                    <select className={`${classesChamp} border-white/20 bg-noir text-white`} value={String(recette.export.largeurMax)} onChange={(e) => exporter({ largeurMax: e.target.value === "null" ? null : (Number(e.target.value) as 2400) })}>
                      {LARGEURS_MAX.map((l) => <option key={String(l)} value={String(l)}>{l ? `${l} px` : "Taille d'origine"}</option>)}
                    </select>
                  </label>
                </Groupe>
                <Groupe titre="Aperçu exact">
                  <button type="button" className={`${classesBouton.secondaire} w-full border-white/20 bg-transparent text-white hover:border-or`} disabled={!pret || calcul} onClick={calculerExact}>
                    {calcul && <Loader2 className="size-4 animate-spin" aria-hidden />} Calculer sur le serveur
                  </button>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <dt className="text-white/50">Original</dt>
                    <dd>{media.largeur && media.hauteur ? `${media.largeur} × ${media.hauteur} px · ` : ""}{octets(exact?.poidsOriginal ?? media.poids)}</dd>
                    <dt className="text-white/50">Nouvelle version</dt>
                    <dd>{exact ? `${exact.largeur} × ${exact.hauteur} px · ${exact.format.toUpperCase()} · ${octets(exact.poids)}` : "—"}</dd>
                  </dl>
                  {exact && !exactAJour && <p className="text-xs text-or">Les réglages ont changé depuis ce calcul.</p>}
                </Groupe>
              </>
            )}

            {onglet === "infos" && (
              <Groupe titre="Informations de la nouvelle version">
                <Champ libelle="Texte alternatif (obligatoire)" valeur={meta.alt} onChange={(v) => setMeta({ ...meta, alt: v })} long />
                <Champ libelle="Légende" valeur={meta.legende} onChange={(v) => setMeta({ ...meta, legende: v })} long />
                <Champ libelle="Crédit photo" valeur={meta.credit} onChange={(v) => setMeta({ ...meta, credit: v })} />
                <Champ libelle="Source" valeur={meta.source} onChange={(v) => setMeta({ ...meta, source: v })} />
                <Champ libelle="Droits d'utilisation" valeur={meta.droits} onChange={(v) => setMeta({ ...meta, droits: v })} />
                {media.original && (
                  <p className="text-xs text-white/50">
                    Cette image est déjà une version retouchée : la nouvelle version sera rattachée au même original.
                  </p>
                )}
              </Groupe>
            )}
          </div>

          {message && (
            <div role="status" className={`border-t px-4 py-3 text-sm ${message.ok ? "border-or/40 text-or" : "border-danger/40 text-red-300"}`}>
              {message.texte}
              {enregistre && integre && (
                <span className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`${classesBouton.or} h-9`}
                    onClick={() => integre.onUtiliser({ url: enregistre.url, alt: meta.alt.trim(), legende: meta.legende.trim(), credit: meta.credit.trim(), pointFocal: meta.pointFocal })}
                  >
                    <Check className="size-4" aria-hidden /> {integre.libelle}
                  </button>
                  <button type="button" className="h-9 border border-white/20 px-3 text-sm text-white hover:border-or" onClick={integre.onFermer}>
                    Garder l&apos;image actuelle
                  </button>
                </span>
              )}
              {enregistre && !integre && (
                <span className="mt-2 flex flex-wrap gap-3">
                  <Link href="/admin/medias" className="font-semibold underline">Voir dans la médiathèque</Link>
                  <Link href={`/admin/studio/${enregistre.id}`} className="font-semibold underline">Retoucher cette version</Link>
                </span>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Groupe({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">{titre}</legend>
      {children}
    </fieldset>
  );
}

function BoutonOutil({ titre, onClick, disabled, actif, children }: { titre: string; onClick: () => void; disabled?: boolean; actif?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={titre} aria-label={titre} aria-pressed={actif} disabled={disabled} onClick={onClick} className="grid size-9 place-items-center border border-white/15 hover:border-or disabled:opacity-30 aria-pressed:border-or aria-pressed:text-or">
      {children}
    </button>
  );
}

function Curseur({ libelle, min, max, pas = 1, valeur, unite = "", onChange }: { libelle: string; min: number; max: number; pas?: number; valeur: number; unite?: string; onChange: (v: number) => void }) {
  const id = useId();
  const neutre = min < 0 ? 0 : min;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-white/70">{libelle}</label>
        <button type="button" className="tabular-nums text-white/60 hover:text-or" title="Revenir à la valeur neutre" onClick={() => onChange(neutre)}>
          {valeur > 0 && min < 0 ? "+" : ""}
          {String(valeur).replace(".", ",")}
          {unite}
        </button>
      </div>
      <input id={id} type="range" min={min} max={max} step={pas} value={valeur} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-or)]" />
    </div>
  );
}

function Champ({ libelle, valeur, onChange, long }: { libelle: string; valeur: string; onChange: (v: string) => void; long?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-white/60">{libelle}</label>
      {long ? (
        <textarea id={id} rows={2} value={valeur} onChange={(e) => onChange(e.target.value)} className="w-full border border-white/20 bg-noir px-3 py-2 text-sm text-white outline-none focus:border-or" />
      ) : (
        <input id={id} type="text" value={valeur} onChange={(e) => onChange(e.target.value)} className="h-10 w-full border border-white/20 bg-noir px-3 text-sm text-white outline-none focus:border-or" />
      )}
    </div>
  );
}
