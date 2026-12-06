import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cadreFiligrane, LOGOS_FILIGRANE, RECETTE_VIDE, RecetteSchema, type Recette } from "@/lib/image-studio/recette";
import { appliquerRecette } from "@/lib/image-studio/traitement";

const ressources = { logo: (v: "blanc" | "couleur") => readFile(`public${LOGOS_FILIGRANE[v]}`) };
const png = { format: "png" as const, qualite: 85, largeurMax: null };

/** Damier noir et blanc de cases de 4 px : beaucoup de détail, facile à mesurer. */
async function damier(l: number, h: number) {
  const data = Buffer.alloc(l * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) data.fill(((x >> 2) + (y >> 2)) % 2 ? 255 : 0, (y * l + x) * 3, (y * l + x) * 3 + 3);
  return sharp(data, { raw: { width: l, height: h, channels: 3 } }).png().toBuffer();
}
/** Statistiques d'une région (stats() ignore un extract() placé dans la même chaîne : deux étapes). */
async function region(buffer: Buffer, r: { left: number; top: number; width: number; height: number }) {
  return sharp(await sharp(buffer).extract(r).png().toBuffer()).stats();
}
/** Écart type des pixels d'une région : élevé pour le damier, faible une fois masqué. */
async function detail(buffer: Buffer, left: number, top: number, width: number, height: number) {
  return (await region(buffer, { left, top, width, height })).channels[0].stdev;
}

describe("zones masquées", () => {
  it("flou : la zone perd son détail, le reste est intact", async () => {
    const source = await damier(400, 300);
    const r = await appliquerRecette(source, { ...RECETTE_VIDE, zones: [{ x: 0.25, y: 0.25, l: 0.5, h: 0.5, mode: "flou" }], export: png });
    expect(r.largeur).toBe(400);
    expect(await detail(r.buffer, 130, 105, 140, 90)).toBeLessThan(10);
    expect(await detail(r.buffer, 0, 0, 80, 60)).toBeGreaterThan(100);
  });
  it("pixellisation : grands blocs uniformes dans la zone", async () => {
    const source = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#808080" } })
      .composite([{ input: await damier(200, 150), left: 100, top: 75 }])
      .removeAlpha()
      .png()
      .toBuffer();
    const r = await appliquerRecette(source, { ...RECETTE_VIDE, zones: [{ x: 0.25, y: 0.25, l: 0.5, h: 0.5, mode: "pixels" }], export: png });
    // Blocs de 15 px (150 / 10) : une fenêtre 6 × 6 dans un bloc est uniforme.
    expect(await detail(r.buffer, 103, 78, 6, 6)).toBe(0);
    const { channels } = await sharp(r.buffer).stats();
    expect(channels.length).toBe(3); // pas de couche alpha ajoutée à une image opaque
  });
  it("les zones suivent le recadrage (fractions de l'image recadrée)", async () => {
    const source = await damier(400, 300);
    const r = await appliquerRecette(source, { ...RECETTE_VIDE, recadrage: { x: 0.5, y: 0, l: 0.5, h: 1 }, zones: [{ x: 0, y: 0, l: 0.5, h: 1, mode: "flou" }], export: png });
    expect(r.largeur).toBe(200);
    expect(await detail(r.buffer, 20, 50, 60, 200)).toBeLessThan(10);
    expect(await detail(r.buffer, 140, 50, 50, 200)).toBeGreaterThan(100);
  });
  it("refuse une zone hors de l'image ou trop de zones", () => {
    expect(RecetteSchema.safeParse({ ...RECETTE_VIDE, zones: [{ x: 0.8, y: 0, l: 0.5, h: 0.5, mode: "flou" }] }).success).toBe(false);
    const z = { x: 0, y: 0, l: 0.1, h: 0.1, mode: "flou" as const };
    expect(RecetteSchema.safeParse({ ...RECETTE_VIDE, zones: Array(21).fill(z) }).success).toBe(false);
  });
  it("accepte une recette enregistrée avant les zones et le filigrane", () => {
    const ancienne: Partial<Recette> = { ...RECETTE_VIDE };
    delete ancienne.zones;
    delete ancienne.filigrane;
    expect(RecetteSchema.safeParse(ancienne).success).toBe(true);
  });
});

describe("filigrane", () => {
  it("calcule le cadre du logo", () => {
    expect(cadreFiligrane(1000, 600, { logo: "blanc", position: "bas-droite", taille: "moyen", opacite: 80 }, 4)).toEqual({ gauche: 770, haut: 520, largeur: 200, hauteur: 50 });
    expect(cadreFiligrane(1000, 600, { logo: "blanc", position: "haut-gauche", taille: "petit", opacite: 80 }, 4)).toMatchObject({ gauche: 30, haut: 30, largeur: 140 });
  });
  it("pose le logo en bas à droite, sans toucher le reste", async () => {
    const source = await sharp({ create: { width: 1000, height: 600, channels: 3, background: "#000000" } }).png().toBuffer();
    const f = { logo: "blanc" as const, position: "bas-droite" as const, taille: "moyen" as const, opacite: 100 };
    const r = await appliquerRecette(source, { ...RECETTE_VIDE, filigrane: f, export: png }, ressources);
    const c = cadreFiligrane(1000, 600, f, 1864 / 554);
    const dans = await region(r.buffer, { left: c.gauche, top: c.haut, width: c.largeur, height: c.hauteur });
    const ailleurs = await region(r.buffer, { left: 0, top: 0, width: 500, height: 300 });
    expect(dans.channels[0].max).toBeGreaterThan(200); // du blanc du logo
    expect(ailleurs.channels[0].max).toBe(0);
    expect(r.format).toBe("png");
  });
  it("refuse de rendre sans fichier de logo", async () => {
    const source = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#000" } }).png().toBuffer();
    await expect(appliquerRecette(source, { ...RECETTE_VIDE, filigrane: { logo: "blanc", position: "bas-droite", taille: "petit", opacite: 50 } })).rejects.toThrow();
  });
});
