"use client";

// Page « Styles du texte » : réglage des styles globaux (lib/styles-globaux.ts) avec un aperçu immédiat, au rendu
// du site (ordinateur ou téléphone). Rien n'est publié avant « Enregistrer ».

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import type { TiptapDoc } from "@/lib/content";
import { FAMILLES_STYLES, cssStylesComplet, lireStyles, valeurStyle, type ValeursStyles } from "@/lib/styles-globaux";
import { enregistrerStylesGlobaux } from "@/lib/actions/styles-globaux";
import { TexteRiche } from "@/components/site/texte-riche";
import { Segments } from "@/components/admin/controles-panneau";

const t = (text: string) => [{ type: "text", text }];
const EXEMPLE: TiptapDoc = {
  type: "doc",
  content: [
    { type: "paragraph", attrs: { styleTexte: "accroche" }, content: t("Le chapô ou la phrase d'accroche : ce que le lecteur doit savoir en premier, en deux lignes.") },
    {
      type: "paragraph",
      content: t(
        "Le corps du texte. Les paragraphes s'affichent avec la taille, l'interligne et l'alignement choisis ici, sur tous les articles. Sur téléphone, la césure automatique évite les grands blancs entre les mots quand le texte est justifié.",
      ),
    },
    { type: "heading", attrs: { level: 2 }, content: t("Un intertitre de partie") },
    { type: "paragraph", content: t("La suite du texte, après l'intertitre. Un réglage posé sur un bloc dans l'éditeur reste prioritaire sur ces styles.") },
    { type: "blockquote", content: [{ type: "paragraph", content: t("« Une citation ordinaire, avec son filet et son fond. »") }] },
    { type: "image", attrs: { src: "/images/mag/couverture-decembre-2025.jpg", alt: "Couverture du numéro de décembre 2025", title: "Une légende sous l'image", credit: "DIWA MAG", taille: "moyenne" } },
    { type: "heading", attrs: { level: 3 }, content: t("Un sous-intertitre") },
    { type: "paragraph", content: t("Un paragraphe de sous-partie.") },
    {
      type: "encadre",
      attrs: { style: "or" },
      content: [
        { type: "heading", attrs: { level: 3 }, content: t("À retenir") },
        { type: "bulletList", content: ["Premier point essentiel.", "Deuxième point."].map((x) => ({ type: "listItem", content: [{ type: "paragraph", content: t(x) }] })) },
      ],
    },
    { type: "encadre", attrs: { style: "doux" }, content: [{ type: "heading", attrs: { level: 3 }, content: t("Repère") }, { type: "paragraph", content: t("Un encadré sur fond clair.") }] },
  ],
};

const egales = (a: ValeursStyles, b: ValeursStyles) => JSON.stringify(lireStyles(a)) === JSON.stringify(lireStyles(b));

export function FormulaireStylesGlobaux({ initial }: { initial: ValeursStyles }) {
  const [enregistre, setEnregistre] = useState(initial);
  const [valeurs, setValeurs] = useState(initial);
  const [largeur, setLargeur] = useState<760 | 360>(760);
  const [etat, setEtat] = useState<{ type: "ok" | "erreur"; message: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const modifie = !egales(valeurs, enregistre);
  const css = useMemo(() => cssStylesComplet(valeurs, ".apercu-styles .corps-article"), [valeurs]);

  const changer = (famille: string, cle: string, v: string) => {
    setEtat(null);
    setValeurs((vs) => lireStyles({ ...vs, [famille]: { ...vs[famille], [cle]: v } }));
  };
  const reinitialiserFamille = (famille: string) => setValeurs((vs) => Object.fromEntries(Object.entries(vs).filter(([f]) => f !== famille)));

  const enregistrer = async () => {
    if (Object.keys(lireStyles(valeurs)).length === 0 && Object.keys(enregistre).length > 0 && !confirm("Revenir à la charte d'origine pour tous les articles ?")) return;
    setEnvoi(true);
    const r = await enregistrerStylesGlobaux(valeurs).catch(() => ({ ok: false as const, message: "Enregistrement impossible : vérifiez la connexion." }));
    setEnvoi(false);
    if (!r.ok) return setEtat({ type: "erreur", message: r.message });
    setEnregistre(r.valeurs);
    setValeurs(r.valeurs);
    setEtat({ type: "ok", message: "Styles enregistrés : ils s'appliquent à tous les articles du site." });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="space-y-4">
        {FAMILLES_STYLES.map((f) => {
          const change = Boolean(valeurs[f.cle]);
          return (
            <fieldset key={f.cle} className="border border-ligne bg-fond p-4">
              <legend className="sr-only">{f.libelle}</legend>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="font-titre text-sm uppercase tracking-[0.14em] text-or-fonce">{f.libelle}</p>
                  <p className="text-xs text-texte-doux">{f.description}</p>
                </div>
                {change && (
                  <button type="button" onClick={() => reinitialiserFamille(f.cle)} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold hover:text-or-fonce" title="Revenir à la charte d'origine pour cet élément">
                    <RotateCcw className="size-3.5" aria-hidden /> Charte
                  </button>
                )}
              </div>
              <div className="space-y-3">
                {f.proprietes.map((p) => (
                  <div key={p.cle} className="text-xs font-semibold">
                    <span className="mb-1 block">
                      {p.libelle}
                      {valeurStyle(valeurs, f, p) !== p.options[0].valeur && <span className="ml-1 font-normal text-or-fonce">· modifié</span>}
                    </span>
                    <Segments label={`${f.libelle} : ${p.libelle}`} valeur={valeurStyle(valeurs, f, p)} options={p.options} onChange={(v) => changer(f.cle, p.cle, v)} />
                  </div>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="space-y-3 xl:sticky xl:top-4 xl:self-start">
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm font-semibold">Aperçu (rendu du site)</p>
          {(
            [
              [760, "Ordinateur"],
              [360, "Téléphone"],
            ] as const
          ).map(([l, libelle]) => (
            <button key={l} type="button" aria-pressed={largeur === l} onClick={() => setLargeur(l)} className={cn("h-8 px-3 text-xs font-semibold", largeur === l ? "bg-noir text-or" : "border border-ligne hover:border-or")}>
              {libelle}
            </button>
          ))}
        </div>
        <style>{css}</style>
        <div className="apercu-styles max-h-[70vh] overflow-auto border border-ligne bg-fond-2 p-3">
          <div className="mx-auto bg-fond p-5" style={{ maxWidth: largeur }}>
            <TexteRiche doc={EXEMPLE} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={!modifie || envoi} onClick={() => void enregistrer()} className="h-10 bg-or px-5 text-sm font-semibold text-noir hover:bg-or-fonce disabled:opacity-40">
            {envoi ? "Enregistrement…" : "Enregistrer pour tout le site"}
          </button>
          <button type="button" disabled={!modifie || envoi} onClick={() => (setValeurs(enregistre), setEtat(null))} className="h-10 px-3 text-sm font-semibold hover:text-or-fonce disabled:opacity-40">
            Annuler les changements
          </button>
          <button type="button" disabled={envoi || Object.keys(valeurs).length === 0} onClick={() => (setValeurs({}), setEtat(null))} className="h-10 px-3 text-sm font-semibold text-texte-doux hover:text-or-fonce disabled:opacity-40">
            Tout revenir à la charte
          </button>
          {modifie && !etat && <span className="text-xs text-texte-doux">Modifications non enregistrées.</span>}
          {etat && (
            <span role={etat.type === "erreur" ? "alert" : "status"} className={cn("text-sm", etat.type === "erreur" ? "text-danger" : "text-succes")}>
              {etat.message}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
