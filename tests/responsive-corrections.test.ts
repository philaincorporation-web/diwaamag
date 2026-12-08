import { describe, expect, it } from "vitest";
import { appliquerChangements, proposerCorrections, type NoeudContenu } from "@/lib/responsive-guard/corrections";

const doc: NoeudContenu = {
  type: "doc",
  content: [
    { type: "paragraph", attrs: { tailleTexte: "petite", interligne: "serre" }, content: [{ type: "text", text: "Un paragraphe en petit." }] },
    { type: "image", attrs: { src: "/a.jpg", alt: "", title: "Abidjan, 2026", alignement: "droite", taille: "petite", format: "carre" } },
    {
      type: "section",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Taille normale." }] },
        { type: "colonnes", attrs: { repartition: "3-1" }, content: [{ type: "colonne" }, { type: "colonne" }] },
      ],
    },
  ],
};
const article = { titre: "IA : innover", tailleTitre: null };
const alerte = (code: string, bloc: string | null, element = "p") => ({ code: code as never, bloc, element });

describe("corrections proposées", () => {
  it("propose une correction sûre par alerte, une seule fois tous écrans confondus", () => {
    const c = proposerCorrections(
      [alerte("PETIT_TEXTE", "0"), alerte("PETIT_TEXTE", "0"), alerte("INTERLIGNE_SERRE", "0"), alerte("IMAGE_ALT", "1", "img"), alerte("COLONNE_ETROITE", "2.1", "div"), alerte("TITRE_MORCELE", null, "h1")],
      doc,
      article,
    );
    expect(c.map((x) => x.cle)).toEqual(["PETIT_TEXTE@0", "INTERLIGNE_SERRE@0", "IMAGE_ALT@1", "COLONNE_ETROITE@2.1", "TITRE_MORCELE@"]);
    expect(c[2].texte?.valeur).toBe("Abidjan, 2026");
    expect(c[3].changement).toEqual({ cible: "bloc", bloc: "2.1", attrs: { repartition: "1-1" } });
    expect(c[4].changement).toEqual({ cible: "tailleTitre", valeur: "reduite" });
  });

  it("rend une image rognée ou coupée en entier, aux proportions d'origine", () => {
    const [rognee] = proposerCorrections([alerte("IMAGE_RECADREE", "1", "img")], doc, article);
    expect(rognee.changement).toEqual({ cible: "bloc", bloc: "1", attrs: { format: null, point: null } });
    const [coupee] = proposerCorrections([alerte("IMAGE_COUPEE", "1", "img")], doc, article);
    expect(coupee.changement).toEqual({ cible: "bloc", bloc: "1", attrs: { format: null, point: null, alignement: null, taille: null } });
  });

  it("ne propose rien quand le réglage du bloc n'est pas en cause", () => {
    expect(proposerCorrections([alerte("PETIT_TEXTE", "2.0"), alerte("LIGNES_LONGUES", null), alerte("TEXTE_COUPE", "0")], doc, article)).toEqual([]);
  });

  it("applique les changements sur une copie, en revenant aux réglages par défaut", () => {
    const { doc: d, modifies } = appliquerChangements(doc, [
      { cible: "bloc", bloc: "0", attrs: { tailleTexte: null, interligne: null } },
      { cible: "bloc", bloc: "1", attrs: { alignement: null, taille: null, alt: "Vue d'Abidjan" } },
    ]);
    expect(modifies).toBe(2);
    expect(d.content![0].attrs).toEqual({});
    expect(d.content![1].attrs).toMatchObject({ alt: "Vue d'Abidjan", format: "carre" });
    expect(d.content![1].attrs).not.toHaveProperty("taille");
    expect(doc.content![0].attrs).toEqual({ tailleTexte: "petite", interligne: "serre" });
  });

  it("ignore un bloc dont le type a changé depuis le contrôle et les attributs non autorisés", () => {
    const types = new Map([["0", "image"]]);
    expect(appliquerChangements(doc, [{ cible: "bloc", bloc: "0", attrs: { tailleTexte: null } }], types).modifies).toBe(0);
    const { doc: d } = appliquerChangements(doc, [{ cible: "bloc", bloc: "0", attrs: { src: "/pirate.jpg" } }]);
    expect(d.content![0].attrs).not.toHaveProperty("src");
  });
});
