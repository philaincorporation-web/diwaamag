// DIWAA IMAGE STUDIO — adresses d'images (module neutre : serveur et navigateur).

/** Seules deux origines peuvent être retouchées : un fichier du site (/uploads, /images…) et Cloudinary en HTTPS. */
export function sourceAutorisee(url: string) {
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

/** Image de travail du navigateur : Cloudinary la livre réduite (2000 px, orientation EXIF appliquée). Le rendu
 *  final, lui, est toujours calculé sur l'original : la recette est exprimée en fractions, indépendante de la taille. */
export function urlTravail(url: string) {
  return url.startsWith("https://res.cloudinary.com/") ? url.replace("/image/upload/", "/image/upload/c_limit,w_2000,q_90/") : url;
}

/** Identifiant de stockage d'un original enregistré a posteriori dans la médiathèque. */
export function publicIdDepuisUrl(url: string) {
  if (url.startsWith("/")) return `local${url}`;
  const m = /\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i.exec(url);
  return m?.[1] ?? url;
}
