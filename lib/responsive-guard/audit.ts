// DIWAA RESPONSIVE GUARD : diagnostic d'une page déjà affichée, dans le navigateur uniquement.
// Il lit les mesures (getBoundingClientRect, scrollWidth, styles calculés) et ne modifie JAMAIS le DOM.
// Appelé sur le document d'une iframe d'aperçu (page « Contrôle multi-écrans ») et par les tests Playwright.
// Les blocs de l'article portent data-bloc (TexteRiche, option reperes) : chaque alerte désigne son bloc.

import { REGLES, SEUILS, type CodeRegle, type Probleme } from "@/lib/responsive-guard/regles";

export type OptionsAudit = { tolerance?: number };

/** Zones dont le défilement horizontal est voulu (ou marquées data-defilement) : exclues des débordements. */
function dansZoneDefilante(el: Element, vue: Window) {
  for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) {
    if (p.hasAttribute("data-defilement")) return true;
    const ox = vue.getComputedStyle(p).overflowX;
    if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
  }
  return false;
}

function visible(el: Element, vue: Window) {
  const s = vue.getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden") return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0;
}

const ZONES: [string, string][] = [
  ["nav", "navigation"],
  ["header", "en-tête"],
  ["footer", "pied de page"],
  ["aside", "colonne latérale"],
  [".corps-article", "texte de l'article"],
  ["main", "contenu"],
];

/** Description courte et lisible : balise, classe propre au site, zone de la page et début du texte. */
export function decrire(el: Element) {
  const classe = [...el.classList].find((c) => /^(bloc-|corps-|lt-)/.test(c));
  const zone = ZONES.find(([s]) => el.closest(s))?.[1];
  const texte = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30);
  return [`${el.tagName.toLowerCase()}${classe ? `.${classe}` : ""}`, zone && `dans ${zone}`, texte && `« ${texte}${texte.length >= 30 ? "…" : ""} »`].filter(Boolean).join(" ").slice(0, 80);
}

function blocDe(el: Element): string | null {
  return el.closest("[data-bloc]")?.getAttribute("data-bloc") ?? null;
}

const px = (n: number) => `${Math.round(n)} px`;

export function auditer(doc: Document, options: OptionsAudit = {}): Probleme[] {
  const vue = doc.defaultView;
  if (!vue) return [];
  const tol = options.tolerance ?? SEUILS.tolerance;
  const problemes: Probleme[] = [];
  const vus = new Set<string>();
  const ajouter = (code: CodeRegle, el: Element, message: string, bloc = blocDe(el)) => {
    // Une alerte par règle et par bloc (ou par élément hors du texte).
    const cle = `${code}@${bloc ?? decrire(el)}`;
    if (vus.has(cle)) return;
    vus.add(cle);
    problemes.push({ code, gravite: REGLES[code].gravite, message, bloc, element: decrire(el) });
  };

  const html = doc.documentElement;
  const largeurVue = html.clientWidth;
  const corps = doc.querySelector(".corps-article");
  const cadreCorps = corps?.getBoundingClientRect();

  // 1. Débordements horizontaux : la page, puis les blocs du texte.
  const depassement = html.scrollWidth - largeurVue;
  if (depassement > tol) {
    // Responsable probable : le premier élément qui dépasse à droite alors que son parent tient dans l'écran
    // (hors zones défilantes et éléments fixes). Un élément caché (menu déroulant fermé) compte aussi.
    const depasse = (el: Element) => el.getBoundingClientRect().right > largeurVue + tol && el.getBoundingClientRect().width > 0;
    let coupable: Element | null = null;
    for (const el of doc.body.querySelectorAll("*")) {
      if (!depasse(el) || dansZoneDefilante(el, vue) || vue.getComputedStyle(el).position === "fixed") continue;
      if (el.parentElement && el.parentElement !== doc.body && depasse(el.parentElement)) continue;
      coupable = el;
      break;
    }
    const cible = coupable ?? html;
    const cache = coupable && vue.getComputedStyle(coupable).visibility === "hidden" ? ", élément caché comme un menu déroulant fermé" : "";
    ajouter("PAGE_DEBORDEMENT", cible, `La page est plus large que l'écran de ${px(depassement)} : ${decrire(cible)}${cache}.`);
  }
  if (corps && cadreCorps) {
    for (const el of corps.querySelectorAll("[data-bloc]")) {
      if (!visible(el, vue) || el.closest("[data-defilement]")) continue;
      const r = el.getBoundingClientRect();
      const droite = r.right - cadreCorps.right;
      const gauche = cadreCorps.left - r.left;
      const ecart = Math.max(droite, gauche, el.scrollWidth - el.clientWidth);
      if (ecart > tol && vue.getComputedStyle(el).overflowX === "visible") {
        ajouter("BLOC_DEBORDEMENT", el, `Le bloc dépasse de ${px(ecart)} la colonne de texte.`);
      }
    }
  }

  // 2. Images.
  for (const img of doc.querySelectorAll("img")) {
    if (!visible(img, vue)) continue;
    const dansTexte = Boolean(corps?.contains(img));
    const r = img.getBoundingClientRect();
    if (img.complete && img.naturalWidth === 0) {
      // Hors du texte (cartes, publicités) : la même règle, mais le bloc est absent.
      ajouter("IMAGE_CASSEE", img, `L'image « ${img.getAttribute("alt") || img.currentSrc.split("/").pop() || "sans nom"} » ne se charge pas.`);
      continue;
    }
    const parent = img.parentElement?.getBoundingClientRect();
    if (parent && r.width > parent.width + tol && !dansZoneDefilante(img, vue)) {
      ajouter("IMAGE_DEBORDEMENT", img, `L'image mesure ${px(r.width)} pour un cadre de ${px(parent.width)}.`);
    }
    const ajustement = vue.getComputedStyle(img).objectFit;
    if (img.naturalWidth && img.naturalHeight && r.width && r.height && ajustement === "fill") {
      const ecart = Math.abs(r.width / r.height / (img.naturalWidth / img.naturalHeight) - 1);
      if (ecart > SEUILS.deformation) ajouter("IMAGE_DEFORMEE", img, `Proportions modifiées de ${Math.round(ecart * 100)} %.`);
    }
    // Recadrage (object-fit: cover) : part de la photo qui n'est pas montrée sur cet écran. Sauf recadrage voulu par
    // la rédaction : case d'un collage photo, ou cadrage réglé à la main (object-position posé sur l'image).
    const recadrageVoulu = Boolean(img.closest(".bloc-collage-case")) || Boolean(img.style.objectPosition);
    if (dansTexte && !recadrageVoulu && img.naturalWidth && img.naturalHeight && r.width && r.height && ajustement === "cover") {
      const naturel = img.naturalWidth / img.naturalHeight;
      const affiche = r.width / r.height;
      const cachee = 1 - Math.min(naturel, affiche) / Math.max(naturel, affiche);
      if (cachee > SEUILS.recadrage) {
        ajouter("IMAGE_RECADREE", img, `${Math.round(cachee * 100)} % de la photo ${naturel < affiche ? "(haut et bas)" : "(côtés)"} ne sont pas visibles.`);
      }
    }
    // Image masquée en partie par un bloc parent qui ne laisse rien dépasser (dans le texte de l'article).
    if (dansTexte && corps) {
      for (let a = img.parentElement; a && a !== corps; a = a.parentElement) {
        const ox = vue.getComputedStyle(a);
        if (![ox.overflowX, ox.overflowY].some((v) => v === "hidden" || v === "clip")) continue;
        const c = a.getBoundingClientRect();
        const masque = Math.max(c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom);
        if (masque > tol) ajouter("IMAGE_COUPEE", img, `${px(masque)} de l'image sont masqués par son cadre.`);
        break;
      }
    }
    if (dansTexte && !img.closest(".vignette-campagne, [data-pub], .encart")) {
      if (!img.hasAttribute("alt") || !img.getAttribute("alt")?.trim()) ajouter("IMAGE_ALT", img, "L'image n'a pas de texte alternatif.");
      const pixelsAffiches = r.width * (vue.devicePixelRatio || 1);
      if (img.naturalWidth >= SEUILS.largeurMinSurdimension && img.naturalWidth > pixelsAffiches * SEUILS.surdimension) {
        ajouter("IMAGE_SURDIMENSIONNEE", img, `Image de ${img.naturalWidth} px de large affichée sur ${px(r.width)}.`);
      }
    }
  }

  // 3. Textes : mots qui dépassent, texte coupé, petites tailles (dans le texte de l'article et son en-tête).
  const zoneTexte = doc.querySelector("main") ?? doc.body;
  for (const el of zoneTexte.querySelectorAll("p, li, h1, h2, h3, figcaption, blockquote, a")) {
    if (!visible(el, vue) || dansZoneDefilante(el, vue)) continue;
    const s = vue.getComputedStyle(el);
    if (s.overflowX === "visible" && el.scrollWidth > el.clientWidth + tol && el.clientWidth > 0 && s.display !== "inline") {
      ajouter("TEXTE_DEBORDEMENT", el, `Le texte dépasse de ${px(el.scrollWidth - el.clientWidth)}.`);
    }
    if ((s.overflowY === "hidden" || s.overflowY === "clip") && el.scrollHeight > el.clientHeight + tol && !s.webkitLineClamp?.match(/^\d/)) {
      ajouter("TEXTE_COUPE", el, `${px(el.scrollHeight - el.clientHeight)} de texte sont cachés.`);
    }
  }
  if (corps) {
    let pire = 0;
    let exemple: Element | null = null;
    for (const p of corps.querySelectorAll("p")) {
      // Texte de lecture seulement : les styles de mise en page (signature, exergue, encadrés, colonnes) ont leurs
      // propres tailles et interlignes, voulus.
      if (!visible(p, vue) || p.closest(".bloc-colonne, .bloc-encadre, blockquote") || p.hasAttribute("data-style-texte")) continue;
      const s = vue.getComputedStyle(p);
      const taille = parseFloat(s.fontSize);
      if (taille && taille < SEUILS.tailleParagraphe) ajouter("PETIT_TEXTE", p, `Paragraphe en ${px(taille)} (minimum ${SEUILS.tailleParagraphe} px).`);
      const hauteurLigne = parseFloat(s.lineHeight);
      if (taille && hauteurLigne && hauteurLigne / taille < SEUILS.interligne - 0.01) {
        ajouter("INTERLIGNE_SERRE", p, `Interligne de ${(hauteurLigne / taille).toFixed(2).replace(".", ",")} (minimum ${String(SEUILS.interligne).replace(".", ",")}).`);
      }
      // Caractères par ligne mesurés : longueur du texte / nombre de lignes, sur les paragraphes d'au moins 3 lignes
      // (la dernière ligne, souvent courte, fausse moins la moyenne).
      const lignes = hauteurLigne ? Math.round(p.getBoundingClientRect().height / hauteurLigne) : 0;
      if (lignes < 3) continue;
      const parLigne = (p.textContent ?? "").length / lignes;
      if (parLigne > pire) {
        pire = parLigne;
        exemple = p;
      }
    }
    if (exemple && pire > SEUILS.caracteresParLigne) {
      ajouter("LIGNES_LONGUES", exemple, `Environ ${Math.round(pire)} caractères par ligne (au-delà de ${SEUILS.caracteresParLigne}).`, null);
    }
    for (const leg of corps.querySelectorAll("figcaption, .bloc-image-credit")) {
      if (!visible(leg, vue)) continue;
      const taille = parseFloat(vue.getComputedStyle(leg).fontSize);
      if (taille && taille < SEUILS.taillePetitTexte - 0.5) ajouter("PETIT_TEXTE", leg, `Légende ou crédit en ${px(taille)} (minimum ${SEUILS.taillePetitTexte} px).`);
    }
    // Colonnes côte à côte trop étroites (empilées, elles occupent toute la largeur).
    for (const col of corps.querySelectorAll(".bloc-colonnes")) {
      const enfants = [...col.children].filter((c) => visible(c, vue));
      const cotes = enfants.length > 1 && enfants.some((c, i) => i > 0 && Math.abs(c.getBoundingClientRect().top - enfants[0].getBoundingClientRect().top) < 2);
      if (!cotes) continue;
      const etroite = Math.min(...enfants.map((c) => c.getBoundingClientRect().width));
      if (etroite < SEUILS.largeurColonne) ajouter("COLONNE_ETROITE", col, `Une colonne ne mesure que ${px(etroite)}.`);
    }
  }
  for (const titre of doc.querySelectorAll("h1, .corps-article h2")) {
    if (!visible(titre, vue)) continue;
    const s = vue.getComputedStyle(titre);
    const interligne = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2;
    const lignes = Math.round(titre.getBoundingClientRect().height / interligne);
    const mots = (titre.textContent ?? "").trim().split(/\s+/).filter(Boolean).length;
    if (lignes >= SEUILS.lignesTitre && mots / lignes < SEUILS.motsParLigneTitre) {
      ajouter("TITRE_MORCELE", titre, `Titre sur ${lignes} lignes de ${(mots / lignes).toFixed(1).replace(".", ",")} mots en moyenne.`);
    }
  }
  return problemes;
}

/**
 * Prépare une page d'aperçu au contrôle : charge tout de suite les images différées (sinon elles passeraient
 * pour cassées) et attend les polices. Concerne uniquement l'iframe d'aperçu, jamais le site publié.
 */
export async function preparerApercu(doc: Document, delaiMax = 8000) {
  const images = [...doc.querySelectorAll("img")];
  for (const img of images) if (img.loading === "lazy") img.loading = "eager";
  const attente = images
    .filter((img) => !img.complete)
    .map((img) => new Promise<void>((ok) => {
      img.addEventListener("load", () => ok(), { once: true });
      img.addEventListener("error", () => ok(), { once: true });
    }));
  await Promise.race([Promise.all([...attente, doc.fonts?.ready]), new Promise((ok) => setTimeout(ok, delaiMax))]);
}
