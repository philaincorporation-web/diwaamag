// Vraies dimensions des images d'un article, lues dans la médiathèque (DIWAA RESPONSIVE GUARD, phase 1).
// Les blocs image n'enregistrent pas leurs dimensions : sans elles, chaque image réservait un cadre 3:2 et la
// page sautait au chargement d'une photo en hauteur. Rien n'est écrit en base : les dimensions sont ajoutées
// au moment de l'affichage (attributs largeur / hauteur), pour les anciens articles comme pour les imports PDF.
import "server-only";
import { prisma } from "@/lib/db";
import type { TiptapDoc, TiptapNode } from "@/lib/content";

function sourcesImages(n: TiptapNode, acc: Set<string>) {
  if (n.type === "image" && typeof n.attrs?.src === "string" && !(n.attrs.largeur && n.attrs.hauteur)) acc.add(n.attrs.src);
  n.content?.forEach((c) => sourcesImages(c, acc));
  return acc;
}

function completer(n: TiptapNode, dims: Map<string, { largeur: number; hauteur: number }>): TiptapNode {
  const d = n.type === "image" && typeof n.attrs?.src === "string" ? dims.get(n.attrs.src) : undefined;
  return {
    ...n,
    ...(d && !(n.attrs?.largeur && n.attrs?.hauteur) && { attrs: { ...n.attrs, largeur: d.largeur, hauteur: d.hauteur } }),
    ...(n.content && { content: n.content.map((c) => completer(c, dims)) }),
  };
}

/** Le document avec les dimensions des images connues de la médiathèque (les autres restent inchangées). */
export async function avecDimensions<T extends TiptapDoc | null | undefined>(doc: T): Promise<T> {
  if (!doc?.content) return doc;
  const sources = [...sourcesImages(doc as unknown as TiptapNode, new Set())];
  if (!sources.length) return doc;
  const medias = await prisma.media.findMany({
    where: { url: { in: sources.slice(0, 200) }, largeur: { not: null }, hauteur: { not: null } },
    select: { url: true, largeur: true, hauteur: true },
  });
  if (!medias.length) return doc;
  const dims = new Map(medias.map((m) => [m.url, { largeur: m.largeur!, hauteur: m.hauteur! }]));
  return completer(doc as unknown as TiptapNode, dims) as unknown as T;
}
