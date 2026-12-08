import { describe, expect, it } from "vitest";
import { casesCollage, lireCadrage, lirePhotosCollage, placementBento, positionCadrage } from "@/lib/blocs";

/** Remplit une grille de `colonnes` colonnes comme CSS grid (placement dense) et renvoie le nombre de cases vides. */
function trous(cases: string[], colonnes: number) {
  const taille = (c: string): [number, number] =>
    c === "pleine" ? [colonnes, 2] : c === "grande" ? [2, 2] : c === "large" ? [2, 1] : [1, 1];
  const occupe: boolean[][] = [];
  const libre = (r: number, c: number) => !occupe[r]?.[c];
  for (const forme of cases) {
    const [l, h] = taille(forme);
    let pose = false;
    for (let r = 0; !pose; r++)
      for (let c = 0; c + l <= colonnes && !pose; c++) {
        let ok = true;
        for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (!libre(r + y, c + x)) ok = false;
        if (!ok) continue;
        for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) (occupe[r + y] ??= [])[c + x] = true;
        pose = true;
      }
  }
  let vides = 0;
  occupe.forEach((ligne) => {
    for (let c = 0; c < colonnes; c++) if (!ligne[c]) vides++;
  });
  return vides;
}

describe("collage photo", () => {
  it("une case par photo, sans trou sur 4 comme sur 2 colonnes", () => {
    for (let n = 1; n <= 16; n++) {
      const cases = casesCollage(n);
      expect(cases).toHaveLength(n);
      expect(trous(cases, 4)).toBe(0);
      expect(trous(cases, 2)).toBe(0);
    }
  });

  it("ne garde que les photos valides", () => {
    const photos = lirePhotosCollage([{ src: "/pubs/a.jpg", alt: "A", cadrage: "20,30" }, { src: "javascript:alert(1)" }, { src: "//x.com/a.jpg" }, null]);
    expect(photos).toEqual([{ src: "/pubs/a.jpg", alt: "A", cadrage: "20,30", largeur: null, hauteur: null }]);
  });

  it("lit le cadrage manuel", () => {
    expect(lireCadrage("10,90")).toEqual({ x: 10, y: 90 });
    expect(lireCadrage("120,10")).toBeNull();
    expect(positionCadrage("25,75")).toBe("25% 75%");
    expect(positionCadrage(null)).toBeUndefined();
  });
});

describe("galerie bento", () => {
  it("reproduit la référence par groupe de 4 photos", () => {
    expect([0, 1, 2, 3].map((i) => placementBento(i, 4))).toEqual([
      { gridColumn: "1", gridRow: "1 / span 2" },
      { gridColumn: "2", gridRow: "1" },
      { gridColumn: "1", gridRow: "3" },
      { gridColumn: "2", gridRow: "2 / span 2" },
    ]);
    // Deuxième groupe : 3 rangées plus bas.
    expect(placementBento(4, 8)).toEqual({ gridColumn: "1", gridRow: "4 / span 2" });
  });
  it("complète un dernier groupe incomplet sans trou", () => {
    expect(placementBento(4, 5)).toEqual({ gridColumn: "1 / -1", gridRow: "4 / span 2" });
    expect([4, 5, 6].map((i) => placementBento(i, 7))).toEqual([
      { gridColumn: "1", gridRow: "4 / span 3" },
      { gridColumn: "2", gridRow: "4 / span 2" },
      { gridColumn: "2", gridRow: "6" },
    ]);
  });
});
