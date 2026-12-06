import { describe, expect, it } from "vitest";
import { ecrirePointFocal, lirePointFocal, positionFocale } from "@/lib/point-focal";

describe("point focal", () => {
  it("lit le format « x,y »", () => {
    expect(lirePointFocal("30,40")).toEqual({ x: 30, y: 40 });
    expect(lirePointFocal(" 0,100 ")).toEqual({ x: 0, y: 100 });
  });
  it("refuse tout le reste (aucune valeur CSS libre)", () => {
    for (const v of ["", "101,5", "-1,5", "30;40", "30,40;background:red", "50% 50%", null, 12]) expect(lirePointFocal(v)).toBeNull();
  });
  it("écrit en bornant et arrondissant", () => {
    expect(ecrirePointFocal({ x: 33.6, y: -4 })).toBe("34,0");
    expect(ecrirePointFocal({ x: 140, y: 99.4 })).toBe("100,99");
  });
  it("donne la position CSS, le haut de l'image par défaut", () => {
    expect(positionFocale("80,20")).toBe("80% 20%");
    expect(positionFocale(null)).toBe("50% 0%");
    expect(positionFocale("n'importe quoi")).toBe("50% 0%");
  });
});
