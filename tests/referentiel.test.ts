import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JETONS, LISIBILITE, enPixels, palierDe, valeurJeton, type Jeton } from "@/lib/referentiel";
import { FAMILLES_STYLES } from "@/lib/styles-globaux";
import { SEUILS } from "@/lib/responsive-guard/regles";

const css = readFileSync(path.resolve(import.meta.dirname, "../app/globals.css"), "utf8").replace(/\r\n/g, "\n");

/** Déclarations --rf-… du premier bloc qui suit `debut` dans globals.css. */
function bloc(debut: string): Record<string, string> {
  const i = css.indexOf(debut);
  expect(i, `bloc introuvable : ${debut}`).toBeGreaterThanOrEqual(0);
  const ouverture = css.indexOf("{", i + debut.length - 1);
  const corps = css.slice(ouverture + 1, css.indexOf("}", ouverture));
  return Object.fromEntries([...corps.matchAll(/(--rf-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const NOMS = Object.keys(JETONS) as Jeton[];
const telephone = bloc(':root,\n:where(.editeur[data-apercu="telephone"]) .corps-article {');
const tablette = bloc('@media (min-width: 640px) {\n  :root,\n  :where(.editeur[data-apercu="tablette"]) .corps-article {');
const ordinateur = bloc("@media (min-width: 1024px) {\n  :root {");

describe("référentiel éditorial : CSS et TypeScript identiques", () => {
  it("téléphone : toutes les variables, mêmes valeurs", () => {
    expect(telephone).toEqual(Object.fromEntries(NOMS.map((n) => [n, JETONS[n].telephone])));
  });
  it("tablette : toutes les variables (l'aperçu Tablette de l'éditeur les reçoit toutes), mêmes valeurs", () => {
    expect(tablette).toEqual(Object.fromEntries(NOMS.map((n) => [n, JETONS[n].tablette])));
  });
  it("ordinateur : seulement les variables qui changent, mêmes valeurs", () => {
    const attendu = Object.fromEntries(NOMS.flatMap((n) => { const v: string | undefined = "ordinateur" in JETONS[n] ? (JETONS[n] as { ordinateur: string }).ordinateur : undefined; return v ? [[n, v]] : []; }));
    expect(ordinateur).toEqual(attendu);
  });
  it("chaque variable du référentiel est utilisée hors de sa définition", () => {
    const sources = css + readFileSync(path.resolve(import.meta.dirname, "../lib/blocs.ts"), "utf8") + readFileSync(path.resolve(import.meta.dirname, "../app/[lang]/article/[slug]/page.tsx"), "utf8") + readFileSync(path.resolve(import.meta.dirname, "../components/site/article-entete.tsx"), "utf8");
    for (const n of NOMS) expect(sources.split(n).length - 1, n).toBeGreaterThan("ordinateur" in JETONS[n] ? 3 : 2);
  });
});

describe("référentiel éditorial : règles de cohérence", () => {
  it("paliers alignés sur les points de rupture Tailwind (sm 640, lg 1024)", () => {
    expect([320, 639, 640, 1023, 1024, 1440].map(palierDe)).toEqual(["telephone", "telephone", "tablette", "tablette", "ordinateur", "ordinateur"]);
  });
  it("hiérarchie : intertitre > sous-intertitre > texte > légende > crédit, sur chaque palier", () => {
    for (const p of ["telephone", "tablette", "ordinateur"] as const) {
      const [h2, h3, corps, leg, cred] = (["--rf-h2", "--rf-h3", "--rf-corps", "--rf-legende", "--rf-credit"] as const).map((j) => enPixels(valeurJeton(j, p))!);
      expect(h2).toBeGreaterThan(h3);
      expect(h3).toBeGreaterThan(corps);
      expect(corps).toBeGreaterThan(leg);
      expect(leg).toBeGreaterThan(cred);
    }
  });
  it("tailles minimales : texte ≥ 15 px, mentions ≥ 12 px", () => {
    for (const p of ["telephone", "tablette", "ordinateur"] as const) {
      expect(enPixels(valeurJeton("--rf-corps", p))).toBeGreaterThanOrEqual(LISIBILITE.tailleParagraphe);
      expect(enPixels(valeurJeton("--rf-credit", p))).toBeGreaterThanOrEqual(LISIBILITE.taillePetitTexte);
    }
  });
  it("interligne du texte au-dessus du plancher du contrôle", () => {
    for (const p of ["telephone", "tablette", "ordinateur"] as const) expect(Number(valeurJeton("--rf-interligne", p))).toBeGreaterThanOrEqual(LISIBILITE.interligneMin + 0.2);
  });
  it("le contrôle qualité lit ses seuils dans le référentiel", () => {
    expect(SEUILS.caracteresParLigne).toBe(LISIBILITE.caracteresParLigneMax);
    expect(SEUILS.interligne).toBe(LISIBILITE.interligneMin);
    expect(SEUILS.tailleParagraphe).toBe(LISIBILITE.tailleParagraphe);
  });
  it("styles globaux : la valeur par défaut des tailles et rythmes est celle du référentiel, texte justifié", () => {
    const defaut = (f: string, p: string) => FAMILLES_STYLES.find((x) => x.cle === f)!.proprietes.find((x) => x.cle === p)!.options[0].css;
    expect(defaut("paragraphe", "taille")).toBe("var(--rf-corps)");
    expect(defaut("paragraphe", "interligne")).toBe("var(--rf-interligne)");
    expect(defaut("paragraphe", "alignement")).toBe("justify");
    expect(defaut("intertitre", "taille")).toBe("var(--rf-h2)");
    expect(defaut("intertitre", "avant")).toBe("var(--rf-h2-avant)");
    expect(defaut("sous-intertitre", "taille")).toBe("var(--rf-h3)");
    expect(defaut("citation", "taille")).toBe("var(--rf-citation)");
    expect(defaut("legende", "taille")).toBe("var(--rf-legende)");
  });
  it("plus de tailles de texte d'article codées en dur pour les petits écrans", () => {
    const petits = css.slice(css.indexOf("@media (max-width: 639px)"), css.indexOf("/* Éditeur Tiptap (back-office). */"));
    expect(petits).not.toMatch(/font-size|line-height/);
  });
});
