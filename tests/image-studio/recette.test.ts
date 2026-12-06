import { describe, expect, it } from "vitest";
import { cadreTourne, matriceCouleurs, normaliserRotation, RECETTE_VIDE, RecetteSchema, valeursFeColorMatrix } from "@/lib/image-studio/recette";

const avec = (p: object) => ({ ...RECETTE_VIDE, ...p });

describe("validation de la recette", () => {
  it("accepte la recette vide", () => {
    expect(RecetteSchema.safeParse(RECETTE_VIDE).success).toBe(true);
  });
  it("refuse une clé inconnue", () => {
    expect(RecetteSchema.safeParse(avec({ script: "alert(1)" })).success).toBe(false);
  });
  it("refuse un curseur hors limites ou non entier", () => {
    expect(RecetteSchema.safeParse(avec({ reglages: { ...RECETTE_VIDE.reglages, contraste: 150 } })).success).toBe(false);
    expect(RecetteSchema.safeParse(avec({ reglages: { ...RECETTE_VIDE.reglages, luminosite: 10.5 } })).success).toBe(false);
  });
  it("refuse un recadrage qui sort de l'image", () => {
    expect(RecetteSchema.safeParse(avec({ recadrage: { x: 0.6, y: 0, l: 0.5, h: 1 } })).success).toBe(false);
    expect(RecetteSchema.safeParse(avec({ recadrage: { x: 0.5, y: 0, l: 0.5, h: 1 } })).success).toBe(true);
  });
  it("refuse une largeur ou un format hors liste", () => {
    expect(RecetteSchema.safeParse(avec({ export: { format: "tiff", qualite: 85, largeurMax: 2400 } })).success).toBe(false);
    expect(RecetteSchema.safeParse(avec({ export: { format: "webp", qualite: 85, largeurMax: 1000 } })).success).toBe(false);
  });
});

describe("géométrie", () => {
  it("normalise la rotation", () => {
    expect(normaliserRotation(270)).toBe(-90);
    expect(normaliserRotation(-180)).toBe(180);
    expect(normaliserRotation(360)).toBe(0);
  });
  it("calcule le cadre d'une image tournée", () => {
    const c = cadreTourne(400, 200, 90);
    expect(c.l).toBeCloseTo(200);
    expect(c.h).toBeCloseTo(400);
  });
});

describe("matrice de couleurs", () => {
  it("est l'identité pour des réglages neutres", () => {
    const { m, decalage } = matriceCouleurs(RECETTE_VIDE.reglages);
    m.forEach((l, i) => l.forEach((v, j) => expect(v).toBeCloseTo(i === j ? 1 : 0, 6)));
    decalage.forEach((d) => expect(d).toBeCloseTo(0, 6));
  });
  it("garde les gris gris quand seule la saturation change", () => {
    const { m, decalage } = matriceCouleurs({ ...RECETTE_VIDE.reglages, saturation: -60, contraste: 30 });
    const gris = m.map((l, i) => l.reduce((a, v) => a + v * 100, 0) + decalage[i]);
    expect(gris[0]).toBeCloseTo(gris[1], 6);
    expect(gris[1]).toBeCloseTo(gris[2], 6);
  });
  it("produit une chaîne feColorMatrix de 20 valeurs", () => {
    expect(valeursFeColorMatrix({ ...RECETTE_VIDE.reglages, temperature: 40 }).trim().split(/\s+/)).toHaveLength(20);
  });
});
