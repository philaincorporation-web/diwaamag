// Téléversement d'un média (image, vidéo, PDF) vers Cloudinary, puis enregistrement dans la bibliothèque (Media).
// Sans configuration Cloudinary, et uniquement en développement, le fichier est écrit dans public/uploads.
// Avec le champ « remplace » (identifiant d'un média), le fichier remplace ce média : même fiche, nouvelle
// adresse, propagée partout où l'ancienne était utilisée.
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { getAdmin, journaliser } from "@/lib/admin";
import { cloudinaryActif, dossierCloudinary, envoyerCloudinary } from "@/lib/cloudinary";
import type { TypeMedia } from "@/lib/generated/prisma/client";
import { ErreurImage, verifierImage } from "@/lib/image-studio/traitement";
import { propagerAdresse } from "@/lib/medias-remplacement";

const TAILLE_MAX = 25 * 1024 * 1024;
const TYPES: Record<string, TypeMedia> = {
  "image/jpeg": "IMAGE",
  "image/png": "IMAGE",
  "image/webp": "IMAGE",
  "image/gif": "IMAGE",
  "image/avif": "IMAGE",
  "video/mp4": "VIDEO",
  "video/webm": "VIDEO",
  "application/pdf": "PDF",
};

async function versDossierLocal(fichier: File) {
  const ext = path.extname(fichier.name).toLowerCase().replace(/[^.a-z0-9]/g, "") || ".bin";
  const nom = `${Date.now()}-${randomBytes(4).toString("hex")}${ext}`;
  const dossier = path.join(process.cwd(), "public", "uploads");
  await mkdir(dossier, { recursive: true });
  await writeFile(path.join(dossier, nom), Buffer.from(await fichier.arrayBuffer()));
  return { url: `/uploads/${nom}`, publicId: `local/${nom}`, largeur: null, hauteur: null };
}

export async function POST(request: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ erreur: "Non autorisé" }, { status: 401 });

  const form = await request.formData();
  const fichier = form.get("fichier");
  const texteAlternatif = String(form.get("texteAlternatif") || "").trim();
  const legende = String(form.get("legende") || "").trim() || null;
  const remplaceId = String(form.get("remplace") || "").trim();
  if (!(fichier instanceof File)) return Response.json({ erreur: "Aucun fichier reçu." }, { status: 400 });
  const type = TYPES[fichier.type];
  if (!type) return Response.json({ erreur: "Format non pris en charge (JPEG, PNG, WebP, GIF, AVIF, MP4, WebM, PDF)." }, { status: 415 });
  if (fichier.size > TAILLE_MAX) return Response.json({ erreur: "Fichier trop volumineux (25 Mo maximum)." }, { status: 413 });
  const remplace = remplaceId ? await prisma.media.findUnique({ where: { id: remplaceId } }) : null;
  if (remplaceId && !remplace) return Response.json({ erreur: "Média à remplacer introuvable." }, { status: 404 });
  if (remplace && remplace.type !== type) {
    return Response.json({ erreur: "Le nouveau fichier doit être du même type que l'ancien (image, vidéo ou PDF)." }, { status: 400 });
  }
  if (!remplace && type === "IMAGE" && texteAlternatif.length < 3) {
    return Response.json({ erreur: "Le texte alternatif est obligatoire pour les images." }, { status: 400 });
  }

  // Image : signature réelle, dimensions et nombre de pixels vérifiés (le type annoncé par le navigateur ne suffit pas).
  let verif: Awaited<ReturnType<typeof verifierImage>> | null = null;
  if (type === "IMAGE") {
    try {
      verif = await verifierImage(Buffer.from(await fichier.arrayBuffer()));
    } catch (e) {
      return Response.json({ erreur: e instanceof ErreurImage ? e.message : "Image illisible." }, { status: 415 });
    }
  }

  const cloudinary = cloudinaryActif();
  if (!cloudinary && process.env.NODE_ENV === "production") {
    return Response.json({ erreur: "Stockage des médias non configuré (variables CLOUDINARY_*)." }, { status: 503 });
  }
  try {
    const r = cloudinary ? await envoyerCloudinary(fichier, { folder: dossierCloudinary() }) : await versDossierLocal(fichier);
    if (remplace) {
      // Même fiche (texte alternatif, légende, crédits conservés) ; le point focal de l'ancienne image ne vaut plus.
      const media = await prisma.media.update({
        where: { id: remplace.id },
        data: {
          url: r.url,
          publicId: r.publicId,
          largeur: r.largeur ?? verif?.largeur ?? null,
          hauteur: r.hauteur ?? verif?.hauteur ?? null,
          format: verif?.format ?? null,
          poids: fichier.size,
          pointFocal: null,
          ...(texteAlternatif.length >= 3 && { texteAlternatif }),
          ...(legende && { legende }),
        },
      });
      const references = await propagerAdresse(remplace.url, r.url);
      await journaliser(admin.id, "REMPLACEMENT", "Media", media.id, { nom: fichier.name, ancienne: remplace.url, references });
      return Response.json({ media, references }, { status: 200 });
    }
    const media = await prisma.media.create({
      data: {
        ...r,
        ...(verif && { largeur: r.largeur ?? verif.largeur, hauteur: r.hauteur ?? verif.hauteur, format: verif.format }),
        poids: fichier.size,
        type,
        legende,
        texteAlternatif: texteAlternatif || fichier.name,
        ajouteParId: admin.id,
      },
    });
    await journaliser(admin.id, "TELEVERSEMENT", "Media", media.id, { nom: fichier.name, type });
    return Response.json({ media }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ erreur: "Le téléversement a échoué." }, { status: 502 });
  }
}
