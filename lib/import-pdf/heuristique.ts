// Analyse de secours, sans IA (clé ANTHROPIC_API_KEY absente) : structure déduite des positions, des
// tailles et des polices du texte. Toujours signalée comme telle au rédacteur.
//
// Étapes :
// 1. lignes : les morceaux de texte d'une même ligne sont assemblés ; une espace n'est ajoutée que si
//    l'écart dépasse une fraction de la taille de police (les PDF découpent souvent un mot en plusieurs
//    morceaux : « Com » « m » « erce ») ; les titres espacés lettre par lettre sont recollés ;
// 2. paragraphes : lignes successives de même style, séparées par un interligne normal, sauf alinéa
//    (retrait de première ligne) ou ligne courte terminée par une ponctuation finale ;
// 3. raccords : un paragraphe coupé par un changement de colonne ou de page est recollé ;
// 4. rôles : titre (sans la lettrine), surtitre, chapeau, intertitres (plus grands, ou en gras ou en
//    capitales et courts), citations en exergue avec leur attribution, paragraphes, images et légendes.
import "server-only";
import { slugify } from "@/lib/content";
import type { Extraction, LigneTexte } from "./extraction";
import type { Analyse, Bloc, ImageAnalyse } from "./schema";

/** Style d'un texte : taille de police, gras, italique. */
type Style = { taille: number; gras: boolean; italique: boolean };

/** Ligne reconstituée. Positions en fraction de page ; `em` : taille de police en fraction de la largeur. */
type Ligne = Style & { page: number; texte: string; x: number; xFin: number; y: number; h: number; em: number };

/** Paragraphe (ou titre, citation…) avant attribution de son rôle. */
type Groupe = Style & {
  page: number;
  texte: string;
  /** Haut du bloc, bord gauche de sa première ligne. */
  y: number;
  x: number;
  /** Bord gauche de la colonne, bord droit le plus éloigné atteint par ses lignes. */
  xGauche: number;
  xDroit: number;
  /** Dernière ligne : bas, haut, bord droit. */
  yFin: number;
  yDerniere: number;
  xFinDerniere: number;
  em: number;
};

const bloc = (type: Bloc["type"], texte: string, page: number, extra: Partial<Bloc> = {}): Bloc => ({
  type,
  texte,
  niveau: null,
  elements: null,
  ordonnee: null,
  attribution: null,
  titre: null,
  imageId: null,
  page,
  aVerifier: false,
  ...extra,
});

const memeTaille = (a: Style, b: Style) => Math.abs(a.taille - b.taille) < Math.max(0.6, a.taille * 0.06);
const memeStyle = (a: Style, b: Style) => memeTaille(a, b) && a.gras === b.gras && a.italique === b.italique;
/** Fin de phrase : ponctuation finale, éventuellement suivie d'un guillemet ou d'une parenthèse. */
const FIN_PHRASE = /[.!?…]["»”’)\]]?\s*$|[»”]\s*$/;
const TRAIT_UNION = /[-‐­]$/;
/** Début de texte qui prolonge forcément une phrase : minuscule ou ponctuation. */
const SUITE = /^[a-zà-ÿœæ,;:)\]]/;
/** Élément de liste : puce ou tiret suivi d'une espace, ou numéro « 1. » / « 1) ». */
const PUCE = /^(?:[•▪◦●■□➢►✓–—−-]\s+|\d{1,2}[.)]\s+)/;
const NUMERO = /^\d{1,2}[.)]\s+/;

/** « C Y B E R » → « CYBER » : capitales espacées lettre par lettre (titres, surtitres). */
const resserrer = (t: string) => t.replace(/(?<!\p{L})\p{Lu}(?: \p{Lu}){2,}(?!\p{L})/gu, (m) => m.replace(/ /g, ""));

/** Texte composé en capitales (au moins `minimum` lettres, pour ne pas confondre avec un sigle). */
function enCapitales(t: string, minimum = 8) {
  const lettres = t.replace(/[^\p{L}]/gu, "");
  if (lettres.length < minimum) return false;
  const capitales = lettres.replace(/[^\p{Lu}]/gu, "").length;
  return capitales / lettres.length >= 0.9;
}

/** Recolle deux morceaux de texte d'un même paragraphe (fin de ligne, de colonne ou de page). */
function recoller(avant: string, apres: string) {
  const a = avant.trimEnd();
  const b = apres.trimStart();
  if (a.endsWith("­")) return a.slice(0, -1) + b; // césure invisible
  if (TRAIT_UNION.test(a)) {
    // Mot coupé en fin de ligne (« dévelop- / pement ») ; un nom composé garde son trait d'union.
    return /^[a-zà-ÿœæ]/.test(b) ? a.slice(0, -1) + b : a + b;
  }
  // Pas d'espace avant une virgule, un point, des points de suspension ou une parenthèse fermante.
  return /^[,.…)\]]/.test(b) ? a + b : `${a} ${b}`;
}

/** Valeur majoritaire, pondérée par le nombre de caractères. */
function majoritaire<M extends { texte: string }, T>(morceaux: M[], cle: (m: M) => T): T {
  const poids = new Map<T, number>();
  for (const m of morceaux) poids.set(cle(m), (poids.get(cle(m)) ?? 0) + m.texte.length);
  return [...poids.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Espace ou non entre deux morceaux successifs d'une ligne (résultat : un booléen par écart).
 *
 * Les PDF justifiés ou « tracés » placent souvent chaque lettre séparément, avec un écart entre lettres
 * plus grand que l'espace habituelle : un seuil fixe donnerait « u n e p e t i t e ». Dans une suite d'au
 * moins trois lettres isolées, les mots se reconnaissent donc :
 * - aux espaces explicites du PDF, quand la ligne en contient ;
 * - sinon, à la rupture la plus nette entre les écarts (deux familles : entre lettres, entre mots).
 */
function espaces(p: (LigneTexte & { xFin: number })[], ecarts: number[], em: number): boolean[] {
  const explicites = p.slice(1).some((m) => m.espaceAvant);
  const isolee = p.map((m) => m.texte.trim().length === 1);
  // Suites de lettres isolées (au moins 3) : rang de la suite pour chaque morceau, -1 sinon.
  const suite = p.map(() => -1);
  for (let i = 0; i < p.length; ) {
    let j = i;
    while (j < p.length && isolee[j]) j++;
    if (j - i >= 3) for (let k = i; k < j; k++) suite[k] = i;
    i = Math.max(j, i + 1);
  }
  // Seuil propre à chaque suite, d'après ses écarts internes.
  const seuilSuite = new Map<number, number>();
  for (const debut of new Set(suite.filter((s) => s >= 0))) {
    const internes = ecarts.filter((_, i) => suite[i] === debut && suite[i + 1] === debut).sort((a, b) => a - b);
    let rupture = -1;
    let saut = 0;
    for (let i = 0; i + 1 < internes.length; i++) {
      if (internes[i + 1] - internes[i] > saut) {
        saut = internes[i + 1] - internes[i];
        rupture = i;
      }
    }
    const nette = rupture >= 0 && saut > em * 0.08 && internes[rupture + 1] > Math.max(internes[rupture], 0) * 1.4;
    // Sans rupture nette, la suite forme un seul mot : seul un écart plus grand que tous les siens sépare.
    seuilSuite.set(debut, nette ? (internes[rupture] + internes[rupture + 1]) / 2 : Math.max(em * 0.15, (internes.at(-1) ?? 0) * 1.3));
  }

  return ecarts.map((e, i) => {
    const m = p[i + 1];
    const a = suite[i];
    const b = suite[i + 1];
    if (a >= 0 && a === b) return explicites ? Boolean(m.espaceAvant) : e > seuilSuite.get(a)!;
    if (m.espaceAvant) return true;
    const seuilBord = Math.max(em * (explicites ? 0.3 : 0.15), a >= 0 ? seuilSuite.get(a)! : 0, b >= 0 ? seuilSuite.get(b)! : 0);
    return e > seuilBord;
  });
}

/** Étape 1 : assemble les morceaux d'une même ligne. */
function assemblerLignes(morceaux: LigneTexte[], ratios: Map<number, number>): Ligne[] {
  type Morceau = LigneTexte & { xFin: number };
  const paquets: Morceau[][] = [];
  for (const m of morceaux) {
    const em = m.boite.h * (ratios.get(m.page) ?? 1.41);
    const courant = paquets.at(-1);
    const dernier = courant?.at(-1);
    const memeLigne =
      dernier &&
      dernier.page === m.page &&
      Math.abs(m.boite.y - dernier.boite.y) < Math.max(m.boite.h, dernier.boite.h) * 0.35 &&
      m.boite.x >= dernier.xFin - em * 0.5 &&
      m.boite.x - dernier.xFin < em * 4;
    const avecFin = { ...m, xFin: m.boite.x + m.boite.l };
    if (memeLigne && courant) courant.push(avecFin);
    else paquets.push([avecFin]);
  }

  return paquets.map((p) => {
    const premier = p[0];
    const em = premier.boite.h * (ratios.get(premier.page) ?? 1.41);
    // ecarts[i] : écart entre le morceau i et le morceau i + 1.
    const ecarts = p.slice(1).map((m, i) => m.boite.x - p[i].xFin);
    const avecEspace = espaces(p, ecarts, em);
    let texte = premier.texte;
    p.slice(1).forEach((m, i) => {
      texte += (avecEspace[i] && !/\s$/.test(texte) && !/^\s/.test(m.texte) ? " " : "") + m.texte;
    });
    return {
      page: premier.page,
      texte: resserrer(texte.replace(/\s+/g, " ").trim()),
      taille: majoritaire(p, (m) => m.taille),
      gras: majoritaire(p, (m) => m.gras),
      italique: majoritaire(p, (m) => m.italique),
      x: premier.boite.x,
      xFin: p.at(-1)!.xFin,
      y: Math.min(...p.map((m) => m.boite.y)),
      h: Math.max(...p.map((m) => m.boite.h)),
      em,
    };
  }).filter((l) => l.texte);
}

/** Étapes 2 et 3 : regroupe les lignes en paragraphes, puis recolle les paragraphes coupés. */
function grouper(lignes: Ligne[]): Groupe[] {
  // Interligne habituel (médiane des écarts entre lignes de même style) : un écart nettement supérieur
  // marque un nouveau paragraphe.
  const ecarts: number[] = [];
  for (let i = 1; i < lignes.length; i++) {
    const a = lignes[i - 1];
    const b = lignes[i];
    if (a.page === b.page && memeTaille(a, b)) {
      const e = (b.y - (a.y + a.h)) / b.h;
      if (e > -0.5 && e < 3) ecarts.push(e);
    }
  }
  ecarts.sort((x, y) => x - y);
  const interligne = ecarts.length ? ecarts[Math.floor(ecarts.length / 2)] : 0.2;
  const seuil = interligne + 0.3;

  const groupes: Groupe[] = [];
  for (const l of lignes) {
    const g = groupes.at(-1);
    let suite = false;
    if (g && g.page === l.page && memeStyle(g, l)) {
      const ecart = (l.y - g.yFin) / l.h;
      const proche = ecart > -0.5 && ecart <= seuil;
      // Alinéa : la nouvelle ligne commence nettement à droite du bord de la colonne. Dans un élément de
      // liste, ce décalage est l'alignement des lignes suivantes sous le texte de la puce.
      const alinea = !PUCE.test(g.texte) && l.x - g.xGauche > l.em * 1.2 && Math.abs(l.x - g.xGauche) < 0.3;
      // Ligne précédente nettement plus courte que la colonne et terminée par une ponctuation finale :
      // fin de paragraphe (seuil large pour ne pas couper un texte aligné à gauche, aux lignes inégales).
      const bordDroit = Math.max(g.xDroit, l.xFin);
      const finCourte = FIN_PHRASE.test(g.texte) && bordDroit - g.xFinDerniere > Math.max(l.em * 3, (bordDroit - g.xGauche) * 0.15);
      // Nouvelle colonne sur la même page (la ligne remonte) : même paragraphe seulement si la phrase continue.
      const nouvelleColonne = l.y < g.yDerniere - l.h && Math.abs(l.x - g.xGauche) > 0.2;
      // Une puce ou un numéro ouvre un nouvel élément de liste.
      suite = proche && !alinea && !finCourte && !nouvelleColonne && !PUCE.test(l.texte);
    }
    if (g && suite) {
      g.texte = recoller(g.texte, l.texte);
      g.xGauche = Math.min(g.xGauche, l.x);
      g.xDroit = Math.max(g.xDroit, l.xFin);
      g.yFin = Math.max(g.yFin, l.y + l.h);
      g.yDerniere = l.y;
      g.xFinDerniere = l.xFin;
    } else {
      groupes.push({
        page: l.page,
        taille: l.taille,
        gras: l.gras,
        italique: l.italique,
        texte: l.texte,
        y: l.y,
        x: l.x,
        xGauche: l.x,
        xDroit: l.xFin,
        yFin: l.y + l.h,
        yDerniere: l.y,
        xFinDerniere: l.xFin,
        em: l.em,
      });
    }
  }

  // Paragraphe coupé par un changement de colonne ou de page : la suite reprend par une minuscule ou une
  // ponctuation, ou la phrase précédente n'est pas terminée (texte courant de même style).
  const recolles: Groupe[] = [];
  for (const g of groupes) {
    const prec = recolles.at(-1);
    // Titre ou intertitre sur plusieurs lignes, séparées par un interligne plus grand que celui du texte.
    if (prec && prec.gras && memeStyle(prec, g) && g.page === prec.page && !FIN_PHRASE.test(prec.texte) && !PUCE.test(g.texte)) {
      const hauteurLigne = prec.yFin - prec.yDerniere;
      if (g.y >= prec.yDerniere && g.y - prec.yFin < hauteurLigne * 1.2 && Math.abs(g.x - prec.xGauche) < 0.2) {
        prec.texte = recoller(prec.texte, g.texte);
        prec.yFin = Math.max(prec.yFin, g.yFin);
        prec.yDerniere = g.yDerniere;
        prec.xFinDerniere = g.xFinDerniere;
        continue;
      }
    }
    if (prec && memeStyle(prec, g) && !prec.gras && g.page - prec.page <= 1 && !FIN_PHRASE.test(prec.texte) && !PUCE.test(g.texte)) {
      const continue_ = SUITE.test(g.texte) || TRAIT_UNION.test(prec.texte) || (prec.texte.length > 80 && !enCapitales(prec.texte));
      if (continue_) {
        prec.texte = recoller(prec.texte, g.texte);
        continue;
      }
    }
    recolles.push(g);
  }
  return recolles;
}

/** Colonne approximative (gauche / droite) pour l'ordre de lecture. */
const colonne = (x: number) => (x < 0.48 ? 0 : 1);

export function analyserSansIa(extraction: Extraction, titreParDefaut: string): Analyse {
  const avertissements = ["Analyse automatique sans IA (clé ANTHROPIC_API_KEY non configurée) : la structure est approximative, relisez tout l'article."];
  const ratios = new Map(extraction.pages.map((p) => [p.numero, p.hauteur / p.largeur]));
  let groupes = grouper(assemblerLignes(extraction.lignes, ratios));

  // En-têtes et pieds de page : textes identiques répétés sur plusieurs pages, numéros de page.
  const occurrences = new Map<string, Set<number>>();
  for (const g of groupes) occurrences.set(g.texte, (occurrences.get(g.texte) ?? new Set()).add(g.page));
  groupes = groupes.filter((g) => (occurrences.get(g.texte)?.size ?? 0) < 2 && !/^\d{1,3}$/.test(g.texte));

  // Lettres espacées que l'extraction n'a pas pu reconstituer d'après les glyphes : signalées au rédacteur.
  const espacees = groupes.map((g) => g.texte.match(/(?<=^|\s)(?:\S ){5,}\S(?=\s|$)/u)?.[0]).filter((t): t is string => Boolean(t) && !enCapitales(t!, 4));
  if (espacees.length) {
    avertissements.push(`${espacees.length} passage(s) aux lettres espacées à corriger à la main (ex. : « ${espacees[0].slice(0, 40)} »).`);
  }

  // Taille du corps de texte : la plus fréquente, pondérée par le nombre de caractères.
  const poids = new Map<number, number>();
  for (const g of groupes) poids.set(Math.round(g.taille), (poids.get(Math.round(g.taille)) ?? 0) + g.texte.length);
  const corps = [...poids.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;

  // Lettrines : une ou deux lettres en très gros caractères au début d'un paragraphe. Elles ne sont ni le
  // titre ni un bloc : la lettre est rendue au paragraphe qui suit si elle lui manque.
  const lettrines = groupes.filter((g) => g.texte.replace(/[^\p{L}]/gu, "").length >= 1 && g.texte.trim().length <= 2 && g.taille >= corps * 1.8);
  for (const l of lettrines) {
    const suivant = groupes.find((g) => g.page === l.page && !lettrines.includes(g) && g.y >= l.y - l.em && memeTaille(g, { taille: corps, gras: false, italique: false }));
    if (suivant && /^[a-zà-ÿœæ]/.test(suivant.texte)) suivant.texte = l.texte.trim() + suivant.texte;
  }
  groupes = groupes.filter((g) => !lettrines.includes(g));

  const premierePage = groupes[0]?.page ?? 1;
  const titreG = groupes
    .filter((g) => g.page === premierePage && g.texte.replace(/[^\p{L}]/gu, "").length >= 3)
    .sort((a, b) => b.taille - a.taille || a.y - b.y)[0];
  const titre = titreG?.texte ?? titreParDefaut;
  groupes = groupes.filter((g) => g !== titreG);

  // Surtitre : texte court (rubrique, thème) juste au-dessus du titre, dans sa colonne. Un texte long situé
  // plus haut sur la page est du contenu (colonne, encadré, citation) : il reste dans l'article.
  const surtitreG = titreG
    ? groupes
        .filter(
          (g) =>
            g.page === premierePage &&
            g.y < titreG.y &&
            titreG.y - g.yFin < titreG.em * 3 &&
            Math.abs(g.x - titreG.x) < 0.25 &&
            g.taille >= corps * 0.8 &&
            g.texte.length <= 60 &&
            !FIN_PHRASE.test(g.texte),
        )
        .sort((a, b) => b.y - a.y)[0]
    : undefined;
  const surtitre = surtitreG?.texte ?? null;
  groupes = groupes.filter((g) => g !== surtitreG);

  // Signature « Par … » : reprise comme auteur mentionné, retirée du texte.
  const signature = groupes.find((g) => /^(par|by)\s+\S/i.test(g.texte) && g.texte.length < 80);
  const auteurMentionne = signature ? signature.texte.replace(/^(par|by)\s+/i, "") : null;
  groupes = groupes.filter((g) => g !== signature);

  // Chapeau : premier texte sous le titre, plus grand que le corps, ou en gras ou en italique.
  let chapeau: string | null = null;
  const apresTitre = groupes.find((g) => g.page === premierePage && (!titreG || g.y >= titreG.y));
  if (apresTitre && apresTitre.texte.length > 60 && (apresTitre.taille > corps * 1.05 || apresTitre.gras || apresTitre.italique) && !enCapitales(apresTitre.texte)) {
    chapeau = apresTitre.texte;
    groupes = groupes.filter((g) => g !== apresTitre);
  }

  // Images : décoratives si répétées ou pleine page ; la plus grande devient l'image principale.
  const editoriales = extraction.images.filter((i) => i.repetitions < 2 && !i.pleinePage);
  const principale = [...editoriales].sort((a, b) => b.boite.l * b.boite.h - a.boite.l * a.boite.h)[0];
  const legendes = new Map<string, string>();
  const images: ImageAnalyse[] = extraction.images.map((i) => {
    const decorative = !editoriales.includes(i);
    // Légende probable : petit texte juste sous l'image.
    const leg = groupes.find((g) => g.page === i.page && g.taille < corps * 0.92 && g.y >= i.boite.y + i.boite.h - 0.01 && g.y - (i.boite.y + i.boite.h) < 0.05 && g.x < i.boite.x + i.boite.l);
    if (leg && !decorative) legendes.set(i.id, leg.texte);
    return {
      imageId: i.id,
      role: decorative ? "decoration" : i === principale ? "principale" : "illustration",
      alt: "",
      legende: leg && !decorative ? leg.texte : null,
      credit: null,
      section: null,
      confiance: "faible",
    };
  });
  const textesLegendes = new Set(legendes.values());
  groupes = groupes.filter((g) => !textesLegendes.has(g.texte));

  // Étape 4 : rôle de chaque bloc.
  const blocs: Bloc[] = [];
  const positions: { page: number; col: number; y: number }[] = [];
  let ignores = 0;
  let citations = 0;
  for (let k = 0; k < groupes.length; k++) {
    const g = groupes[k];
    if (g.taille < corps * 0.8) {
      ignores++;
      continue;
    }
    const t = g.texte;
    const capitales = enCapitales(t);
    const phrase = FIN_PHRASE.test(t);
    const guillemets = /^[«“"]/.test(t);
    const exergue =
      (guillemets && (g.taille >= corps * 1.1 || g.italique)) ||
      (capitales && phrase && t.length >= 40 && t.length <= 400) ||
      (g.taille >= corps * 1.25 && phrase && t.length >= 60 && t.length <= 400);

    if (exergue) {
      // Attribution : texte court juste après la citation (« — Nom », italique, ou « Nom, fonction »).
      const s = groupes[k + 1];
      const attribution =
        s && s.page === g.page && s.texte.length <= 90 && !FIN_PHRASE.test(s.texte) && !enCapitales(s.texte) && !s.gras && s.taille <= g.taille && s.taille >= corps * 0.8 && (/^[—–-]/.test(s.texte) || s.italique || s.texte.includes(","))
          ? s.texte.replace(/^[—–-]\s*/, "")
          : null;
      blocs.push(bloc("citation", t.replace(/^[«“"]\s*/, "").replace(/\s*[»”"]$/, ""), g.page, { attribution }));
      positions.push({ page: g.page, col: colonne(g.x), y: g.y });
      citations++;
      if (attribution) k++;
      continue;
    }
    // Liste : éléments à puce ou numérotés consécutifs (un numéro court en gras reste un intertitre).
    if (PUCE.test(t) && !(g.gras && t.length <= 90)) {
      const elements = [t];
      while (groupes[k + 1] && PUCE.test(groupes[k + 1].texte) && !groupes[k + 1].gras && groupes[k + 1].page - g.page <= 1) elements.push(groupes[++k].texte);
      // Plusieurs puces sur une même ligne (« • A • B ») : un élément chacune.
      const propres = elements.flatMap((e) => e.split(/\s+[•▪◦●■]\s+/)).map((e) => e.replace(PUCE, "").trim()).filter(Boolean);
      blocs.push(bloc("liste", "", g.page, { elements: propres, ordonnee: NUMERO.test(t) }));
      positions.push({ page: g.page, col: colonne(g.x), y: g.y });
      continue;
    }
    if ((g.taille >= corps * 1.25 && t.length < 140) || ((g.gras || enCapitales(t, 4)) && t.length <= 90 && !/[.;,]$/.test(t))) {
      blocs.push(bloc("intertitre", t, g.page, { niveau: 2 }));
    } else if (g.gras && t.endsWith("?")) {
      // Question d'entretien, entièrement en gras.
      blocs.push(bloc("paragraphe", `**${t}**`, g.page));
    } else {
      blocs.push(bloc("paragraphe", t, g.page));
    }
    positions.push({ page: g.page, col: colonne(g.x), y: g.y });
  }
  if (ignores) avertissements.push(`${ignores} petit(s) texte(s) (notes, folios, mentions) écarté(s) : vérifiez qu'il ne manque rien.`);
  if (citations) avertissements.push(`${citations} citation(s) en exergue détectée(s) : vérifiez qu'elles ne répètent pas un passage du texte.`);

  // Place chaque image éditoriale après le dernier bloc qui la précède dans l'ordre de lecture
  // (même page, colonne précédente ou plus haut dans la même colonne).
  const avecImages: { bloc: Bloc; page: number; col: number; y: number }[] = blocs.map((b, i) => ({ bloc: b, ...positions[i] }));
  for (const i of editoriales) {
    if (i === principale) continue;
    const col = colonne(i.boite.x + i.boite.l / 2 - 0.01);
    let position = avecImages.findIndex((e) => e.page > i.page);
    if (position === -1) position = avecImages.length;
    for (let k = 0; k < avecImages.length; k++) {
      const e = avecImages[k];
      if (e.page === i.page && (e.col < col || (e.col === col && e.y < i.boite.y))) position = k + 1;
    }
    avecImages.splice(position, 0, { bloc: bloc("image", "", i.page, { imageId: i.id }), page: i.page, col, y: i.boite.y });
  }
  blocs.splice(0, blocs.length, ...avecImages.map((e) => e.bloc));

  const scannees = extraction.pages.filter((p) => p.scannee).map((p) => p.numero);
  if (scannees.length) avertissements.push(`Page(s) ${scannees.join(", ")} sans texte sélectionnable : impossible à lire sans l'analyse par IA.`);
  avertissements.push("Les textes alternatifs des images sont à rédiger.");

  const resume = (chapeau ?? blocs.find((b) => b.type === "paragraphe")?.texte ?? "").replace(/\*\*/g, "").slice(0, 155);
  return {
    titre,
    surtitre,
    sousTitre: null,
    chapeau,
    auteurMentionne,
    rubrique: null,
    type: "ACTUALITE",
    blocs,
    images,
    zones: [],
    imageUne: principale?.id ?? null,
    seo: {
      slug: slugify(titre).slice(0, 80),
      metaTitre: titre.slice(0, 60),
      metaDescription: resume.length === 155 ? resume.replace(/\s+\S*$/, "…") : resume,
      motsCles: [],
    },
    avertissements,
  };
}

/** Exposé pour les tests de reconstruction (scripts/tester-import-pdf.mts). */
export const _test = { assemblerLignes, grouper, resserrer, recoller, espaces };
