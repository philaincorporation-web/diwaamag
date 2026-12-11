// Couche d'accès aux données publiques.
// Chaque lecture est mise en cache ('use cache') et étiquetée (cacheTag) : les pages publiques sont
// pré-rendues et servies instantanément, puis régénérées à la demande quand le back-office publie
// ou modifie un contenu (équivalent ISR avec Cache Components — cf. section 7.1).
// Toutes les lectures prennent la langue en paramètre : la version anglaise est servie quand elle existe,
// sinon le contenu original (français) est renvoyé avec l'indicateur `traduit: false`.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { TiptapDoc } from "@/lib/content";
import { avecDimensions } from "@/lib/dimensions-images";
import { dico, formatDate, type Langue } from "@/lib/i18n";
import { CLE_PARAMETRE_STYLES, cssStylesGlobaux, lireStyles } from "@/lib/styles-globaux";
import { ARTICLES_PAR_PANNEAU, MENU_PLUS, MENU_PRINCIPAL, RUBRIQUES_PAR_TYPE } from "@/config/navigation";

export const TAGS = {
  articles: "articles",
  article: (slug: string) => `article:${slug}`,
  rubriques: "rubriques",
  motsCles: "mots-cles",
  numeros: "numeros",
  commentaires: (articleId: string) => `commentaires:${articleId}`,
  parametres: "parametres",
  publicites: "publicites",
  stylesGlobaux: "styles-globaux",
} as const;

const PUBLIE = { statut: "PUBLIE" } satisfies Prisma.ArticleWhereInput;
const tri = [{ datePublication: "desc" as const }, { creeLe: "desc" as const }];

function selection(lang: Langue) {
  return {
    id: true,
    titre: true,
    slug: true,
    chapeau: true,
    imageUneUrl: true,
    imageUneAlt: true,
    imageUnePoint: true,
    type: true,
    datePublication: true,
    dateMiseAJour: true,
    tempsLecture: true,
    vues: true,
    partenaire: true,
    rubrique: { select: { nom: true, nomEn: true, slug: true, couleur: true } },
    auteur: { select: { id: true, nom: true } },
    traductions: { where: { langue: lang }, select: { titre: true, chapeau: true } },
  } satisfies Prisma.ArticleSelect;
}

type Brut = Prisma.ArticleGetPayload<{ select: ReturnType<typeof selection> }>;

function rubriqueLocale(r: { nom: string; nomEn: string | null; slug: string; couleur: string | null }, lang: Langue) {
  return { nom: lang === "en" && r.nomEn ? r.nomEn : r.nom, slug: r.slug, couleur: r.couleur };
}

function localiser(a: Brut, lang: Langue) {
  const t = lang === "fr" ? null : a.traductions[0];
  const { traductions, rubrique, ...reste } = a;
  void traductions;
  return {
    ...reste,
    titre: t?.titre ?? a.titre,
    chapeau: t?.chapeau ?? a.chapeau,
    rubrique: rubriqueLocale(rubrique, lang),
    traduit: lang === "fr" || Boolean(t),
  };
}

export type CarteArticle = ReturnType<typeof localiser>;

async function cartes(lang: Langue, args: Omit<Prisma.ArticleFindManyArgs, "select">) {
  const liste = await prisma.article.findMany({ ...args, select: selection(lang) });
  return liste.map((a) => localiser(a, lang));
}

/** CSS des styles globaux du texte (variables --sg-…), vide tant que la charte n'a pas été modifiée. */
export async function getCssStylesGlobaux() {
  "use cache";
  cacheTag(TAGS.stylesGlobaux);
  cacheLife("days");
  const p = await prisma.parametre.findUnique({ where: { cle: CLE_PARAMETRE_STYLES } });
  return cssStylesGlobaux(lireStyles(p?.valeur));
}

/** Toutes les rubriques (principales puis sous-rubriques), avec leur parente et leur nombre d'articles publiés. */
export async function getRubriques(lang: Langue) {
  "use cache";
  cacheTag(TAGS.rubriques, TAGS.articles);
  cacheLife("hours");
  const rubriques = await prisma.rubrique.findMany({
    orderBy: [{ famille: "asc" }, { ordre: "asc" }],
    include: { parent: { select: { slug: true } }, _count: { select: { articles: { where: PUBLIE } } } },
  });
  return rubriques.map((r) => ({
    ...rubriqueLocale(r, lang),
    id: r.id,
    famille: r.famille,
    ordre: r.ordre,
    parentSlug: r.parent?.slug ?? null,
    nbArticles: r._count.articles,
    description: lang === "en" && r.descriptionEn ? r.descriptionEn : r.description,
  }));
}

export async function getRubrique(slug: string, lang: Langue) {
  "use cache";
  cacheTag(TAGS.rubriques, TAGS.articles);
  cacheLife("hours");
  const r = await prisma.rubrique.findUnique({
    where: { slug },
    include: {
      parent: true,
      enfants: { orderBy: { ordre: "asc" }, include: { _count: { select: { articles: { where: PUBLIE } } } } },
      _count: { select: { articles: { where: PUBLIE } } },
    },
  });
  if (!r) return null;
  const parTypes = RUBRIQUES_PAR_TYPE[r.slug] ? await prisma.article.count({ where: { ...PUBLIE, type: RUBRIQUES_PAR_TYPE[r.slug] } }) : 0;
  return {
    ...rubriqueLocale(r, lang),
    famille: r.famille,
    description: lang === "en" && r.descriptionEn ? r.descriptionEn : r.description,
    sponsor: r.sponsorNom ? { nom: r.sponsorNom, lien: r.sponsorLien, logoUrl: r.sponsorLogoUrl } : null,
    parent: r.parent ? rubriqueLocale(r.parent, lang) : null,
    enfants: r.enfants.map((e) => ({ ...rubriqueLocale(e, lang), nbArticles: e._count.articles })),
    /** Articles publiés visibles sur la page (la rubrique, ses sous-rubriques et, le cas échéant, son type de contenu). */
    nbArticles: Math.max(r._count.articles + r.enfants.reduce((n, e) => n + e._count.articles, 0), parTypes),
  };
}

/** Filtre des articles d'une rubrique : la rubrique elle-même, ses sous-rubriques et son type de contenu associé. */
async function filtreRubrique(slug: string): Promise<Prisma.ArticleWhereInput> {
  const r = await prisma.rubrique.findUnique({ where: { slug }, select: { id: true, enfants: { select: { id: true } } } });
  const ids = r ? [r.id, ...r.enfants.map((e) => e.id)] : [];
  const type = RUBRIQUES_PAR_TYPE[slug];
  return { ...PUBLIE, OR: [{ rubriqueId: { in: ids } }, ...(type ? [{ type }] : [])] };
}

/** Articles du carrousel « À la une » (ordreUne), complétés par les plus récents si besoin. */
export async function getUne(lang: Langue, limite = 5): Promise<CarteArticle[]> {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  const une = await cartes(lang, { where: { ...PUBLIE, aLaUne: true }, orderBy: [{ ordreUne: "asc" }, ...tri], take: limite });
  if (une.length >= limite) return une;
  const complement = await cartes(lang, { where: { ...PUBLIE, id: { notIn: une.map((a) => a.id) } }, orderBy: tri, take: limite - une.length });
  return [...une, ...complement];
}

export async function getDernieres(lang: Langue, limite = 8, exclure: string[] = []) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  return cartes(lang, { where: { ...PUBLIE, id: { notIn: exclure } }, orderBy: tri, take: limite });
}

export async function getPlusLus(lang: Langue, limite = 5) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  return cartes(lang, { where: PUBLIE, orderBy: [{ vues: "desc" }, ...tri], take: limite });
}

export async function getArticlesRubrique(slug: string, lang: Langue, page = 1, parPage = 12) {
  "use cache";
  cacheTag(TAGS.articles, TAGS.rubriques);
  cacheLife("hours");
  const where = await filtreRubrique(slug);
  const [articles, total] = await Promise.all([
    cartes(lang, { where, orderBy: tri, take: parPage, skip: (page - 1) * parPage }),
    prisma.article.count({ where }),
  ]);
  return { articles, total, pages: Math.max(1, Math.ceil(total / parPage)) };
}

export async function getArticle(slug: string, lang: Langue) {
  "use cache";
  cacheTag(TAGS.articles, TAGS.article(slug));
  cacheLife("hours");
  const a = await prisma.article.findFirst({
    where: { ...PUBLIE, slug },
    include: {
      rubrique: true,
      auteur: { select: { id: true, nom: true, bio: true, avatarUrl: true } },
      motsCles: { include: { motCle: true } },
      traductions: { where: { langue: lang } },
    },
  });
  if (!a) return null;
  const t = lang === "fr" ? null : a.traductions[0];
  const { traductions, ...reste } = a;
  void traductions;
  return {
    ...reste,
    titre: t?.titre ?? a.titre,
    chapeau: t?.chapeau ?? a.chapeau,
    // Dimensions des images lues dans la médiathèque : place réservée avant chargement (DIWAA RESPONSIVE GUARD).
    contenu: await avecDimensions((t?.contenu ?? a.contenu) as unknown as TiptapDoc),
    metaTitre: t ? null : a.metaTitre,
    metaDescription: t ? t.chapeau.slice(0, 160) : a.metaDescription,
    rubrique: { ...a.rubrique, ...rubriqueLocale(a.rubrique, lang) },
    traduit: lang === "fr" || Boolean(t),
    traductionAuto: Boolean(t?.automatique),
  };
}

export async function getArticlesLies(articleId: string, rubriqueId: string, motCleIds: string[], lang: Langue, limite = 4) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  const lies = await cartes(lang, {
    where: { ...PUBLIE, id: { not: articleId }, OR: [{ rubriqueId }, { motsCles: { some: { motCleId: { in: motCleIds } } } }] },
    orderBy: tri,
    take: limite,
  });
  if (lies.length >= limite) return lies;
  const complement = await cartes(lang, {
    where: { ...PUBLIE, id: { notIn: [articleId, ...lies.map((a) => a.id)] } },
    orderBy: tri,
    take: limite - lies.length,
  });
  return [...lies, ...complement];
}

export async function getMotCle(slug: string, lang: Langue) {
  "use cache";
  cacheTag(TAGS.articles, TAGS.motsCles);
  cacheLife("hours");
  const motCle = await prisma.motCle.findUnique({ where: { slug } });
  if (!motCle) return null;
  const articles = await cartes(lang, { where: { ...PUBLIE, motsCles: { some: { motCleId: motCle.id } } }, orderBy: tri });
  return { motCle, articles };
}

export async function getMotsClesPopulaires(limite = 18) {
  "use cache";
  cacheTag(TAGS.articles, TAGS.motsCles);
  cacheLife("hours");
  const mots = await prisma.motCle.findMany({
    include: { _count: { select: { articles: { where: { article: PUBLIE } } } } },
  });
  return mots
    .filter((m) => m._count.articles > 0)
    .sort((a, b) => b._count.articles - a._count.articles)
    .slice(0, limite);
}

export async function getVideos(lang: Langue, limite = 12) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  return cartes(lang, { where: { ...PUBLIE, type: "VIDEO" }, orderBy: tri, take: limite });
}

/** Articles d'un type de contenu (page « Interviews & Portraits »), paginés. */
export async function getArticlesType(type: "INTERVIEW" | "DOSSIER", lang: Langue, page = 1, parPage = 12) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  const where = { ...PUBLIE, type } satisfies Prisma.ArticleWhereInput;
  const [articles, total] = await Promise.all([
    cartes(lang, { where, orderBy: tri, take: parPage, skip: (page - 1) * parPage }),
    prisma.article.count({ where }),
  ]);
  return { articles, total, pages: Math.max(1, Math.ceil(total / parPage)) };
}

const premierePhrase = (texte: string | null) => {
  if (!texte) return null;
  const phrase = texte.split(/(?<=[.!?])\s/)[0];
  return phrase.length > 140 ? `${phrase.slice(0, 137).replace(/\s+\S*$/, "")}…` : phrase;
};

/**
 * Navigation du site : menu principal (avec sous-rubriques et articles de chaque Mega Menu) et menu « Plus ».
 * Une seule lecture mise en cache, chargée avec la page : aucun appel au serveur au survol des rubriques.
 */
export async function getNavigation(lang: Langue) {
  "use cache";
  cacheTag(TAGS.rubriques, TAGS.articles);
  cacheLife("hours");
  const t = dico(lang);
  const rubriques = await getRubriques(lang);
  const principalesBrutes = rubriques.filter((r) => !r.parentSlug);
  const parSlug = new Map(principalesBrutes.map((r) => [r.slug, r]));
  const sousDe = (slug: string) => rubriques.filter((r) => r.parentSlug === slug).map((s) => ({ nom: s.nom, slug: s.slug, nbArticles: s.nbArticles }));

  const principales = await Promise.all(
    MENU_PRINCIPAL.filter((slug) => parSlug.has(slug)).map(async (slug) => {
      const r = parSlug.get(slug)!;
      const where = await filtreRubrique(slug);
      const [recents, plusLus, total] = await Promise.all([
        prisma.article.findMany({
          where,
          orderBy: tri,
          take: ARTICLES_PAR_PANNEAU,
          select: {
            id: true, slug: true, titre: true, type: true, imageUneUrl: true, imageUneAlt: true, imageUnePoint: true, datePublication: true,
            rubrique: { select: { slug: true, nom: true, nomEn: true } },
            traductions: { where: { langue: lang }, select: { titre: true } },
          },
        }),
        prisma.article.findMany({
          where: { ...where, vues: { gt: 0 } },
          orderBy: [{ vues: "desc" }, ...tri],
          take: 4,
          select: { slug: true, titre: true, traductions: { where: { langue: lang }, select: { titre: true } } },
        }),
        prisma.article.count({ where }),
      ]);
      const titre = (a: { titre: string; traductions: { titre: string }[] }) => (lang === "fr" ? a.titre : a.traductions[0]?.titre ?? a.titre);
      return {
        nom: r.nom,
        slug,
        accroche: premierePhrase(r.description),
        sous: sousDe(slug),
        total,
        articles: recents.map((a) => ({
          slug: a.slug,
          titre: titre(a),
          type: a.type === "ACTUALITE" ? null : t.types[a.type],
          image: a.imageUneUrl,
          alt: a.imageUneAlt ?? "",
          point: a.imageUnePoint,
          date: formatDate(lang, a.datePublication),
          rubriqueSlug: a.rubrique.slug,
          rubriqueNom: lang === "en" && a.rubrique.nomEn ? a.rubrique.nomEn : a.rubrique.nom,
        })),
        plusLus: plusLus.map((a) => ({ slug: a.slug, titre: titre(a) })),
      };
    }),
  );

  const pages: Record<string, { nom: string; description: string }> = {
    interviews: { nom: t.interviewsPortraits, description: t.descInterviews },
    videos: { nom: t.diwaaTv, description: t.descVideos },
    veille: { nom: t.veilleMedia, description: t.descVeille },
    numeros: { nom: t.numeros, description: t.descNumeros },
  };
  const plus = MENU_PLUS.flatMap((e) => {
    if ("page" in e) return [{ nom: pages[e.cle].nom, href: e.page, description: pages[e.cle].description }];
    const r = parSlug.get(e.rubrique);
    return r ? [{ nom: r.nom, href: `/rubrique/${r.slug}`, description: premierePhrase(r.description) ?? "" }] : [];
  });
  // Rubrique principale créée au back-office mais placée nulle part : ajoutée à « Plus » pour rester accessible.
  const placees = new Set<string>([...MENU_PRINCIPAL, ...MENU_PLUS.flatMap((e) => ("rubrique" in e ? [e.rubrique] : []))]);
  for (const r of principalesBrutes) {
    if (!placees.has(r.slug)) plus.push({ nom: r.nom, href: `/rubrique/${r.slug}`, description: premierePhrase(r.description) ?? "" });
  }
  return { principales, plus };
}

export type Navigation = Awaited<ReturnType<typeof getNavigation>>;

export async function getAuteur(id: string, lang: Langue) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("hours");
  const auteur = await prisma.admin.findUnique({ where: { id }, select: { id: true, nom: true, bio: true, avatarUrl: true } });
  if (!auteur) return null;
  const articles = await cartes(lang, { where: { ...PUBLIE, auteurId: id }, orderBy: tri });
  return { auteur, articles };
}

function numeroLocal<T extends { titre: string; titreEn: string | null; edito: string | null; editoEn: string | null }>(n: T, lang: Langue) {
  return { ...n, titre: lang === "en" && n.titreEn ? n.titreEn : n.titre, edito: lang === "en" && n.editoEn ? n.editoEn : n.edito };
}

export async function getNumeros(lang: Langue) {
  "use cache";
  cacheTag(TAGS.numeros);
  cacheLife("days");
  const numeros = await prisma.numero.findMany({
    where: { publie: true },
    orderBy: { mois: "desc" },
    include: { _count: { select: { articles: true } } },
  });
  return numeros.map((n) => numeroLocal(n, lang));
}

export async function getNumero(slug: string, lang: Langue) {
  "use cache";
  cacheTag(TAGS.numeros, TAGS.articles);
  cacheLife("days");
  const n = await prisma.numero.findFirst({
    where: { slug, publie: true },
    include: { articles: { where: { article: PUBLIE }, orderBy: { ordre: "asc" }, include: { article: { select: selection(lang) } } } },
  });
  if (!n) return null;
  return { ...numeroLocal(n, lang), articles: n.articles.map((x) => localiser(x.article, lang)) };
}

export async function getCommentaires(articleId: string) {
  "use cache";
  cacheTag(TAGS.commentaires(articleId));
  cacheLife("hours");
  // L'adresse e-mail n'est jamais sélectionnée : elle ne doit pas sortir du back-office.
  return prisma.commentaire.findMany({
    where: { articleId, statut: "APPROUVE", parentId: null },
    orderBy: { creeLe: "asc" },
    select: {
      id: true,
      nom: true,
      message: true,
      lien: true,
      creeLe: true,
      reponses: {
        where: { statut: "APPROUVE" },
        orderBy: { creeLe: "asc" },
        select: { id: true, nom: true, message: true, lien: true, creeLe: true },
      },
    },
  });
}

export async function rechercher(q: string, lang: Langue, limite = 30) {
  "use cache";
  cacheTag(TAGS.articles);
  cacheLife("minutes");
  const terme = q.trim();
  if (terme.length < 2) return [];
  const contient = { contains: terme, mode: "insensitive" as const };
  return cartes(lang, {
    where: {
      ...PUBLIE,
      OR: [
        { titre: contient },
        { chapeau: contient },
        { traductions: { some: { OR: [{ titre: contient }, { chapeau: contient }] } } },
        { motsCles: { some: { motCle: { nom: contient } } } },
        { rubrique: { OR: [{ nom: contient }, { nomEn: contient }] } },
      ],
    },
    orderBy: tri,
    take: limite,
  });
}

/** Utilisé par le plan du site, le flux RSS et generateStaticParams. */
export async function getIndexPublic() {
  "use cache";
  cacheTag(TAGS.articles, TAGS.rubriques, TAGS.numeros, TAGS.motsCles);
  cacheLife("hours");
  const [articles, rubriques, numeros, motsCles, auteurs] = await Promise.all([
    cartes("fr", { where: PUBLIE, orderBy: tri }),
    // Rubriques principales, et sous-rubriques seulement quand elles ont des articles (pas de pages vides indexées).
    prisma.rubrique.findMany({ where: { OR: [{ parentId: null }, { articles: { some: PUBLIE } }] }, select: { slug: true } }),
    prisma.numero.findMany({ where: { publie: true }, select: { slug: true, mois: true } }),
    prisma.motCle.findMany({ select: { slug: true } }),
    prisma.admin.findMany({ where: { articles: { some: PUBLIE } }, select: { id: true } }),
  ]);
  return { articles, rubriques, numeros, motsCles, auteurs };
}

export type EmplacementPublicite =
  | "HAUT_PAGE"
  | "ACCUEIL"
  | "ARTICLE_HAUT"
  | "ARTICLE_MILIEU"
  | "ARTICLE_BAS"
  | "BARRE_LATERALE"
  | "SPONSORS"
  | "NEWSLETTER"
  | "PARRAINAGE"
  | "DEMI_PAGE"
  | "RUBRIQUE_LISTE";
export type PubliciteAffichee = {
  id: string;
  annonceur: string;
  /** Bloc visé (parrainages, bannière des rubriques) ; null = sans ciblage. */
  cible: string | null;
  imageUrl: string;
  imageMobileUrl: string | null;
  imageAlt: string;
  imageAltEn: string | null;
  langue: "TOUTES" | "FR" | "EN";
  priorite: "PREMIUM" | "STANDARD" | "REMPLISSAGE";
  /** ART-02 : diffusée dans tous les articles, dans les premières transitions. */
  obligatoire: boolean;
  debut: number | null;
  fin: number | null;
};

/**
 * Campagnes actives par emplacement. Les dates de début et de fin sont transmises au navigateur,
 * qui filtre et fait tourner les campagnes : les pages restent en cache.
 */
export async function getPublicites(): Promise<Record<EmplacementPublicite, PubliciteAffichee[]>> {
  "use cache";
  cacheTag(TAGS.publicites);
  cacheLife("hours");
  const liste = await prisma.publicite.findMany({
    where: { actif: true, OR: [{ fin: null }, { fin: { gt: new Date(Date.now() - 86_400_000) } }] },
    orderBy: { creeLe: "asc" },
  });
  const parEmplacement = {
    HAUT_PAGE: [],
    ACCUEIL: [],
    ARTICLE_HAUT: [],
    ARTICLE_MILIEU: [],
    ARTICLE_BAS: [],
    BARRE_LATERALE: [],
    SPONSORS: [],
    NEWSLETTER: [],
    PARRAINAGE: [],
    DEMI_PAGE: [],
    RUBRIQUE_LISTE: [],
  } as Record<EmplacementPublicite, PubliciteAffichee[]>;
  for (const p of liste) {
    parEmplacement[p.emplacement].push({
      id: p.id,
      annonceur: p.annonceur,
      cible: p.cible,
      imageUrl: p.imageUrl,
      imageMobileUrl: p.imageMobileUrl,
      imageAlt: p.imageAlt,
      imageAltEn: p.imageAltEn,
      langue: p.langue,
      priorite: p.priorite,
      obligatoire: p.obligatoire,
      debut: p.debut?.getTime() ?? null,
      fin: p.fin?.getTime() ?? null,
    });
  }
  return parEmplacement;
}

/** Chiffres publics du magazine (page « Annonceurs »). */
export async function getChiffresMagazine() {
  "use cache";
  cacheTag(TAGS.articles, TAGS.rubriques, TAGS.numeros);
  cacheLife("days");
  const [articles, rubriques, numeros] = await Promise.all([
    prisma.article.count({ where: PUBLIE }),
    prisma.rubrique.count(),
    prisma.numero.count({ where: { publie: true } }),
  ]);
  return { articles, rubriques, numeros };
}
