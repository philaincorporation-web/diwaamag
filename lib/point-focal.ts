// Point focal d'une image : la partie à garder visible quand le site la recadre automatiquement
// (Une, cartes, page article, partage sur les réseaux), quel que soit l'écran.
// Stocké en texte « x,y » (pourcentages entiers 0-100 de l'image) ; module neutre (serveur et navigateur).

export type PointFocal = { x: number; y: number };

/** Sans point focal, le site garde le haut de l'image, centré (comportement historique). */
export const POINT_PAR_DEFAUT: PointFocal = { x: 50, y: 0 };

const borne = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

export function lirePointFocal(v: unknown): PointFocal | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,3}),(\d{1,3})$/.exec(v.trim());
  if (!m) return null;
  const x = Number(m[1]);
  const y = Number(m[2]);
  return x <= 100 && y <= 100 ? { x, y } : null;
}

export const ecrirePointFocal = (p: PointFocal) => `${borne(p.x)},${borne(p.y)}`;

/**
 * Valeur CSS `object-position` (avec `object-fit: cover`) : le point x % de l'image est aligné sur le point x % du
 * cadre. Le point focal reste donc toujours visible, et il est centré dès que le recadrage le permet.
 */
export function positionFocale(v: string | null | undefined) {
  const p = lirePointFocal(v) ?? POINT_PAR_DEFAUT;
  return `${p.x}% ${p.y}%`;
}

/** Cadres réels du site, pour les aperçus du studio et du formulaire d'article. */
export const CADRES_SITE = [
  { cle: "une-ordi", libelle: "Une — ordinateur", ratio: 853 / 540 },
  { cle: "une-mobile", libelle: "Une — téléphone", ratio: 390 / 380 },
  { cle: "article", libelle: "Page article", ratio: 16 / 9 },
  { cle: "carte", libelle: "Carte", ratio: 16 / 10 },
  { cle: "carte-compacte", libelle: "Carte compacte", ratio: 4 / 3 },
  { cle: "partage", libelle: "Partage réseaux sociaux", ratio: 1.91 },
] as const;
