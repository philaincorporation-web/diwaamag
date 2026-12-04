// Retire les tirets longs (— et – entourés d'espaces) du texte des articles et de leurs traductions, en les
// remplaçant selon le sens : incise → parenthèses, suite de phrase → virgule, explication → deux-points.
// Chaque passage est corrigé par une règle écrite pour lui (relue à la main) ; les intervalles de dates
// (« 2026–2030 ») sont conservés.
//
//   npx tsx scripts/retirer-tirets.mts --env .env.neon             (liste les changements, n'écrit rien)
//   npx tsx scripts/retirer-tirets.mts --env .env.neon --ecrire    (applique ; une version est ajoutée à
//                                                                   l'historique de chaque article modifié)
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../lib/generated/prisma/client.ts";

const args = process.argv.slice(2);
const iEnv = args.indexOf("--env");
const fichierEnv = iEnv >= 0 ? args[iEnv + 1] : ".env";
const ecrire = args.includes("--ecrire");
config({ path: fichierEnv, override: true, quiet: true });
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error(`Aucune DIRECT_URL ni DATABASE_URL dans ${fichierEnv}.`);
console.log(`Base visée : ${url.replace(/^.*@/, "").replace(/[/?].*$/, "")} — ${ecrire ? "ÉCRITURE" : "simulation (rien n'est écrit)"}\n`);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });

/** [motif, remplacement] : un passage relevé dans les articles (FR) ou leurs traductions (EN). */
const REGLES: [RegExp, string][] = [
  // Lieu en tête d'article : « Libreville, Gabon – Le … »
  [/Gabon\s+–\s+/g, "Gabon. "],
  // Titres d'une personne : « Doctorante en IA – Femme Entrepreneur – Architecte d'Impact »
  [/\s+–\s+(Femme Entrepreneur|Woman Entrepreneur)\s+–\s+/g, ", $1, "],
  // Incises → parenthèses
  [/Awards\s+—\s+(équité, innovation, leadership féminin|equity, innovation, women's leadership)\s+—\s+/g, "Awards ($1) "],
  [/(constat social|social observation)\s+—\s+([^—]+?)\s+—\s+/g, "$1 ($2), "],
  [/impossible\s+—\s+(et ce n’est pas l’objectif)\s+—\s+/g, "impossible ($1) "],
  [/InkubaLM\s+—\s+(« le modèle du bousier »)\s+—\s+/g, "InkubaLM ($1), "],
  [/sectors\s+—\s+(technology[^—]+?)\s+—\s+/g, "sectors ($1), "],
  // Suite de phrase → virgule
  [/les voir\s+—\s+et décider/g, "les voir, et décider"],
  [/un choix\s+—\s+et ce choix/g, "un choix, et ce choix"],
  [/haoussa\s+—\s+en misant/g, "haoussa, en misant"],
  [/développeurs\s+—\s+et reconnaît/g, "développeurs, et reconnaît"],
  [/ressources\s+—\s+souvent/g, "ressources, souvent"],
  [/dollars\s+—\s+et l’Afrique/g, "dollars, et l’Afrique"],
  [/igbo\s+—\s+une symbolique/g, "igbo, une symbolique"],
  [/Igbo language\s+—\s+a symbol/g, "Igbo language, a symbol"],
  // Explication → deux-points
  [/un principe\s+—\s+les données/g, "un principe : les données"],
  [/la règle\s+—\s+les producteurs/g, "la règle : les producteurs"],
  // Liste « Entreprise (Pays) — description »
  [/\)\s+—\s+(?=Bethelhem|Faith|Louisa|codirigée)/g, ") : "],
];

const corriger = (t: string) => REGLES.reduce((s, [motif, r]) => s.replace(motif, r), t);
/** Tiret long restant (hors intervalle de nombres « 2026–2030 »). */
const RESTE = /\s[—–]|[—–]\s|^[—–]/;

type Noeud = { text?: string; content?: Noeud[] };
function parcourir(n: Noeud, journal: string[]) {
  if (typeof n.text === "string") {
    const r = corriger(n.text);
    if (r !== n.text) journal.push(`« …${extrait(n.text, r)}… »`);
    n.text = r;
    if (RESTE.test(r)) restants.push(r.slice(Math.max(0, r.search(RESTE) - 60), r.search(RESTE) + 60));
  }
  for (const c of n.content ?? []) parcourir(c, journal);
}
/** Partie modifiée d'un texte, avant → après. */
function extrait(avant: string, apres: string) {
  let d = 0;
  while (d < avant.length && avant[d] === apres[d]) d++;
  let fa = avant.length;
  let fb = apres.length;
  while (fa > d && fb > d && avant[fa - 1] === apres[fb - 1]) {
    fa--;
    fb--;
  }
  const marge = 35;
  return `${avant.slice(Math.max(0, d - marge), fa + marge)}… » → « …${apres.slice(Math.max(0, d - marge), fb + marge)}`;
}
const restants: string[] = [];
const champ = (t: string | null, journal: string[]) => {
  if (!t) return t;
  const r = corriger(t);
  if (r !== t) journal.push(`« …${extrait(t, r)}… »`);
  if (RESTE.test(r)) restants.push(r.slice(Math.max(0, r.search(RESTE) - 60), r.search(RESTE) + 60));
  return r;
};

try {
  let total = 0;
  for (const a of await prisma.article.findMany({ select: { id: true, slug: true, titre: true, chapeau: true, metaDescription: true, contenu: true, auteurId: true } })) {
    const journal: string[] = [];
    const contenu = structuredClone(a.contenu) as Noeud;
    parcourir(contenu, journal);
    const titre = champ(a.titre, journal)!;
    const chapeau = champ(a.chapeau, journal)!;
    const metaDescription = champ(a.metaDescription, journal);
    if (!journal.length) continue;
    total += journal.length;
    console.log(`— /article/${a.slug}\n    ${journal.join("\n    ")}`);
    if (ecrire) {
      await prisma.$transaction([
        prisma.article.update({ where: { id: a.id }, data: { titre, chapeau, metaDescription, contenu: contenu as unknown as Prisma.InputJsonValue } }),
        prisma.articleVersion.create({ data: { articleId: a.id, titre, contenu: contenu as unknown as Prisma.InputJsonValue, modifieParId: a.auteurId } }),
      ]);
    }
  }
  for (const t of await prisma.articleTraduction.findMany({ select: { id: true, langue: true, titre: true, chapeau: true, contenu: true, article: { select: { slug: true } } } })) {
    const journal: string[] = [];
    const contenu = structuredClone(t.contenu) as Noeud;
    parcourir(contenu, journal);
    const titre = champ(t.titre, journal)!;
    const chapeau = champ(t.chapeau, journal)!;
    if (!journal.length) continue;
    total += journal.length;
    console.log(`— [${t.langue}] /article/${t.article.slug}\n    ${journal.join("\n    ")}`);
    if (ecrire) await prisma.articleTraduction.update({ where: { id: t.id }, data: { titre, chapeau, contenu: contenu as unknown as Prisma.InputJsonValue } });
  }
  // Titres des numéros : « DIWA MAG — Le magazine… » → « DIWA MAG : Le magazine… »
  for (const n of await prisma.numero.findMany({ select: { id: true, titre: true, titreEn: true } })) {
    const titre = n.titre.replace(/\s+[—–]\s+/g, " : ");
    const titreEn = n.titreEn?.replace(/\s+[—–]\s+/g, ": ") ?? null;
    if (titre === n.titre && titreEn === n.titreEn) continue;
    total += 1;
    console.log(`— numéro\n    « ${n.titre} » → « ${titre} »${titreEn !== n.titreEn ? `\n    « ${n.titreEn} » → « ${titreEn} »` : ""}`);
    if (ecrire) await prisma.numero.update({ where: { id: n.id }, data: { titre, titreEn } });
  }
  console.log(`\n${total} passage(s) ${ecrire ? "corrigé(s)" : "à corriger (relancer avec --ecrire)"}.`);
  if (restants.length) console.log(`\nTirets restants, sans règle (à traiter à la main) :\n  ${restants.join("\n  ")}`);
} finally {
  await prisma.$disconnect();
}
