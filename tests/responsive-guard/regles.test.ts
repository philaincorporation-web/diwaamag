import { describe, expect, it } from "vitest";
import {
  bilanControle,
  cleProbleme,
  compter,
  ECRANS,
  enPaysage,
  estCodeRegle,
  estExcepte,
  libelleBloc,
  PRINCIPAUX_MAX,
  REGLES,
  repereValide,
  statut,
  VERSION_REGLES,
  type Probleme,
  type ResultatEcran,
} from "@/lib/responsive-guard/regles";

const p = (code: Probleme["code"], bloc: string | null = "3"): Probleme => ({ code, gravite: REGLES[code].gravite, message: "m", bloc, element: "p" });
const ecran = (largeur: number, problemes: Probleme[]): ResultatEcran => ({ largeur, hauteur: 800, profil: "x", problemes });

describe("écrans de référence", () => {
  it("couvre la matrice du cahier des charges, du plus petit au plus grand", () => {
    expect(ECRANS.map((e) => e.largeur)).toEqual([320, 375, 430, 768, 1024, 1280, 1440, 1920]);
  });
  it("passe en paysage en échangeant les dimensions quand il le faut", () => {
    expect(enPaysage(ECRANS[0])).toMatchObject({ largeur: 640, hauteur: 320 });
    expect(enPaysage(ECRANS[5])).toMatchObject({ largeur: 1280, hauteur: 800 });
  });
});

describe("règles", () => {
  it("chaque règle a un intitulé et un conseil", () => {
    for (const r of Object.values(REGLES)) {
      expect(r.titre.length).toBeGreaterThan(5);
      expect(r.conseil.length).toBeGreaterThan(10);
    }
  });
  it("reconnaît les codes", () => {
    expect(estCodeRegle("PAGE_DEBORDEMENT")).toBe(true);
    expect(estCodeRegle("toString")).toBe(false);
    expect(estCodeRegle("INCONNU")).toBe(false);
  });
  it("valide les repères de blocs", () => {
    for (const ok of ["", "0", "12", "3.2"]) expect(repereValide(ok)).toBe(true);
    for (const ko of ["a", "3.", ".2", "1.2.3", '3"]{}', 5]) expect(repereValide(ko)).toBe(false);
  });
  it("libelle les blocs à partir de 1", () => {
    expect(libelleBloc("0")).toBe("Bloc 1");
    expect(libelleBloc("3.1")).toBe("Section 4, bloc 2");
    expect(libelleBloc(null)).toBe("Hors du texte");
  });
});

describe("statut et exceptions", () => {
  it("compte par gravité et en déduit le statut", () => {
    expect(statut(compter([]))).toBe("conforme");
    expect(statut(compter([p("IMAGE_ALT")]))).toBe("conforme");
    expect(statut(compter([p("TITRE_MORCELE"), p("IMAGE_ALT")]))).toBe("avertissement");
    expect(statut(compter([p("BLOC_DEBORDEMENT"), p("TITRE_MORCELE")]))).toBe("a-corriger");
  });
  it("une exception vaut pour la même règle sur le même bloc", () => {
    const ex = [{ code: "TITRE_MORCELE", bloc: "3" }];
    expect(estExcepte(p("TITRE_MORCELE", "3"), ex)).toBe(true);
    expect(estExcepte(p("TITRE_MORCELE", "4"), ex)).toBe(false);
    expect(estExcepte(p("BLOC_DEBORDEMENT", "3"), ex)).toBe(false);
    // Hors du texte : bloc vide.
    expect(estExcepte(p("PAGE_DEBORDEMENT", null), [{ code: "PAGE_DEBORDEMENT", bloc: "" }])).toBe(true);
    expect(cleProbleme({ code: "X", bloc: null })).toBe(cleProbleme({ code: "X", bloc: "" }));
  });
});

describe("bilan", () => {
  it("compte chaque alerte une fois, avec ses écrans, sans les exceptions", () => {
    const bilan = bilanControle(
      [
        ecran(320, [p("BLOC_DEBORDEMENT", "7"), p("TITRE_MORCELE", "0"), p("IMAGE_ALT", "4")]),
        ecran(375, [p("BLOC_DEBORDEMENT", "7"), p("IMAGE_ALT", "4")]),
        ecran(1280, [p("IMAGE_ALT", "4")]),
      ],
      [{ code: "TITRE_MORCELE", bloc: "0" }],
    );
    expect(bilan.version).toBe(VERSION_REGLES);
    expect(bilan.comptes).toEqual({ erreur: 1, avertissement: 0, information: 1 });
    expect(bilan.ecrans.map((e) => e.comptes.erreur)).toEqual([1, 1, 0]);
    expect(bilan.principaux[0]).toMatchObject({ code: "BLOC_DEBORDEMENT", bloc: "7", largeurs: [320, 375] });
    expect(bilan.principaux[1]).toMatchObject({ code: "IMAGE_ALT", largeurs: [320, 375, 1280] });
  });
  it("classe du plus grave au moins grave et limite la liste", () => {
    const beaucoup = Array.from({ length: 20 }, (_, i) => p("IMAGE_ALT", String(i)));
    const bilan = bilanControle([ecran(320, [...beaucoup, p("TEXTE_COUPE", "30")])], []);
    expect(bilan.principaux).toHaveLength(PRINCIPAUX_MAX);
    expect(bilan.principaux[0].code).toBe("TEXTE_COUPE");
    expect(bilan.comptes.information).toBe(20);
  });
});
