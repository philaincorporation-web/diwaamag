// DIWAA IMAGE STUDIO — lecture de l'original d'un média, sans jamais le modifier.
// Seules deux origines sont lues : un fichier du dossier public du site (/uploads, /images…) et Cloudinary
// (res.cloudinary.com, en HTTPS). Toute autre adresse est refusée (pas de requête vers un serveur arbitraire).
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ErreurImage, POIDS_MAX } from "@/lib/image-studio/traitement";
import { sourceAutorisee } from "@/lib/image-studio/adresses";
import { siteUrl } from "@/lib/format";

export { sourceAutorisee };

export async function lireOriginal(url: string): Promise<Buffer> {
  if (!sourceAutorisee(url)) throw new ErreurImage("Cette image n'est pas hébergée par le site : elle ne peut pas être retouchée ici.");
  if (url.startsWith("/")) {
    const racine = path.join(process.cwd(), "public");
    const chemin = path.normalize(path.join(racine, decodeURIComponent(url.split(/[?#]/)[0])));
    if (!chemin.startsWith(racine + path.sep)) throw new ErreurImage("Chemin d'image invalide.");
    try {
      return await readFile(chemin);
    } catch {
      // En production (Vercel), les fichiers du dossier public ne sont pas sur le disque de la fonction :
      // ils sont lus par HTTP sur le site lui-même (adresse fixe : aucune autre destination possible).
      return telecharger(siteUrl(url.split(/[?#]/)[0]));
    }
  }
  return telecharger(url);
}

async function telecharger(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: "no-store", redirect: "error" }).catch(() => null);
  if (!res?.ok) throw new ErreurImage("Impossible de récupérer l'image originale.");
  const taille = Number(res.headers.get("content-length") || 0);
  if (taille > POIDS_MAX) throw new ErreurImage("Image trop lourde (40 Mo maximum).");
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > POIDS_MAX) throw new ErreurImage("Image trop lourde (40 Mo maximum).");
  return data;
}
