"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Languages, Loader2, Save, Sparkles } from "lucide-react";
import { enregistrerTraduction, proposerTraductionAuto } from "@/lib/actions/traductions";
import { useFormulaire, useRaccourciEnregistrer } from "@/lib/hooks";
import type { TiptapDoc } from "@/lib/content";
import { EditeurRiche } from "@/components/admin/editeur-riche";
import { BandeauCopieLocale, effacerCopieLocale, useCopieLocale } from "@/components/admin/sauvegarde-locale";
import type { MediaLeger } from "@/components/admin/mediatheque";
import type { CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { classesBouton, classesChamp } from "@/components/admin/styles";
import { Message } from "@/components/admin/ui";
import { cn } from "@/lib/cn";

export function FormulaireTraduction({
  articleId,
  initial,
  medias,
  campagnes,
  autoDisponible,
}: {
  articleId: string;
  initial: { titre: string; chapeau: string; contenu: TiptapDoc; relue: boolean };
  medias: MediaLeger[];
  /** Campagnes de transition (ART-02) proposées dans les blocs « Publicité ». */
  campagnes: CampagneTransition[];
  autoDisponible: boolean;
}) {
  const [titre, setTitre] = useState(initial.titre);
  const [chapeau, setChapeau] = useState(initial.chapeau);
  const [contenu, setContenu] = useState<TiptapDoc>(initial.contenu);
  const [relue, setRelue] = useState(initial.relue);
  const [versionEditeur, setVersionEditeur] = useState(0);
  const [infoAuto, setInfoAuto] = useState<{ ok: boolean; message: string } | null>(null);
  const [traductionEnCours, demarrer] = useTransition();
  const [modifie, setModifie] = useState(false);
  const cleCopie = `traduction:${articleId}`;
  const { etat, onSubmit, enCours } = useFormulaire(enregistrerTraduction, {
    apresSucces: () => {
      effacerCopieLocale(cleCopie);
      setModifie(false);
    },
  });
  // Copie de secours dans le navigateur tant que la traduction n'est pas enregistrée.
  const saisie = useMemo(() => ({ titre, chapeau, contenu }), [titre, chapeau, contenu]);
  const copie = useCopieLocale(cleCopie, saisie, { titre: initial.titre, chapeau: initial.chapeau, contenu: initial.contenu }, modifie);
  const restaurerCopie = () => {
    const c = copie.restaurer();
    if (!c) return;
    setTitre(c.titre);
    setChapeau(c.chapeau);
    setContenu(c.contenu);
    setVersionEditeur((v) => v + 1);
    setModifie(true);
  };
  const formulaire = useRef<HTMLFormElement>(null);
  useRaccourciEnregistrer(formulaire);
  const e = etat?.erreurs ?? {};

  const traduireAuto = () =>
    demarrer(async () => {
      const r = await proposerTraductionAuto(articleId);
      setInfoAuto({ ok: r.ok, message: r.message });
      if (r.ok) {
        setTitre(r.titre);
        setChapeau(r.chapeau);
        setContenu(r.contenu);
        setRelue(false);
        setModifie(true);
        setVersionEditeur((v) => v + 1); // recharge l'éditeur avec le texte traduit
      }
    });

  return (
    <form ref={formulaire} onSubmit={onSubmit} onChange={() => setModifie(true)} className="space-y-5">
      <input type="hidden" name="articleId" value={articleId} />
      <input type="hidden" name="contenu" value={JSON.stringify(contenu)} />
      <Message etat={etat} />
      <Message etat={infoAuto} />
      {copie.retrouvee && <BandeauCopieLocale date={copie.retrouvee.date} onRestaurer={restaurerCopie} onIgnorer={copie.ignorer} />}

      <div className="flex flex-wrap items-center gap-3 border border-ligne bg-fond p-4">
        <Languages className="size-5 text-or-fonce" aria-hidden />
        <p className="flex-1 text-sm text-texte-doux">
          {autoDisponible
            ? "Partez d'une traduction automatique (DeepL) de la version française enregistrée, puis relisez-la."
            : "Traduction automatique non configurée : renseignez DEEPL_API_KEY pour l'activer. Vous pouvez saisir la traduction à la main."}
        </p>
        <button type="button" onClick={traduireAuto} disabled={!autoDisponible || traductionEnCours} className={classesBouton.secondaire}>
          {traductionEnCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          Traduire automatiquement
        </button>
      </div>

      <div>
        <label htmlFor="titre-en" className="mb-1 block text-sm font-semibold">Title (English) <span className="text-danger" aria-hidden>*</span></label>
        <input id="titre-en" name="titre" lang="en" value={titre} onChange={(ev) => setTitre(ev.target.value)} className={cn(classesChamp, "h-auto py-3 font-titre text-2xl tracking-tight font-semibold")} />
        {e.titre && <p className="mt-1 text-xs font-medium text-danger">{e.titre}</p>}
      </div>
      <div>
        <label htmlFor="chapeau-en" className="mb-1 block text-sm font-semibold">Standfirst (English) <span className="text-danger" aria-hidden>*</span></label>
        <textarea id="chapeau-en" name="chapeau" lang="en" rows={3} value={chapeau} onChange={(ev) => setChapeau(ev.target.value)} className={cn(classesChamp, "h-auto py-2 font-serif text-base")} />
        {e.chapeau && <p className="mt-1 text-xs font-medium text-danger">{e.chapeau}</p>}
      </div>
      <div lang="en">
        <p className="mb-1 text-sm font-semibold">Body (English)</p>
        <EditeurRiche
          key={versionEditeur}
          initial={contenu}
          medias={medias}
          campagnes={campagnes}
          onChange={(doc) => {
            setContenu(doc);
            setModifie(true);
          }}
          titre={titre}
          retour={<Message etat={etat} />}
          actions={
            <button disabled={enCours} className={classesBouton.or} data-raccourci title="Ctrl+S">
              {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Enregistrer
            </button>
          }
        />
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="relue" checked={relue} onChange={(ev) => setRelue(ev.target.checked)} className="size-4 accent-[var(--or)]" />
        Traduction relue par la rédaction (sinon, le site indique aux lecteurs qu&apos;il s&apos;agit d&apos;une traduction automatique)
      </label>
      <button disabled={enCours} className={classesBouton.or} data-raccourci title="Ctrl+S">
        {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Enregistrer la version anglaise
      </button>
    </form>
  );
}
