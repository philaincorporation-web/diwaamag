// API publique de liste d'articles, utilisée par la recherche instantanée de l'en-tête.
// GET /api/articles?q=ia&lang=en  |  GET /api/articles?rubrique=gabon&page=1  |  GET /api/articles
// Volontairement réduite (décision du 2026-12-13) : fiches courtes seulement (jamais le texte des articles),
// 20 résultats au plus, et nombre de requêtes limité par visiteur pour freiner l'aspiration automatique.
// L'ancienne API /api/articles/[slug], qui renvoyait l'article complet, a été supprimée.
import type { NextRequest } from "next/server";
import { getArticlesRubrique, getDernieres, rechercher, type CarteArticle } from "@/lib/data";
import { estLangue } from "@/lib/i18n";
import { adresseClient, autoriser } from "@/lib/limite-requetes";

const MAX_REQUETES = 60; // par minute et par visiteur : largement assez pour taper une recherche
const LIMITE_MAX = 20;

/** Seuls les champs affichés par la recherche instantanée. */
function fiche(a: CarteArticle) {
  return {
    slug: a.slug,
    titre: a.titre,
    imageUneUrl: a.imageUneUrl,
    datePublication: a.datePublication,
    rubrique: { nom: a.rubrique.nom, slug: a.rubrique.slug },
  };
}

export async function GET(request: NextRequest) {
  const accord = autoriser(`articles:${adresseClient(request.headers)}`, MAX_REQUETES, 60_000);
  if (!accord.ok) {
    return Response.json({ erreur: "Trop de requêtes, réessayez dans un instant." }, { status: 429, headers: { "Retry-After": String(accord.reessayerDans) } });
  }

  const p = request.nextUrl.searchParams;
  const lang = estLangue(p.get("lang")) ? (p.get("lang") as "fr" | "en") : "fr";
  const limite = Math.min(LIMITE_MAX, Math.max(1, Number(p.get("limite")) || 12));
  const page = Math.min(50, Math.max(1, Number(p.get("page")) || 1));
  const rubrique = p.get("rubrique");
  const q = p.get("q")?.slice(0, 100);

  if (q) {
    const articles = (await rechercher(q, lang, limite)).map(fiche);
    return Response.json({ articles, total: articles.length });
  }
  if (rubrique) {
    const { articles, total, pages } = await getArticlesRubrique(rubrique, lang, page, limite);
    return Response.json({ articles: articles.map(fiche), total, page, pages });
  }
  const articles = (await getDernieres(lang, limite)).map(fiche);
  return Response.json({ articles });
}
