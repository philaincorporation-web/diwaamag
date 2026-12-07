"use client";

import { TAILLES_TITRE } from "@/lib/blocs";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormulaire, useMonte, useRaccourciEnregistrer } from "@/lib/hooks";
import { CalendarClock, Eye, Loader2, Save, Send, Star } from "lucide-react";
import { enregistrerArticle } from "@/lib/actions/articles";
import { slugify, type TiptapDoc } from "@/lib/content";
import { EditeurRiche } from "@/components/admin/editeur-riche";
import { BandeauCopieLocale, effacerCopieLocale, useCopieLocale } from "@/components/admin/sauvegarde-locale";
import { BandeauBrouillon, BandeauEdition, IndicateurBrouillon, PanneauConflit, supprimerBrouillon, useBrouillonServeur, type Saisie } from "@/components/admin/brouillon-serveur";
import { derniereVersion } from "@/lib/actions/brouillons";
import type { CampagneTransition } from "@/components/admin/encart-pub-editeur";
import { SelecteurMedia, type MediaLeger } from "@/components/admin/mediatheque";
import { classesBouton, classesChamp, Message } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { ApercusCadres, ChoixPointFocal } from "@/components/admin/point-focal";
import { BoutonRetoucher } from "@/components/admin/image-studio/modale";
import { sourceAutorisee } from "@/lib/image-studio/adresses";
import { BilanResponsive, type BilanResponsiveVue } from "@/components/admin/responsive-guard/bilan";

export type ArticleFormulaire = {
  id?: string;
  titre: string;
  slug: string;
  chapeau: string;
  contenu: TiptapDoc;
  rubriqueId: string;
  type: "ACTUALITE" | "INTERVIEW" | "DOSSIER" | "VIDEO";
  motsCles: string;
  imageUneUrl: string;
  imageUneAlt: string;
  imageUnePoint: string;
  videoUrl: string;
  partenaire: string;
  tailleTitre: string;
  aLaUne: boolean;
  metaTitre: string;
  metaDescription: string;
  dateProgrammee: string;
  statut: string;
};

function Libelle({ htmlFor, children, requis }: { htmlFor: string; children: React.ReactNode; requis?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">
      {children} {requis && <span className="text-danger" aria-hidden>*</span>}
    </label>
  );
}

/** Saisie en heure locale du navigateur, transmise au serveur en ISO (UTC) pour éviter tout décalage de fuseau. */
function versHeureLocale(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function ChampDateLocale(props: { id: string; name: string; iso: string }) {
  // Le fuseau du navigateur n'est connu qu'après hydratation.
  const monte = useMonte();
  if (!monte) return <input id={props.id} type="datetime-local" disabled className={classesChamp} />;
  return <ChampDateLocaleClient {...props} />;
}

function ChampDateLocaleClient({ id, name, iso }: { id: string; name: string; iso: string }) {
  const [local, setLocal] = useState(() => versHeureLocale(iso));
  const valeurIso = local ? new Date(local).toISOString() : "";
  return (
    <>
      <input id={id} type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} className={classesChamp} />
      <input type="hidden" name={name} value={valeurIso} />
    </>
  );
}

function Erreur({ texte }: { texte?: string }) {
  return texte ? <p className="mt-1 text-xs font-medium text-danger">{texte}</p> : null;
}

export function FormulaireArticle({
  article,
  rubriques,
  medias,
  motsClesExistants,
  campagnes,
  versionBase,
  brouillon,
  bilanResponsive = null,
}: {
  article: ArticleFormulaire;
  /** Dernier contrôle multi-écrans (DIWAA RESPONSIVE GUARD), affiché sous « Publication ». */
  bilanResponsive?: BilanResponsiveVue | null;
  rubriques: { id: string; nom: string; famille: string }[];
  medias: MediaLeger[];
  motsClesExistants: string[];
  /** Campagnes de transition (ART-02) proposées dans les blocs « Publicité ». */
  campagnes: CampagneTransition[];
  /** Dernière version enregistrée à l'ouverture (article existant) : base de la détection des conflits. */
  versionBase?: string;
  /** Brouillon automatique de ce rédacteur, différent de l'article enregistré. */
  brouillon?: (Saisie & { majLe: string; versionBase: string | null }) | null;
}) {
  const [modifie, setModifie] = useState(false);
  const cleCopie = `article:${article.id ?? "nouveau"}`;
  const [base, setBase] = useState<string | null>(versionBase ?? null);
  const champForcer = useRef<HTMLInputElement>(null);
  const { etat, onSubmit, enCours } = useFormulaire(enregistrerArticle, {
    apresSucces: (r) => {
      effacerCopieLocale(cleCopie);
      setModifie(false);
      setAlerte(false);
      setComparaison(null);
      if (r.versionBase) setBase(r.versionBase);
    },
  });
  const formulaire = useRef<HTMLFormElement>(null);
  useRaccourciEnregistrer(formulaire);
  const [contenu, setContenu] = useState<TiptapDoc>(article.contenu);
  const [titre, setTitre] = useState(article.titre);
  // Le slug suit le titre tant qu'il n'a pas été modifié à la main (toujours figé pour un article existant).
  const [slugManuel, setSlugManuel] = useState<string | null>(article.id ? article.slug : null);
  const slug = slugManuel ?? slugify(titre);
  const [image, setImage] = useState({ url: article.imageUneUrl, alt: article.imageUneAlt, point: article.imageUnePoint });
  const [chapeau, setChapeau] = useState(article.chapeau);
  const [type, setType] = useState(article.type);
  const e = etat?.erreurs ?? {};
  const [versionEditeur, setVersionEditeur] = useState(0);

  // Copie de secours dans le navigateur (titre, chapeau, contenu) tant que rien n'est enregistré.
  const saisie = useMemo(() => ({ titre, chapeau, contenu }), [titre, chapeau, contenu]);
  const copie = useCopieLocale(
    cleCopie,
    saisie,
    { titre: article.titre, chapeau: article.chapeau, contenu: article.contenu },
    modifie,
  );
  // Brouillon serveur : enregistrement automatique, brouillon retrouvé, autres rédacteurs, conflits.
  const auto = useBrouillonServeur({ articleId: article.id, saisie, modifie, versionBase: base });
  const [brouillonOffert, setBrouillonOffert] = useState(brouillon ?? null);
  const [alerte, setAlerte] = useState(false);
  const [comparaison, setComparaison] = useState<Parameters<typeof PanneauConflit>[0]["comparaison"]>(null);
  const reprendreBrouillon = () => {
    if (!brouillonOffert) return;
    setTitre(brouillonOffert.titre);
    setChapeau(brouillonOffert.chapeau);
    setContenu(brouillonOffert.contenu);
    // Le brouillon part de la version qu'il connaissait : un enregistrement plus récent sera signalé.
    setBase(brouillonOffert.versionBase ?? "");
    setVersionEditeur((v) => v + 1);
    setModifie(true);
    setBrouillonOffert(null);
  };
  const comparer = async () => {
    if (!article.id) return;
    const v = await derniereVersion(article.id);
    if (v) setComparaison({ titre: v.titre, contenu: v.contenu, par: v.par, le: v.le, maSaisie: saisie });
  };
  const recharger = async () => {
    if (article.id) await supprimerBrouillon(article.id);
    effacerCopieLocale(cleCopie);
    setModifie(false);
    setTimeout(() => window.location.reload(), 50);
  };
  // « Enregistrer ma version » : renvoie le formulaire avec le même bouton, en acceptant d'écraser.
  const conflit = etat?.conflit ?? (alerte && auto.edition.nouvelleVersion ? { par: auto.edition.nouvelleVersion.par, le: auto.edition.nouvelleVersion.le, intention: article.statut === "PUBLIE" ? "publier" : "brouillon" } : null);
  const forcerEnregistrement = () => {
    if (!conflit || !champForcer.current) return;
    const bouton = formulaire.current?.querySelector<HTMLButtonElement>(`button[name="intention"][value="${conflit.intention}"]`);
    // Le formulaire est lu au moment de l'envoi : le champ « forcer » ne vaut 1 que pour cet envoi-là.
    champForcer.current.value = "1";
    formulaire.current?.requestSubmit(bouton ?? undefined);
    champForcer.current.value = "";
  };
  const panneauConflit = conflit && article.id && (
    <PanneauConflit
      message={etat?.conflit ? etat.message : `${conflit.par} a enregistré une nouvelle version depuis votre ouverture de l'article.`}
      comparaison={comparaison}
      onComparer={comparer}
      onForcer={forcerEnregistrement}
      onRecharger={recharger}
      enCours={enCours}
    />
  );
  const bandeauEdition = article.id && !conflit && (
    <BandeauEdition
      edition={auto.edition}
      onComparer={() => {
        setAlerte(true);
        void comparer();
      }}
      onRecharger={recharger}
    />
  );

  const restaurerCopie = () => {
    const c = copie.restaurer();
    if (!c) return;
    setTitre(c.titre);
    setChapeau(c.chapeau);
    setContenu(c.contenu);
    setVersionEditeur((v) => v + 1); // recharge l'éditeur avec le contenu restauré
    setModifie(true);
  };
  // Un nouvel article vient d'être créé : sa copie « nouveau » n'a plus lieu d'être.
  useEffect(() => {
    if (article.id && new URLSearchParams(window.location.search).has("cree")) effacerCopieLocale("article:nouveau");
  }, [article.id]);

  // Avertit avant de quitter la page avec des modifications non enregistrées.
  useEffect(() => {
    if (!modifie) return;
    const avant = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [modifie]);

  const publie = article.statut === "PUBLIE";

  return (
    <form ref={formulaire} onSubmit={onSubmit} onChange={() => setModifie(true)} data-modifie={modifie || undefined} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <input type="hidden" name="id" value={article.id ?? ""} />
      <input type="hidden" name="contenu" value={JSON.stringify(contenu)} />
      <input type="hidden" name="imageUneUrl" value={image.url} />
      <input type="hidden" name="imageUnePoint" value={image.point} />
      {article.id && <input type="hidden" name="versionBase" value={base ?? ""} />}
      <input ref={champForcer} type="hidden" name="forcer" defaultValue="" />

      <div className="min-w-0 space-y-5">
        {!etat?.conflit && <Message etat={etat} />}
        {panneauConflit}
        {bandeauEdition}
        {brouillonOffert && (
          <BandeauBrouillon
            date={brouillonOffert.majLe}
            perime={(brouillonOffert.versionBase ?? "") !== (base ?? "")}
            onReprendre={reprendreBrouillon}
            onSupprimer={() => {
              if (article.id) void supprimerBrouillon(article.id);
              setBrouillonOffert(null);
            }}
          />
        )}
        {!brouillonOffert && copie.retrouvee && <BandeauCopieLocale date={copie.retrouvee.date} onRestaurer={restaurerCopie} onIgnorer={copie.ignorer} />}
        <div>
          <Libelle htmlFor="titre" requis>Titre</Libelle>
          <input
            id="titre"
            name="titre"
            value={titre}
            onChange={(ev) => setTitre(ev.target.value)}
            required
            className={cn(classesChamp, "h-auto py-3 font-titre text-2xl tracking-tight font-semibold")}
            placeholder="Titre de l'article"
          />
          <Erreur texte={e.titre} />
          <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">Taille du titre sur la page</span>
            <select name="tailleTitre" defaultValue={article.tailleTitre} className={cn(classesChamp, "h-9 w-auto py-0")}>
              {TAILLES_TITRE.map((t) => (
                <option key={t.valeur} value={t.valeur}>
                  {t.libelle}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-2 flex items-center gap-2 text-xs text-texte-doux">
            <span>/article/</span>
            <input
              name="slug"
              value={slug}
              onChange={(ev) => setSlugManuel(slugify(ev.target.value))}
              aria-label="Adresse (slug)"
              className="min-w-0 flex-1 border-b border-dashed border-ligne bg-transparent py-1 outline-none focus:border-or"
            />
          </div>
        </div>
        <div>
          <Libelle htmlFor="chapeau" requis>Chapeau</Libelle>
          <textarea
            id="chapeau"
            name="chapeau"
            rows={3}
            value={chapeau}
            onChange={(ev) => setChapeau(ev.target.value)}
            className={cn(classesChamp, "h-auto py-2 font-serif text-base")}
            placeholder="Le résumé accrocheur affiché sous le titre et sur les cartes."
          />
          <p className="mt-1 text-right text-xs text-texte-doux">{chapeau.length} / 600</p>
          <Erreur texte={e.chapeau} />
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">Contenu <span className="text-danger" aria-hidden>*</span></p>
          <EditeurRiche
            key={versionEditeur}
            initial={contenu}
            medias={medias}
            campagnes={campagnes}
            titre={titre}
            retour={
              <div className="space-y-2 empty:hidden">
                {!etat?.conflit && <Message etat={etat} />}
                {panneauConflit}
                {bandeauEdition}
              </div>
            }
            actions={
              <>
                <IndicateurBrouillon {...auto} className="mr-1" />
                {!publie && (
                  <button name="intention" value="brouillon" disabled={enCours} className={classesBouton.secondaire} data-raccourci title="Ctrl+S">
                    <Save className="size-4" aria-hidden /> Enregistrer
                  </button>
                )}
                <button name="intention" value="publier" disabled={enCours} className={classesBouton.or} {...(publie && { "data-raccourci": "", title: "Ctrl+S" })}>
                  {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                  {publie ? "Mettre à jour en ligne" : "Publier"}
                </button>
              </>
            }
            onChange={(doc) => {
              setContenu(doc);
              setModifie(true);
            }}
          />
          <Erreur texte={e.contenu} />
        </div>
        <details className="border border-ligne bg-fond p-4">
          <summary className="cursor-pointer text-sm font-semibold">Référencement (SEO)</summary>
          <div className="mt-4 space-y-4">
            <div>
              <Libelle htmlFor="metaTitre">Titre pour les moteurs de recherche</Libelle>
              <input id="metaTitre" name="metaTitre" defaultValue={article.metaTitre} maxLength={70} className={classesChamp} placeholder="Par défaut : le titre" />
              <Erreur texte={e.metaTitre} />
            </div>
            <div>
              <Libelle htmlFor="metaDescription">Description</Libelle>
              <textarea id="metaDescription" name="metaDescription" defaultValue={article.metaDescription} maxLength={160} rows={2} className={cn(classesChamp, "h-auto py-2")} placeholder="Par défaut : le chapeau" />
              <Erreur texte={e.metaDescription} />
            </div>
          </div>
        </details>
      </div>

      <aside className="space-y-5">
        <div className="space-y-3 border border-ligne bg-fond p-4">
          <p className="font-titre text-sm uppercase tracking-[0.14em]">Publication</p>
          <div className="grid gap-2">
            <button name="intention" value="publier" disabled={enCours} className={classesBouton.or} {...(publie && { "data-raccourci": "", title: "Ctrl+S" })}>
              {enCours ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              {publie ? "Mettre à jour en ligne" : "Publier maintenant"}
            </button>
            {!publie && (
              <button name="intention" value="brouillon" disabled={enCours} className={classesBouton.secondaire} data-raccourci title="Ctrl+S">
                <Save className="size-4" aria-hidden /> Enregistrer le brouillon
              </button>
            )}
            <IndicateurBrouillon {...auto} />
            {article.id && (
              <a href={`/admin/articles/${article.id}/apercu`} target="_blank" className={classesBouton.secondaire}>
                <Eye className="size-4" aria-hidden /> Aperçu (version enregistrée)
              </a>
            )}
          </div>
          {!publie && (
            <div className="border-t border-ligne pt-3">
              <Libelle htmlFor="dateProgrammee">Programmer la publication</Libelle>
              <ChampDateLocale id="dateProgrammee" name="dateProgrammee" iso={article.dateProgrammee} />
              <Erreur texte={e.dateProgrammee} />
              <button name="intention" value="programmer" disabled={enCours} className={cn(classesBouton.secondaire, "mt-2 w-full")}>
                <CalendarClock className="size-4" aria-hidden /> Programmer
              </button>
            </div>
          )}
          <label className="flex items-center gap-2 border-t border-ligne pt-3 text-sm font-semibold">
            <input type="checkbox" name="aLaUne" defaultChecked={article.aLaUne} className="size-4 accent-[var(--or)]" />
            <Star className="size-4 text-or-fonce" aria-hidden /> Mettre à la Une (carrousel)
          </label>
        </div>

        {article.id && <BilanResponsive articleId={article.id} controle={bilanResponsive} />}

        <div className="space-y-4 border border-ligne bg-fond p-4">
          <div>
            <Libelle htmlFor="rubriqueId" requis>Rubrique principale</Libelle>
            <select id="rubriqueId" name="rubriqueId" defaultValue={article.rubriqueId} required className={classesChamp}>
              <option value="">Choisir…</option>
              <optgroup label="Géographiques">
                {rubriques.filter((r) => r.famille === "GEOGRAPHIQUE").map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}
              </optgroup>
              <optgroup label="Thématiques">
                {rubriques.filter((r) => r.famille === "THEMATIQUE").map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}
              </optgroup>
            </select>
            <Erreur texte={e.rubriqueId} />
          </div>
          <div>
            <Libelle htmlFor="type">Type de contenu</Libelle>
            <select id="type" name="type" value={type} onChange={(ev) => setType(ev.target.value as ArticleFormulaire["type"])} className={classesChamp}>
              <option value="ACTUALITE">Article d&apos;actualité</option>
              <option value="INTERVIEW">Interview</option>
              <option value="DOSSIER">Dossier de fond</option>
              <option value="VIDEO">Vidéo</option>
            </select>
          </div>
          <div>
            <Libelle htmlFor="partenaire">Contenu partenaire (sponsorisé)</Libelle>
            <input id="partenaire" name="partenaire" defaultValue={article.partenaire} maxLength={120} placeholder="Nom du partenaire, sinon laisser vide" className={classesChamp} />
            <p className="mt-1 text-xs text-texte-doux">Rempli : l&apos;article porte la mention « Contenu partenaire » et n&apos;affiche aucune bannière publicitaire.</p>
          </div>
          {type === "VIDEO" && (
            <div>
              <Libelle htmlFor="videoUrl" requis>URL de la vidéo</Libelle>
              <input id="videoUrl" name="videoUrl" defaultValue={article.videoUrl} placeholder="https://www.youtube.com/watch?v=…" className={classesChamp} />
              <Erreur texte={e.videoUrl} />
            </div>
          )}
          <div>
            <Libelle htmlFor="motsCles">Mots-clés</Libelle>
            <input id="motsCles" name="motsCles" defaultValue={article.motsCles} list="liste-mots-cles" placeholder="IA, Cybersécurité, Gabon Digital" className={classesChamp} />
            <datalist id="liste-mots-cles">
              {motsClesExistants.map((m) => <option key={m} value={m} />)}
            </datalist>
            <p className="mt-1 text-xs text-texte-doux">Séparés par des virgules.</p>
          </div>
        </div>

        <div className="space-y-3 border border-ligne bg-fond p-4">
          <p className="text-sm font-semibold">Image de Une <span className="text-danger" aria-hidden>*</span></p>
          {image.url ? (
            <>
              <ChoixPointFocal
                src={image.url}
                alt={image.alt || "Aperçu de l'image de Une"}
                valeur={image.point || null}
                onChange={(v) => {
                  setImage((i) => ({ ...i, point: v ?? "" }));
                  setModifie(true);
                }}
              />
              <details className="group">
                <summary className="cursor-pointer text-xs font-semibold text-or-fonce">Aperçu sur les écrans du site</summary>
                <div className="mt-3">
                  <ApercusCadres src={image.url} point={image.point || null} />
                </div>
              </details>
            </>
          ) : (
            <div className="grid aspect-[16/10] place-items-center bg-fond-2 text-xs text-texte-doux">Aucune image</div>
          )}
          <div className="flex flex-wrap gap-2">
            <SelecteurMedia
              medias={medias}
              libelle={image.url ? "Changer" : "Choisir"}
              onChoisir={(m) => {
                setImage({ url: m.url, alt: m.texteAlternatif, point: m.pointFocal ?? "" });
                setModifie(true);
              }}
            />
            {image.url && (
              <button type="button" onClick={() => setImage({ url: "", alt: "", point: "" })} className={classesBouton.lien}>
                Retirer
              </button>
            )}
            {image.url && sourceAutorisee(image.url) && (
              <BoutonRetoucher
                url={image.url}
                alt={image.alt}
                libelle="Utiliser comme image de Une"
                className={classesBouton.secondaire}
                onUtiliser={(i) => {
                  setImage({ url: i.url, alt: i.alt || image.alt, point: i.pointFocal ?? "" });
                  setModifie(true);
                }}
              />
            )}
          </div>
          <Erreur texte={e.imageUneUrl} />
          <div>
            <Libelle htmlFor="imageUneAlt" requis>Texte alternatif</Libelle>
            <input
              id="imageUneAlt"
              name="imageUneAlt"
              value={image.alt}
              onChange={(ev) => setImage((i) => ({ ...i, alt: ev.target.value }))}
              placeholder="Décrivez l'image pour les lecteurs malvoyants"
              className={classesChamp}
            />
            <Erreur texte={e.imageUneAlt} />
          </div>
        </div>
      </aside>
    </form>
  );
}
