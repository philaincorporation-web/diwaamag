// Tests de la reconstruction sans IA des articles PDF (lib/import-pdf/heuristique.ts), sur une page simulée
// qui reproduit les défauts constatés sur les articles importés en novembre 2026.
//
//   npx tsx --conditions=react-server scripts/tester-import-pdf.mts
//   npx tsx --conditions=react-server scripts/tester-import-pdf.mts chemin/vers/article.pdf   (+ un vrai PDF)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Extraction, LigneTexte } from "../lib/import-pdf/extraction.ts";
import { analyserSansIa } from "../lib/import-pdf/heuristique.ts";

// Page A4 en points : 1 em de 10 pt = 10/595 de la largeur, 10/842 de la hauteur.
const L = 595;
const H = 842;
const morceaux: LigneTexte[] = [];
type Opt = { taille?: number; gras?: boolean; italique?: boolean; page?: number };
/** Morceau de texte : x et y en points depuis le haut gauche, largeur en points. */
function m(texte: string, x: number, y: number, largeur: number, o: Opt = {}) {
  const taille = o.taille ?? 10;
  morceaux.push({
    page: o.page ?? 1,
    texte,
    taille,
    police: o.gras ? "Garamond-Bold" : "Garamond",
    gras: o.gras ?? false,
    italique: o.italique ?? false,
    boite: { x: x / L, y: y / H, l: largeur / L, h: taille / H },
  });
}
/** Ligne de texte courant d'un seul morceau. */
const ligne = (texte: string, x: number, y: number, largeur = 240, o: Opt = {}) => m(texte, x, y, largeur, o);

// Titre (24 pt) et lettrine (40 pt) : le titre ne doit pas être la lettrine.
ligne("Les infrastructures de la souveraineté numérique", 60, 60, 470, { taille: 24 });
m("D", 60, 110, 26, { taille: 40 });
// Colonne de gauche (x = 60 → 300), interligne 13 pt.
ligne("errière l'expression technique de « centre de données » se cache un", 90, 112, 210);
ligne("enjeu majeur pour le pays. Le mot du dévelop-", 60, 125, 240);
ligne("pement revient souvent dans les débats.", 60, 138, 160); // ligne courte terminée par un point
// Nouveau paragraphe sans espace supplémentaire, avec alinéa.
ligne("Selon les chiffres avancés par ST Digital, environ 95 % des données", 72, 151, 228);
ligne("produites au Gabon sont hébergées à l'étranger, hors de tout contrôle.", 60, 164, 240);
// Intertitre en gras, de même taille que le texte.
ligne("Nkok : l'étude de cas ST Digital", 60, 190, 150, { gras: true });
ligne("Le data center de Nkok est présenté comme le premier centre certifié.", 60, 206, 240);
// Mots d'une ligne justifiée, découpés en morceaux séparés par des espaces élargies.
m("Le", 60, 219, 10);
m("data", 74, 219, 18);
m("center", 96, 219, 28);
m("fonctionne.", 128, 219, 44);
// Titre en capitales espacées lettre par lettre (« LE GABON »).
let x = 60;
for (const c of "LE") {
  m(c, x, 245, 7, { taille: 12 });
  x += 11;
}
x += 10;
for (const c of "GABON") {
  m(c, x, 245, 7, { taille: 12 });
  x += 11;
}
// Citation en exergue, en capitales, et son attribution.
ligne("NULLE RÉUSSITE DURABLE NE S'AFFRANCHIT DES SACRIFICES QU'ELLE EXIGE.", 60, 270, 240, { taille: 14 });
ligne("Nina Abouna, à l'adresse des jeunes Africaines", 60, 290, 200, { italique: true });
// Dernière ligne de la colonne de gauche, coupée au milieu d'une phrase. Mot découpé en morceaux collés
// (crénage) : « Com » « m » « erce ».
m("De la Direction Générale du Com", 60, 312, 150);
m("m", 210.3, 312, 8);
m("erce aux responsabilités, distinguée par un Golden Prize", 218.5, 312, 82);
// Colonne de droite (x = 320) : suite de la phrase, coupée au changement de colonne.
ligne(", elle préside depuis novembre 2025 la Commission de l'Information.", 320, 112, 240);
// Intertitre en gras sur deux lignes, avec un interligne plus grand que celui du texte.
ligne("II. DESCRIPTION DES CRITÈRES TRANSVERSAUX (70 % DE", 320, 140, 240, { gras: true });
ligne("LA NOTE)", 320, 158, 40, { gras: true });
// Liste à puces après une phrase d'introduction.
ligne("La matrice repose sur deux grands types de critères :", 320, 176, 240);
ligne("• des critères transversaux, communs à toutes les catégories ;", 320, 189, 240);
ligne("• un critère spécifique lié à la catégorie de la candidate.", 320, 202, 220);

const extraction: Extraction = {
  pages: [{ numero: 1, largeur: L, hauteur: H, caracteres: 2000, scannee: false }],
  lignes: morceaux,
  images: [],
  rasters: [],
  avertissements: [],
};

const a = analyserSansIa(extraction, "secours");
const textes = a.blocs.map((b) => `[${b.type}] ${b.texte}${b.attribution ? ` — ${b.attribution}` : ""}`);
console.log(`Titre : ${a.titre}\n${textes.join("\n")}\n`);

const verifier = (nom: string, fn: () => void) => {
  try {
    fn();
    console.log(`✓ ${nom}`);
  } catch (e) {
    console.log(`✗ ${nom}\n    ${(e as Error).message.split("\n")[0]}`);
    process.exitCode = 1;
  }
};
const trouver = (debut: string) => a.blocs.find((b) => b.texte.replace(/\*\*/g, "").startsWith(debut));

verifier("le titre n'est pas la lettrine", () => assert.equal(a.titre, "Les infrastructures de la souveraineté numérique"));
verifier("la lettrine est rendue au premier paragraphe", () => assert.ok(trouver("Derrière l'expression")));
verifier("mot coupé en fin de ligne recollé", () => assert.ok(trouver("Derrière")?.texte.includes("développement revient")));
verifier("fin de paragraphe : ligne courte terminée par un point", () => assert.ok(trouver("Selon les chiffres"), "« Selon… » devrait ouvrir un paragraphe"));
verifier("morceaux d'un même mot sans espace parasite", () => assert.ok(a.blocs.some((b) => b.texte.includes("du Commerce aux"))));
verifier("phrase recollée après un changement de colonne", () => assert.ok(a.blocs.some((b) => b.texte.includes("Golden Prize, elle préside"))));
verifier("intertitre en gras de même taille", () => assert.equal(trouver("Nkok")?.type, "intertitre"));
verifier("mots justifiés séparés par une espace", () => assert.ok(a.blocs.some((b) => b.texte.includes("Le data center fonctionne."))));
verifier("capitales espacées lettre par lettre", () => assert.ok(a.blocs.some((b) => b.texte === "LE GABON")));
verifier("citation en exergue et son attribution", () => {
  const c = a.blocs.find((b) => b.type === "citation");
  assert.ok(c, "aucune citation");
  assert.match(c.texte, /^NULLE RÉUSSITE/);
  assert.equal(c.attribution, "Nina Abouna, à l'adresse des jeunes Africaines");
});

verifier("intertitre sur deux lignes recollé", () => assert.equal(trouver("II. DESCRIPTION")?.texte, "II. DESCRIPTION DES CRITÈRES TRANSVERSAUX (70 % DE LA NOTE)"));
verifier("liste à puces séparée du paragraphe qui l'annonce", () => {
  assert.equal(trouver("La matrice repose")?.texte, "La matrice repose sur deux grands types de critères :");
  const liste = a.blocs.find((b) => b.type === "liste");
  assert.deepEqual(liste?.elements, ["des critères transversaux, communs à toutes les catégories ;", "un critère spécifique lié à la catégorie de la candidate."]);
});

// Avec un vrai PDF : extraction complète puis reconstruction, pour relecture.
if (process.argv[2]) {
  const { extrairePdf } = await import("../lib/import-pdf/extraction.ts");
  const ex = await extrairePdf(new Uint8Array(readFileSync(process.argv[2])));
  const r = analyserSansIa(ex, "PDF");
  console.log(`\n=== ${process.argv[2]} : ${ex.pages.length} page(s), ${r.blocs.length} blocs ===`);
  console.log(`Titre : ${r.titre}\nSurtitre : ${r.surtitre ?? "—"}\nChapeau : ${r.chapeau ?? "—"}\n`);
  for (const b of r.blocs) {
    const texte = b.type === "liste" ? (b.elements ?? []).map((e) => `\n      ${b.ordonnee ? "1." : "•"} ${e.slice(0, 120)}`).join("") : b.texte.slice(0, 160);
    console.log(`[${b.type}${b.niveau ?? ""}] p${b.page} ${texte}${b.attribution ? ` — ${b.attribution}` : ""}`);
  }
  console.log(`\nAvertissements :\n- ${r.avertissements.join("\n- ")}`);
}
