// Stockage d'une image produite par le studio : Cloudinary, ou public/uploads en développement sans Cloudinary.
import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { cloudinaryActif, dossierCloudinary, envoyerCloudinary } from "@/lib/cloudinary";
import { ErreurImage } from "@/lib/image-studio/traitement";

const TYPES_MIME = { webp: "image/webp", jpeg: "image/jpeg", png: "image/png" } as const;
const EXTENSIONS = { webp: ".webp", jpeg: ".jpg", png: ".png" } as const;

export async function stockerImage(buffer: Buffer, format: keyof typeof TYPES_MIME) {
  if (cloudinaryActif()) {
    const r = await envoyerCloudinary(new Blob([new Uint8Array(buffer)], { type: TYPES_MIME[format] }), { folder: dossierCloudinary() });
    return { url: r.url, publicId: r.publicId };
  }
  if (process.env.NODE_ENV === "production") throw new ErreurImage("Stockage des médias non configuré (variables CLOUDINARY_*).");
  const nom = `${Date.now()}-${randomBytes(4).toString("hex")}${EXTENSIONS[format]}`;
  const dossier = path.join(process.cwd(), "public", "uploads");
  await mkdir(dossier, { recursive: true });
  await writeFile(path.join(dossier, nom), buffer);
  return { url: `/uploads/${nom}`, publicId: `local/${nom}` };
}
