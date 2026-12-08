"use client";
// DIWAA RESPONSIVE GUARD : page « Contrôle multi-écrans » d'un article.
// L'article (version enregistrée) est affiché dans de vraies iframes de 320 à 1920 px : les @media et les
// container queries du site s'y appliquent comme chez le lecteur. Le diagnostic (lib/responsive-guard/audit.ts)
// mesure une iframe de travail redimensionnée écran par écran ; il signale, il ne corrige jamais rien.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, Send, TriangleAlert, Wand2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { classesBouton } from "@/components/admin/styles";
import { auditer, preparerApercu } from "@/lib/responsive-guard/audit";
import {
  compter,
  ECRANS,
  enPaysage,
  estExcepte,
  LIBELLES_GRAVITE,
  LIBELLES_STATUT,
  libelleBloc,
  REGLES,
  statut,
  type Ecran,
  type Gravite,
  type Probleme,
  type ResultatEcran,
  type Statut,
} from "@/lib/responsive-guard/regles";
import { annulerException, appliquerCorrections, enregistrerControle, marquerVolontaire, type ExceptionVue } from "@/lib/actions/responsive";
import { changerStatut } from "@/lib/actions/articles";
import { proposerCorrections, type Changement, type NoeudContenu } from "@/lib/responsive-guard/corrections";

type Orientation = "portrait" | "paysage";
type Zoom = "ajuste" | "0.5" | "1";

const STYLES_GRAVITE: Record<Gravite, string> = {
  erreur: "bg-danger/10 text-danger",
  avertissement: "bg-or-clair text-[#7a4a00] dark:text-or-fonce",
  information: "bg-[#e8efff] text-[#1d4ed8] dark:bg-[#1d2a4a] dark:text-[#9db5ff]",
};
const COULEURS_STATUT: Record<Statut, string> = { "a-corriger": "text-danger", avertissement: "text-[#7a4a00] dark:text-or-fonce", conforme: "text-succes" };
/** Couleur du contour des blocs signalés dans les cadres. */
const CONTOUR: Record<Gravite, string> = { erreur: "#b91c1c", avertissement: "#d97706", information: "#2563eb" };
/** Écrans montrés côte à côte (l'écran choisi s'y ajoute s'il n'en fait pas partie). */
const CADRES = [320, 375, 768, 1280];
/** Largeur d'affichage d'un cadre en zoom « ajusté », par type d'écran. */
const AJUSTE: Record<Ecran["type"], number> = { telephone: 200, tablette: 320, ordinateur: 520 };
const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function dimensions(e: Ecran, o: Orientation): Ecran {
  return o === "paysage" ? enPaysage(e) : e;
}

/** Contour et étiquette des blocs signalés, dans une iframe d'aperçu (pas sur le site). */
function marquerBlocs(iframe: HTMLIFrameElement | null, problemes: Probleme[]) {
  const doc = iframe?.contentDocument;
  if (!doc?.head) return;
  let style = doc.getElementById("diwa-responsive-guard") as HTMLStyleElement | null;
  if (!style) {
    style = doc.createElement("style");
    style.id = "diwa-responsive-guard";
    doc.head.appendChild(style);
  }
  const parBloc = new Map<string, Gravite>();
  for (const p of problemes) {
    if (!p.bloc || p.gravite === "information") continue;
    if (parBloc.get(p.bloc) !== "erreur") parBloc.set(p.bloc, p.gravite);
  }
  style.textContent = [...parBloc]
    .map(([bloc, g]) => `[data-bloc="${bloc}"] { outline: 3px solid ${CONTOUR[g]} !important; outline-offset: 3px; }`)
    .join("\n");
}

export function ControleResponsive({
  article,
  exceptionsInitiales,
  dernier,
}: {
  article: { id: string; titre: string; tailleTitre: string | null; statut: string; contenu: NoeudContenu };
  exceptionsInitiales: ExceptionVue[];
  dernier: { verifieLe: string; auteur: string; modifieDepuis: boolean } | null;
}) {
  const router = useRouter();
  // `version` recharge les aperçus après une correction (le contenu enregistré a changé).
  const [version, setVersion] = useState(0);
  const src = `/admin/cadre-responsive/${article.id}${version ? `?v=${version}` : ""}`;
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [zoom, setZoom] = useState<Zoom>("ajuste");
  const [choix, setChoix] = useState<number | "libre">(320);
  const [largeurLibre, setLargeurLibre] = useState(600);
  const [resultats, setResultats] = useState<ResultatEcran[] | null>(null);
  const [progression, setProgression] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [exceptions, setExceptions] = useState(exceptionsInitiales);
  const [verifieLe, setVerifieLe] = useState<string | null>(dernier?.verifieLe ?? null);
  const [volontaire, setVolontaire] = useState<{ cle: string; raison: string } | null>(null);
  const [refusees, setRefusees] = useState<Set<string>>(new Set());
  const [textes, setTextes] = useState<Record<string, string>>({});
  const [application, setApplication] = useState<"en-cours" | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const [statutArticle, setStatutArticle] = useState(article.statut);
  const [publication, setPublication] = useState<"en-cours" | null>(null);
  const travail = useRef<HTMLIFrameElement>(null);
  const cadres = useRef(new Map<number, HTMLIFrameElement>());
  const lance = useRef(false);
  /** Une correction vient d'être enregistrée : le prochain chargement de l'iframe de travail relance le contrôle. */
  const rechargement = useRef(false);

  const ecrans = useMemo(() => ECRANS.map((e) => dimensions(e, orientation)), [orientation]);
  const ecranLibre: Ecran = { largeur: largeurLibre, hauteur: 900, profil: "Largeur libre", type: largeurLibre < 640 ? "telephone" : largeurLibre < 1024 ? "tablette" : "ordinateur" };
  const ecranChoisi = choix === "libre" ? ecranLibre : (ecrans.find((e, i) => ECRANS[i].largeur === choix) ?? ecrans[0]);
  const affiches = useMemo(() => {
    const base = ECRANS.filter((e) => CADRES.includes(e.largeur)).map((e) => dimensions(e, orientation));
    return base.some((e) => e.largeur === ecranChoisi.largeur) ? base : [ecranChoisi, ...base];
  }, [orientation, ecranChoisi]);

  const resultatDe = (largeur: number) => resultats?.find((r) => r.largeur === largeur) ?? null;
  const retenus = (r: ResultatEcran | null) => (r ? r.problemes.filter((p) => !estExcepte(p, exceptions)) : []);

  // Contours des blocs signalés dans les cadres affichés (après chaque contrôle ou exception).
  useEffect(() => {
    for (const [largeur, iframe] of cadres.current) marquerBlocs(iframe, retenus(resultatDe(largeur)));
  });

  const verifier = async () => {
    const iframe = travail.current;
    const doc = iframe?.contentDocument;
    if (!iframe || !doc || progression) return;
    setErreur(null);
    const liste = choix === "libre" ? [...ecrans, ecranLibre] : ecrans;
    const res: ResultatEcran[] = [];
    try {
      for (const [i, e] of liste.entries()) {
        setProgression(`${e.profil} (${e.largeur} px) · ${i + 1}/${liste.length}`);
        iframe.style.width = `${e.largeur}px`;
        iframe.style.height = `${e.hauteur}px`;
        await attendre(250);
        await preparerApercu(doc);
        await attendre(100);
        res.push({ largeur: e.largeur, hauteur: e.hauteur, profil: e.profil, problemes: auditer(doc) });
      }
      setResultats(res);
      const r = await enregistrerControle(article.id, res);
      if (r.ok) setVerifieLe(r.verifieLe);
      else setErreur(r.message);
    } catch {
      setErreur("Le contrôle n'a pas pu aller jusqu'au bout. Rechargez la page et relancez la vérification.");
    } finally {
      setProgression(null);
    }
  };

  const premierChargement = () => {
    if (lance.current) return;
    lance.current = true;
    void verifier();
  };

  // L'iframe de travail a pu finir de charger avant l'hydratation de la page (onLoad alors manqué).
  useEffect(() => {
    const doc = travail.current?.contentDocument;
    if (doc?.readyState === "complete" && doc.location.href !== "about:blank") queueMicrotask(premierChargement);
  });

  const confirmerVolontaire = async (p: Probleme) => {
    const r = await marquerVolontaire(article.id, p.code, p.bloc, volontaire?.raison ?? "");
    if (r.ok) {
      setExceptions(r.exceptions);
      setVolontaire(null);
    } else setErreur(r.message);
  };

  const annuler = async (id: string) => {
    const r = await annulerException(id);
    if (r.ok) setExceptions(r.exceptions);
    else setErreur(r.message);
  };

  // Corrections proposées : toutes les alertes retenues, tous écrans confondus (une fois chacune).
  const corrections = useMemo(
    () => (resultats ? proposerCorrections(resultats.flatMap((r) => r.problemes.filter((p) => !estExcepte(p, exceptions))), article.contenu, article) : []),
    [resultats, exceptions, article],
  );
  const choisies = corrections.filter((c) => !refusees.has(c.cle));
  const avecCorrection = new Set(corrections.map((c) => c.cle));

  const appliquer = async () => {
    if (!choisies.length || application) return;
    setApplication("en-cours");
    setErreur(null);
    const changements: Changement[] = choisies.map((c) =>
      c.texte && c.changement.cible === "bloc"
        ? { ...c.changement, attrs: { ...c.changement.attrs, [c.texte.attribut]: (textes[c.cle] ?? c.texte.valeur).trim() } }
        : c.changement,
    );
    const r = await appliquerCorrections(article.id, changements);
    setApplication(null);
    if (!r.ok) return setErreur(r.message);
    setAnnonce(`${r.modifies} correction${r.modifies > 1 ? "s" : ""} appliquée${r.modifies > 1 ? "s" : ""} et enregistrée${r.modifies > 1 ? "s" : ""}${statutArticle === "PUBLIE" ? " (déjà visibles sur le site)" : ""}. Nouvelle vérification…`);
    setRefusees(new Set());
    setTextes({});
    setResultats(null);
    rechargement.current = true; // l'iframe de travail rechargée relance le contrôle
    setVersion((v) => v + 1);
    router.refresh(); // contenu à jour pour les prochaines propositions
  };

  const publier = async () => {
    if (publication) return;
    setPublication("en-cours");
    const r = await changerStatut(article.id, "PUBLIE");
    setPublication(null);
    if (!r.ok) return setErreur(r.message);
    setStatutArticle("PUBLIE");
    setAnnonce("Article publié.");
    router.refresh();
  };

  const resultatChoisi = resultatDe(ecranChoisi.largeur);
  const problemesChoisis = retenus(resultatChoisi);
  const masques = (resultatChoisi?.problemes.length ?? 0) - problemesChoisis.length;
  const comptesChoisis = compter(problemesChoisis);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <p className="max-w-[70ch] flex-1 text-sm text-texte-doux">
          L&apos;article est affiché tel que les lecteurs le verront, dans de vrais écrans de 320 à 1920 px. Le contrôle porte sur la dernière version
          enregistrée. Il signale les problèmes et propose des corrections, appliquées seulement après votre validation.
        </p>
        <button type="button" onClick={() => void verifier()} disabled={Boolean(progression)} className={cn(classesBouton.principal, "h-11")}>
          {progression ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          Vérifier le responsive
        </button>
      </div>

      {dernier?.modifieDepuis && !resultats && (
        <p className="flex items-center gap-2 border-l-4 border-or bg-or-clair px-4 py-2 text-sm">
          <TriangleAlert className="size-4 shrink-0 text-or-fonce" aria-hidden /> L&apos;article a été modifié depuis le dernier contrôle.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border border-ligne bg-fond px-4 py-3 text-sm">
        <span className="font-semibold">Écran :</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Écran du rapport">
          {ECRANS.map((e) => (
            <button
              key={e.largeur}
              type="button"
              aria-pressed={choix === e.largeur}
              onClick={() => setChoix(e.largeur)}
              className={cn("h-8 border px-2.5 text-xs", choix === e.largeur ? "border-noir bg-noir font-semibold text-or" : "border-ligne bg-fond hover:border-encre")}
            >
              {e.largeur} px
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2">
          <input type="radio" name="ecran" checked={choix === "libre"} onChange={() => setChoix("libre")} className="accent-[var(--or)]" />
          Largeur libre
          <input
            type="number"
            min={280}
            max={2560}
            value={largeurLibre}
            onChange={(e) => {
              setLargeurLibre(Math.min(2560, Math.max(280, Number(e.target.value) || 280)));
              setChoix("libre");
            }}
            className="h-8 w-20 border border-ligne bg-fond px-2"
          />
          px
        </label>
        <div className="inline-flex border border-ligne" role="group" aria-label="Orientation">
          {(["portrait", "paysage"] as const).map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={orientation === o}
              onClick={() => setOrientation(o)}
              className={cn("h-8 px-3 text-xs capitalize", orientation === o ? "bg-noir text-or" : "bg-fond hover:bg-fond-2")}
            >
              {o}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2">
          Zoom
          <select value={zoom} onChange={(e) => setZoom(e.target.value as Zoom)} className="h-8 border border-ligne bg-fond px-2">
            <option value="ajuste">Ajusté</option>
            <option value="0.5">50 %</option>
            <option value="1">100 %</option>
          </select>
        </label>
        <span className="text-xs text-texte-doux sm:ml-auto" aria-live="polite">
          {progression ? `Vérification : ${progression}` : verifieLe ? `Vérifié le ${new Date(verifieLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}` : "Pas encore vérifié"}
        </span>
      </div>

      {erreur && <p className="border-l-4 border-danger bg-danger/10 px-4 py-2 text-sm text-danger">{erreur}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {ecrans.map((e, i) => {
          const r = resultatDe(e.largeur);
          const st = r ? statut(compter(retenus(r))) : null;
          const actif = choix === ECRANS[i].largeur;
          return (
            <button
              key={e.largeur}
              type="button"
              onClick={() => setChoix(ECRANS[i].largeur)}
              aria-pressed={actif}
              className={cn("min-h-11 bg-fond px-3 py-2 text-left", actif ? "border-2 border-noir" : "border border-ligne hover:border-encre")}
            >
              <span className="block text-xs text-texte-doux">{e.profil}</span>
              <span className="block text-base font-bold">{e.largeur} px</span>
              <span className={cn("mt-1 block text-xs font-bold", st ? COULEURS_STATUT[st] : "text-texte-doux")}>{st ? LIBELLES_STATUT[st] : "Non vérifié"}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-7 overflow-x-auto bg-fond-2 p-5 ring-1 ring-ligne" data-defilement>
        {affiches.map((e) => {
          const echelle = zoom === "ajuste" ? Math.min(1, AJUSTE[e.type] / e.largeur) : Number(zoom);
          const r = resultatDe(e.largeur);
          const c = r ? compter(retenus(r)) : null;
          return (
            <figure key={`${e.largeur}-${e.hauteur}`} className="m-0 flex shrink-0 flex-col gap-2">
              <figcaption className="text-xs font-semibold">
                {e.largeur} × {e.hauteur} · {e.profil}
                {c && (
                  <span className={COULEURS_STATUT[statut(c)]}>
                    {" "}· {c.erreur ? `${c.erreur} erreur${c.erreur > 1 ? "s" : ""}` : c.avertissement ? `${c.avertissement} avertissement${c.avertissement > 1 ? "s" : ""}` : "conforme"}
                  </span>
                )}
              </figcaption>
              <div
                className={cn("overflow-hidden bg-noir", e.type === "ordinateur" ? "rounded-md p-1.5" : "rounded-2xl p-2")}
                style={{ width: e.largeur * echelle + (e.type === "ordinateur" ? 12 : 16) }}
              >
                <div style={{ width: e.largeur * echelle, height: e.hauteur * echelle }} className="overflow-hidden bg-fond">
                  <iframe
                    ref={(el) => {
                      if (el) cadres.current.set(e.largeur, el);
                      else cadres.current.delete(e.largeur);
                    }}
                    src={src}
                    title={`Aperçu ${e.largeur} px`}
                    onLoad={(ev) => marquerBlocs(ev.currentTarget, retenus(resultatDe(e.largeur)))}
                    style={{ width: e.largeur, height: e.hauteur, transform: `scale(${echelle})`, transformOrigin: "0 0" }}
                    className="block border-0"
                  />
                </div>
              </div>
            </figure>
          );
        })}
      </div>

      {annonce && (
        <p role="status" className="flex items-center gap-2 border-l-4 border-succes bg-succes/10 px-4 py-2 text-sm font-semibold text-succes">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {annonce}
        </p>
      )}

      {resultats && (
        <section className="space-y-4 border-2 border-or bg-fond p-5" aria-labelledby="corrections-titre">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="corrections-titre" className="flex items-center gap-2 text-lg font-bold">
              <Wand2 className="size-5 text-or-fonce" aria-hidden /> Corrections proposées
            </h2>
            {statutArticle !== "PUBLIE" && (
              <button type="button" onClick={() => void publier()} disabled={Boolean(publication || application)} className={cn(classesBouton.secondaire, "h-10")}>
                {publication ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Publier l&apos;article
              </button>
            )}
          </div>
          {corrections.length === 0 ? (
            <p className="text-sm text-texte-doux">
              Aucune correction automatique à proposer.
              {resultats.some((r) => retenus(r).length) ? " Les alertes restantes demandent un choix de la rédaction : voir le conseil de chacune dans le rapport." : ""}
            </p>
          ) : (
            <>
              <p className="text-sm text-texte-doux">
                Chaque correction change un réglage du bloc (taille, interligne, cadrage…), jamais le texte. Décochez celles que vous ne voulez pas, puis
                appliquez : l&apos;article est enregistré (une version est créée, annulable depuis l&apos;historique) et vérifié de nouveau.
              </p>
              <ul className="divide-y divide-ligne border border-ligne">
                {corrections.map((c) => {
                  const coche = !refusees.has(c.cle);
                  return (
                    <li key={c.cle} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={coche}
                        onChange={() =>
                          setRefusees((r) => {
                            const n = new Set(r);
                            if (n.has(c.cle)) n.delete(c.cle);
                            else n.add(c.cle);
                            return n;
                          })
                        }
                        className="mt-0.5 size-4 accent-[var(--or)]"
                        aria-label={c.libelle}
                      />
                      <span className="w-36 shrink-0 font-semibold">{libelleBloc(c.bloc)}</span>
                      <span className="min-w-0 flex-1 basis-64">
                        {c.libelle}
                        <span className="block text-xs text-texte-doux">Corrige : {REGLES[c.code].titre.toLowerCase()}</span>
                        {c.texte && coche && (
                          <input
                            value={textes[c.cle] ?? c.texte.valeur}
                            maxLength={250}
                            onChange={(e) => setTextes((t) => ({ ...t, [c.cle]: e.target.value }))}
                            aria-label={c.texte.libelle}
                            placeholder={c.texte.libelle}
                            className="mt-1.5 h-8 w-full border border-ligne bg-fond px-2 text-xs"
                          />
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void appliquer()} disabled={!choisies.length || Boolean(application || progression)} className={cn(classesBouton.principal, "h-10")}>
                  {application ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}
                  Appliquer {choisies.length} correction{choisies.length > 1 ? "s" : ""}
                </button>
                <button type="button" onClick={() => setRefusees(new Set(refusees.size ? [] : corrections.map((c) => c.cle)))} className="text-xs font-semibold text-or-fonce underline hover:text-encre">
                  {refusees.size ? "Tout cocher" : "Tout décocher"}
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <section className="space-y-3 border border-ligne bg-fond p-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-lg font-bold">
            Rapport · {ecranChoisi.profil} {ecranChoisi.largeur} px
          </h2>
          {resultatChoisi && (
            <span className="text-sm text-texte-doux">
              {LIBELLES_STATUT[statut(comptesChoisis)]} · {comptesChoisis.erreur} erreur(s), {comptesChoisis.avertissement} avertissement(s), {comptesChoisis.information} information(s)
              {masques > 0 && ` · ${masques} alerte(s) volontaire(s) masquée(s)`}
            </span>
          )}
        </div>
        {!resultatChoisi ? (
          <p className="text-sm text-texte-doux">{progression ? "Vérification en cours…" : "Lancez « Vérifier le responsive » pour contrôler cet écran."}</p>
        ) : problemesChoisis.length === 0 ? (
          <p className="bg-succes/10 px-3 py-2 text-sm font-semibold text-succes">Aucun problème détecté sur cet écran.</p>
        ) : (
          <div className="overflow-x-auto" data-defilement>
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs text-texte-doux">
                  <th className="w-32 border-b border-ligne p-2 font-medium">Gravité</th>
                  <th className="w-40 border-b border-ligne p-2 font-medium">Bloc</th>
                  <th className="border-b border-ligne p-2 font-medium">Problème</th>
                  <th className="border-b border-ligne p-2 font-medium">Conseil</th>
                  <th className="w-56 border-b border-ligne p-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {problemesChoisis.map((p) => {
                  const cle = `${p.code}@${p.bloc ?? ""}@${p.element}`;
                  return (
                    <tr key={cle} className="align-top">
                      <td className="border-b border-ligne/60 p-2">
                        <span className={cn("inline-block px-2 py-0.5 text-xs font-semibold", STYLES_GRAVITE[p.gravite])}>{LIBELLES_GRAVITE[p.gravite]}</span>
                      </td>
                      <td className="border-b border-ligne/60 p-2 font-semibold">{libelleBloc(p.bloc)}</td>
                      <td className="border-b border-ligne/60 p-2">
                        <span className="font-semibold">{REGLES[p.code].titre}.</span> {p.message}
                      </td>
                      <td className="border-b border-ligne/60 p-2 text-texte-doux">{REGLES[p.code].conseil}</td>
                      <td className="border-b border-ligne/60 p-2">
                        {volontaire?.cle === cle ? (
                          <div className="space-y-1.5">
                            <input
                              autoFocus
                              value={volontaire.raison}
                              maxLength={300}
                              onChange={(ev) => setVolontaire({ cle, raison: ev.target.value })}
                              placeholder="Raison (facultatif)"
                              aria-label="Raison de l'exception"
                              className="h-8 w-full border border-ligne bg-fond px-2 text-xs"
                            />
                            <div className="flex gap-1.5">
                              <button type="button" onClick={() => void confirmerVolontaire(p)} className="h-8 bg-noir px-2.5 text-xs font-semibold text-or">
                                Confirmer
                              </button>
                              <button type="button" onClick={() => setVolontaire(null)} className="h-8 border border-ligne px-2.5 text-xs">
                                Annuler
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                            {avecCorrection.has(`${p.code}@${p.bloc ?? ""}`) && (
                              <a href="#corrections-titre" className="inline-flex items-center gap-1 bg-or-clair px-1.5 py-0.5 text-xs font-semibold text-[#7a4a00] dark:text-or-fonce">
                                <Wand2 className="size-3" aria-hidden /> Correction proposée
                              </a>
                            )}
                            {p.bloc && (
                              <Link href={`/admin/articles/${article.id}?bloc=${p.bloc}`} className="text-xs font-semibold text-or-fonce underline hover:text-encre">
                                Voir le bloc dans l&apos;éditeur
                              </Link>
                            )}
                            <button type="button" onClick={() => setVolontaire({ cle, raison: "" })} className="border border-ligne px-2 py-1 text-xs hover:border-encre">
                              Marquer volontaire
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3 border border-ligne bg-fond p-5">
        <h2 className="text-lg font-bold">Exceptions de l&apos;équipe</h2>
        <p className="text-sm text-texte-doux">
          Une alerte marquée « volontaire » est partagée avec tous les rédacteurs, sur tous les écrans. Elle n&apos;est plus comptée dans le bilan, mais
          reste visible ici avec son auteur et sa raison.
        </p>
        {exceptions.length === 0 ? (
          <p className="text-sm text-texte-doux">Aucune exception pour cet article.</p>
        ) : (
          <ul className="space-y-2">
            {exceptions.map((x) => {
              const regle = REGLES[x.code as keyof typeof REGLES];
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-fond-2 px-3 py-2.5 text-sm">
                  {regle && <span className={cn("px-2 py-0.5 text-xs font-semibold", STYLES_GRAVITE[regle.gravite])}>{LIBELLES_GRAVITE[regle.gravite]}</span>}
                  <span className="font-semibold">{libelleBloc(x.bloc || null)}</span>
                  <span className="min-w-0 flex-1 basis-64">
                    {regle?.titre ?? x.code}
                    {x.raison && <span className="text-texte-doux"> · « {x.raison} »</span>}
                  </span>
                  <span className="text-xs text-texte-doux">
                    Marquée par {x.auteur} le {new Date(x.creeLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                  <button type="button" onClick={() => void annuler(x.id)} className="border border-ligne bg-fond px-2 py-1 text-xs hover:border-encre">
                    Annuler l&apos;exception
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Iframe de travail du diagnostic : hors de l'écran, redimensionnée écran par écran. */}
      <iframe
        ref={travail}
        src={src}
        title="Contrôle (iframe de travail)"
        aria-hidden
        tabIndex={-1}
        onLoad={() => {
          if (rechargement.current) {
            rechargement.current = false;
            void verifier();
          } else premierChargement();
        }}
        className="pointer-events-none fixed top-0 border-0 opacity-0"
        style={{ left: -20000, width: 320, height: 640 }}
      />
    </div>
  );
}
