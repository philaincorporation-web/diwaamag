// Recolle les mots coupés par des espaces parasites (« Com m erce » → « Commerce ») dans les articles créés
// par l'import PDF avant la correction du moteur (décembre 2026). Ne touche qu'au texte, jamais à la structure.
//
//   npx tsx scripts/reparer-mots-coupes.mts --env .env.neon             (liste les corrections, n'écrit rien)
//   npx tsx scripts/reparer-mots-coupes.mts --env .env.neon --ecrire    (applique ; une version est ajoutée
//                                                                        à l'historique de chaque article)
//
// Règle prudente : une consonne isolée, entourée de deux morceaux de mot de même casse, n'existe pas en
// français (« y », « à », « a », « ô » sont exclus car ce sont des mots).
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

const MINUSCULES = /(\p{Ll}{2,}) ([bcdfghjklmnpqrstvwxzç]) ((?:['’])?\p{Ll}+)/gu;
const CAPITALES = /(\p{Lu}{2,}) ([BCDFGHJKLMNPQRSTVWXZÇ]) (\p{Lu}+)/gu;

function reparer(texte: string) {
  let avant: string;
  let t = texte;
  do {
    avant = t;
    t = t.replace(MINUSCULES, "$1$2$3").replace(CAPITALES, "$1$2$3");
  } while (t !== avant);
  return t;
}

type Noeud = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Noeud[] };

/**
 * Titres espacés lettre par lettre, dont les limites de mots ne peuvent pas être retrouvées
 * automatiquement : corrigés au cas par cas, et redevenus intertitres.
 */
const TITRES_ESPACES: Record<string, string> = {
  "S O U R C E S E T R É F É R E N C E S U T I L E S": "SOURCES ET RÉFÉRENCES UTILES",
};

/** Paragraphe entièrement composé d'un titre espacé connu : remplacé par un intertitre. */
function titresEspaces(doc: Noeud, corrections: [string, string][]) {
  for (const b of doc.content ?? []) {
    const texte = (b.content ?? []).map((c) => c.text ?? "").join("").trim();
    const titre = b.type === "paragraph" ? TITRES_ESPACES[texte] : undefined;
    if (!titre) continue;
    corrections.push([texte, `${titre} (intertitre)`]);
    b.type = "heading";
    b.attrs = { level: 2 };
    b.content = [{ type: "text", text: titre }];
  }
}
/** Corrige les nœuds texte d'un contenu Tiptap ; renvoie les corrections (avant → après) pour relecture. */
function parcourir(n: Noeud, corrections: [string, string][]) {
  if (typeof n.text === "string") {
    const r = reparer(n.text);
    if (r !== n.text) {
      // Passages modifiés, pour la relecture : chaque correspondance, avec son mot recollé.
      for (const motif of [MINUSCULES, CAPITALES]) {
        for (const m of n.text.matchAll(motif)) {
          // Étend la correspondance au mot entier (« om m erce » → « Com m erce »).
          let debut = m.index;
          let fin = m.index + m[0].length;
          while (debut > 0 && /[\p{L}'’]/u.test(n.text[debut - 1])) debut--;
          while (fin < n.text.length && /[\p{L}'’]/u.test(n.text[fin])) fin++;
          const passage = n.text.slice(debut, fin);
          corrections.push([passage, reparer(passage)]);
        }
      }
      n.text = r;
    }
  }
  for (const c of n.content ?? []) parcourir(c, corrections);
}

try {
  const articles = await prisma.article.findMany({
    where: { importPdf: { isNot: null } },
    select: { id: true, slug: true, titre: true, contenu: true, auteurId: true, traductions: { select: { id: true, langue: true, contenu: true } } },
  });
  let total = 0;
  for (const a of articles) {
    const contenu = structuredClone(a.contenu) as Noeud;
    const corrections: [string, string][] = [];
    titresEspaces(contenu, corrections);
    parcourir(contenu, corrections);
    const traductions = a.traductions.map((t) => {
      const c = structuredClone(t.contenu) as Noeud;
      const corr: [string, string][] = [];
      titresEspaces(c, corr);
      parcourir(c, corr);
      return { ...t, nouveau: c, corrections: corr };
    });
    const n = corrections.length + traductions.reduce((s, t) => s + t.corrections.length, 0);
    console.log(`— /article/${a.slug} : ${corrections.length} correction(s)${traductions.map((t) => `, ${t.corrections.length} dans la version ${t.langue}`).join("")}`);
    for (const [avant, apres] of corrections) console.log(`    « ${avant} » → « ${apres} »`);
    for (const t of traductions) for (const [avant, apres] of t.corrections) console.log(`    [${t.langue}] « ${avant} » → « ${apres} »`);
    total += n;
    if (!ecrire || !n) continue;
    await prisma.$transaction(async (tx) => {
      if (corrections.length) {
        await tx.article.update({ where: { id: a.id }, data: { contenu: contenu as unknown as Prisma.InputJsonValue } });
        await tx.articleVersion.create({ data: { articleId: a.id, titre: a.titre, contenu: contenu as unknown as Prisma.InputJsonValue, modifieParId: a.auteurId } });
      }
      for (const t of traductions) {
        if (t.corrections.length) await tx.articleTraduction.update({ where: { id: t.id }, data: { contenu: t.nouveau as unknown as Prisma.InputJsonValue } });
      }
    });
  }
  console.log(`\n${total} correction(s) ${ecrire ? "appliquée(s)" : "à appliquer (relancer avec --ecrire)"}.`);
  if (ecrire && total) console.log("Les pages se mettent à jour à l'expiration du cache ; pour un effet immédiat, enregistrer l'article dans le back-office.");
} finally {
  await prisma.$disconnect();
}
