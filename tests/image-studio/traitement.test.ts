import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { matriceCouleurs, RECETTE_VIDE, type Recette } from "@/lib/image-studio/recette";
import { appliquerRecette, ErreurImage, verifierImage } from "@/lib/image-studio/traitement";

const uni = (l: number, h: number, couleur: { r: number; g: number; b: number; alpha?: number }, canaux: 3 | 4 = 3) =>
  sharp({ create: { width: l, height: h, channels: canaux, background: couleur } });
const recette = (p: Partial<Recette>): Recette => ({ ...RECETTE_VIDE, ...p });
const pixel = async (buffer: Buffer, x = 0, y = 0) => {
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return Array.from(data.subarray(i, i + info.channels));
};

describe("vérification des fichiers", () => {
  it("lit le vrai format et les dimensions", async () => {
    const r = await verifierImage(await uni(300, 200, { r: 10, g: 20, b: 30 }).jpeg().toBuffer());
    expect(r).toMatchObject({ format: "jpeg", largeur: 300, hauteur: 200, transparence: false });
  });
  it("refuse un fichier qui n'est pas une image", async () => {
    await expect(verifierImage(Buffer.from("<svg onload=alert(1)>pas une image</svg>"))).rejects.toBeInstanceOf(ErreurImage);
    await expect(verifierImage(Buffer.from("%PDF-1.7 bonjour"))).rejects.toBeInstanceOf(ErreurImage);
  });
  it("tient compte de l'orientation EXIF (6 = 90° horaire)", async () => {
    const photo = await uni(400, 200, { r: 200, g: 0, b: 0 }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect(await verifierImage(photo)).toMatchObject({ largeur: 200, hauteur: 400 });
    const rendu = await appliquerRecette(photo, recette({}));
    expect([rendu.largeur, rendu.hauteur]).toEqual([200, 400]);
  });
});

describe("rendu d'une recette", () => {
  it("paysage : rotation 90° puis recadrage de la moitié haute", async () => {
    // Image 400 × 200 : moitié gauche rouge, moitié droite bleue.
    const source = await sharp({ create: { width: 400, height: 200, channels: 3, background: { r: 0, g: 0, b: 255 } } })
      .composite([{ input: await uni(200, 200, { r: 255, g: 0, b: 0 }).png().toBuffer(), left: 0, top: 0 }])
      .png()
      .toBuffer();
    // Après 90° horaire : 200 × 400, la gauche (rouge) passe en haut.
    const r = await appliquerRecette(source, recette({ rotation: 90, recadrage: { x: 0, y: 0, l: 1, h: 0.5 }, export: { format: "png", qualite: 85, largeurMax: null } }));
    expect([r.largeur, r.hauteur]).toEqual([200, 200]);
    expect((await pixel(r.buffer, 100, 100)).slice(0, 3)).toEqual([255, 0, 0]);
  });
  it("retournement horizontal", async () => {
    const source = await sharp({ create: { width: 100, height: 10, channels: 3, background: { r: 0, g: 0, b: 255 } } })
      .composite([{ input: await uni(50, 10, { r: 255, g: 0, b: 0 }).png().toBuffer(), left: 0, top: 0 }])
      .png()
      .toBuffer();
    const r = await appliquerRecette(source, recette({ retournementH: true, export: { format: "png", qualite: 85, largeurMax: null } }));
    expect((await pixel(r.buffer, 5, 5)).slice(0, 3)).toEqual([0, 0, 255]);
  });
  it("grande image : largeur maximale sans agrandissement", async () => {
    const grande = await uni(3000, 1500, { r: 120, g: 120, b: 120 }).jpeg().toBuffer();
    const r = await appliquerRecette(grande, recette({ export: { format: "webp", qualite: 80, largeurMax: 1200 } }));
    expect([r.largeur, r.hauteur, r.format]).toEqual([1200, 600, "webp"]);
    const petite = await appliquerRecette(await uni(500, 300, { r: 1, g: 2, b: 3 }).png().toBuffer(), recette({}));
    expect(petite.largeur).toBe(500);
  });
  it("portrait en JPEG : la transparence est remplacée par du blanc", async () => {
    const png = await uni(200, 300, { r: 0, g: 0, b: 0, alpha: 0 }, 4).png().toBuffer();
    const r = await appliquerRecette(png, recette({ export: { format: "jpeg", qualite: 85, largeurMax: null } }));
    expect(r.format).toBe("jpeg");
    expect(await pixel(r.buffer)).toEqual([255, 255, 255]);
  });
  it("PNG transparent en automatique : reste PNG et garde la transparence, même avec des couleurs", async () => {
    const png = await sharp({ create: { width: 100, height: 100, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await uni(50, 50, { r: 100, g: 150, b: 200, alpha: 1 }, 4).png().toBuffer(), left: 0, top: 0 }])
      .png()
      .toBuffer();
    const r = await appliquerRecette(png, recette({ reglages: { ...RECETTE_VIDE.reglages, luminosite: 20 } }));
    expect(r.format).toBe("png");
    expect((await pixel(r.buffer, 90, 90))[3]).toBe(0);
    expect((await pixel(r.buffer, 10, 10))[3]).toBe(255);
  });
  it("image opaque en automatique : WebP", async () => {
    const r = await appliquerRecette(await uni(100, 100, { r: 9, g: 9, b: 9 }).png().toBuffer(), recette({}));
    expect(r.format).toBe("webp");
  });
});

describe("couleurs : le serveur applique exactement la matrice de l'aperçu", () => {
  const cas = [
    { luminosite: 30, contraste: 50, saturation: -40, temperature: 60, nettete: 0 },
    { luminosite: -50, contraste: -30, saturation: 80, temperature: -100, nettete: 0 },
    { luminosite: 100, contraste: 100, saturation: 100, temperature: 100, nettete: 0 },
  ];
  for (const reglages of cas) {
    it(JSON.stringify(reglages), async () => {
      const entree = { r: 230, g: 120, b: 40 };
      const source = await uni(4, 4, entree).png().toBuffer();
      const r = await appliquerRecette(source, recette({ reglages, export: { format: "png", qualite: 85, largeurMax: null } }));
      const { m, decalage } = matriceCouleurs(reglages);
      const x = [entree.r, entree.g, entree.b];
      // Calcul du feColorMatrix (une seule transformation, écrêtée à la fin).
      const attendu = m.map((l, i) => Math.min(255, Math.max(0, Math.round(l[0] * x[0] + l[1] * x[1] + l[2] * x[2] + decalage[i]))));
      const obtenu = await pixel(r.buffer, 1, 1);
      obtenu.forEach((v, i) => expect(Math.abs(v - attendu[i])).toBeLessThanOrEqual(1));
    });
  }
});
