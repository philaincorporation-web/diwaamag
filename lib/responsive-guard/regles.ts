// DIWAA RESPONSIVE GUARD : règles déclaratives du contrôle multi-écrans (docs/responsive-guard.md).
// Module neutre (navigateur et serveur) : écrans de référence, règles et seuils versionnés, bilan.
// Les mesures elles-mêmes sont faites dans le navigateur par lib/responsive-guard/audit.ts. Les seuils de lisibilité
// viennent du référentiel éditorial (lib/referentiel.ts).
import { LISIBILITE } from "@/lib/referentiel";

/** Version des règles : à augmenter quand une règle ou un seuil change (enregistrée avec chaque bilan). */
export const VERSION_REGLES = 3;

export type Gravite = "erreur" | "avertissement" | "information";
export const GRAVITES: Gravite[] = ["erreur", "avertissement", "information"];
export const LIBELLES_GRAVITE: Record<Gravite, string> = { erreur: "Erreur", avertissement: "Avertissement", information: "Information" };

/** Écrans de référence (largeur et hauteur CSS en portrait). Une matrice de test, pas une liste d'appareils. */
export const ECRANS = [
  { largeur: 320, hauteur: 640, profil: "Petit téléphone", type: "telephone" },
  { largeur: 375, hauteur: 812, profil: "Téléphone", type: "telephone" },
  { largeur: 430, hauteur: 932, profil: "Grand téléphone", type: "telephone" },
  { largeur: 768, hauteur: 1024, profil: "Tablette", type: "tablette" },
  { largeur: 1024, hauteur: 768, profil: "Tablette paysage", type: "ordinateur" },
  { largeur: 1280, hauteur: 800, profil: "Ordinateur", type: "ordinateur" },
  { largeur: 1440, hauteur: 900, profil: "Grand écran", type: "ordinateur" },
  { largeur: 1920, hauteur: 1080, profil: "Très grand écran", type: "ordinateur" },
] as const;
export type Ecran = { largeur: number; hauteur: number; profil: string; type: "telephone" | "tablette" | "ordinateur" };

/** Dimensions en paysage : la plus grande des deux devient la largeur. */
export function enPaysage(e: Ecran): Ecran {
  return { ...e, largeur: Math.max(e.largeur, e.hauteur), hauteur: Math.min(e.largeur, e.hauteur) };
}

/** Seuils (réglables ici, testés dans tests/responsive-guard). */
export const SEUILS = {
  /** Tolérance des arrondis, en px. */
  tolerance: 2,
  /** Lignes de texte trop longues au-delà de ce nombre de caractères (mesuré sur les paragraphes d'au moins 3 lignes). */
  caracteresParLigne: LISIBILITE.caracteresParLigneMax,
  /** Interligne minimal du texte courant (hauteur de ligne / taille). */
  interligne: LISIBILITE.interligneMin,
  /** Titre « morcelé » : au moins tant de lignes… */
  lignesTitre: 4,
  /** … avec en moyenne moins de mots par ligne. */
  motsParLigneTitre: 2.2,
  /** Taille minimale des légendes et crédits, en px. */
  taillePetitTexte: LISIBILITE.taillePetitTexte,
  /** Taille minimale des paragraphes, en px. */
  tailleParagraphe: LISIBILITE.tailleParagraphe,
  /** Largeur minimale d'une colonne côte à côte, en px. */
  largeurColonne: 140,
  /** Déformation tolérée entre proportions naturelles et affichées (« fill »), en part. */
  deformation: 0.03,
  /** Image rognée par son format (recadrage) : alerte au-delà de cette part de la photo cachée. */
  recadrage: 0.1,
  /** Image surdimensionnée : plus de N fois les pixels affichés (densité de l'écran comprise)… */
  surdimension: 2.5,
  /** … et au moins cette largeur naturelle, en px. */
  largeurMinSurdimension: 1200,
} as const;

export type CodeRegle =
  | "PAGE_DEBORDEMENT"
  | "BLOC_DEBORDEMENT"
  | "IMAGE_CASSEE"
  | "IMAGE_DEBORDEMENT"
  | "IMAGE_DEFORMEE"
  | "IMAGE_RECADREE"
  | "IMAGE_COUPEE"
  | "IMAGE_ALT"
  | "IMAGE_SURDIMENSIONNEE"
  | "TEXTE_DEBORDEMENT"
  | "TEXTE_COUPE"
  | "TITRE_MORCELE"
  | "LIGNES_LONGUES"
  | "COLONNE_ETROITE"
  | "PETIT_TEXTE"
  | "INTERLIGNE_SERRE";

export type Regle = { gravite: Gravite; titre: string; conseil: string; blocs: string };

/** Règles, par code : gravité, intitulé, conseil de correction, blocs concernés. */
export const REGLES: Record<CodeRegle, Regle> = {
  PAGE_DEBORDEMENT: {
    gravite: "erreur",
    titre: "La page défile horizontalement",
    conseil: "Le lecteur doit faire défiler la page sur le côté. Corriger l'élément signalé (souvent une image ou un bloc de largeur fixe).",
    blocs: "page",
  },
  BLOC_DEBORDEMENT: {
    gravite: "erreur",
    titre: "Le bloc dépasse de la colonne de texte",
    conseil: "Mettre l'image en taille « pleine » ou retirer la largeur imposée ; sur téléphone, les colonnes s'empilent.",
    blocs: "tous",
  },
  IMAGE_CASSEE: {
    gravite: "erreur",
    titre: "Image introuvable",
    conseil: "Le fichier ne se charge pas. Remplacer l'image depuis la médiathèque.",
    blocs: "image",
  },
  IMAGE_DEBORDEMENT: {
    gravite: "avertissement",
    titre: "L'image est plus large que son cadre",
    conseil: "Choisir une taille d'image plus petite dans l'onglet Style du bloc.",
    blocs: "image",
  },
  IMAGE_DEFORMEE: {
    gravite: "avertissement",
    titre: "Image déformée",
    conseil: "Les proportions affichées diffèrent de celles de la photo. Choisir « Proportions d'origine » ou un format avec recadrage.",
    blocs: "image",
  },
  IMAGE_RECADREE: {
    gravite: "avertissement",
    titre: "Image rognée",
    conseil: "Le format choisi (paysage, carré, portrait…) cache une partie de la photo sur cet écran. Choisir « Proportions d'origine » pour la montrer en entier.",
    blocs: "image",
  },
  IMAGE_COUPEE: {
    gravite: "erreur",
    titre: "Image coupée par son cadre",
    conseil: "Une partie de l'image est masquée par le bloc qui la contient. Remettre l'image en pleine largeur, centrée, aux proportions d'origine.",
    blocs: "image",
  },
  IMAGE_ALT: {
    gravite: "information",
    titre: "Texte alternatif absent",
    conseil: "Décrire l'image dans le champ « Texte alternatif » (lecteurs d'écran, référencement).",
    blocs: "image",
  },
  IMAGE_SURDIMENSIONNEE: {
    gravite: "information",
    titre: "Image bien plus grande que son affichage",
    conseil: "Le téléphone télécharge plus de pixels qu'il n'en affiche. Réduire la largeur à l'export dans le Studio image.",
    blocs: "image",
  },
  TEXTE_DEBORDEMENT: {
    gravite: "avertissement",
    titre: "Un mot ou un lien dépasse",
    conseil: "Un mot très long ou une adresse web ne se coupe pas. Raccourcir le texte du lien ou l'écrire en toutes lettres.",
    blocs: "texte",
  },
  TEXTE_COUPE: {
    gravite: "erreur",
    titre: "Texte coupé",
    conseil: "Une hauteur fixe cache la fin du texte. Retirer la hauteur imposée ou raccourcir le texte.",
    blocs: "texte",
  },
  TITRE_MORCELE: {
    gravite: "avertissement",
    titre: "Titre coupé en nombreuses lignes courtes",
    conseil: "Raccourcir le titre, ou choisir une taille plus petite pour le téléphone (onglet Responsive du bloc).",
    blocs: "titre",
  },
  LIGNES_LONGUES: {
    gravite: "avertissement",
    titre: "Lignes de texte trop longues",
    conseil: "Au-delà d'environ 90 caractères par ligne (45 à 80 idéalement), la lecture fatigue. Utiliser une section « largeur resserrée ».",
    blocs: "texte",
  },
  COLONNE_ETROITE: {
    gravite: "avertissement",
    titre: "Colonne trop étroite",
    conseil: "Choisir une répartition plus équilibrée, ou moins de colonnes.",
    blocs: "colonnes",
  },
  PETIT_TEXTE: {
    gravite: "avertissement",
    titre: "Texte trop petit",
    conseil: "Remettre la taille par défaut (Styles globaux ou onglet Style du bloc).",
    blocs: "texte",
  },
  INTERLIGNE_SERRE: {
    gravite: "avertissement",
    titre: "Interligne trop serré",
    conseil: "Remettre l'interligne par défaut (Styles globaux ou onglet Style du bloc) : le texte respire mieux.",
    blocs: "texte",
  },
};

export function estCodeRegle(v: unknown): v is CodeRegle {
  return typeof v === "string" && Object.hasOwn(REGLES, v);
}

/** Problème relevé sur un écran. bloc : repère du bloc de l'article (« 3 », « 3.2 »), null hors du texte. */
export type Probleme = {
  code: CodeRegle;
  gravite: Gravite;
  message: string;
  bloc: string | null;
  /** Description courte de l'élément (balise, classe), pour s'y retrouver hors des blocs. */
  element: string;
};

/** Résultat d'un écran. */
export type ResultatEcran = { largeur: number; hauteur: number; profil: string; problemes: Probleme[] };

export type Exception = { code: string; bloc: string };

/** Clé d'une alerte pour les exceptions : la même règle sur le même bloc, quel que soit l'écran. */
export function cleProbleme(p: { code: string; bloc: string | null }) {
  return `${p.code}@${p.bloc ?? ""}`;
}

export function estExcepte(p: Probleme, exceptions: Exception[]) {
  const cle = cleProbleme(p);
  return exceptions.some((e) => cleProbleme(e) === cle);
}

export type Comptes = Record<Gravite, number>;

export function compter(problemes: { gravite: Gravite }[]): Comptes {
  const c: Comptes = { erreur: 0, avertissement: 0, information: 0 };
  for (const p of problemes) c[p.gravite]++;
  return c;
}

export type Statut = "a-corriger" | "avertissement" | "conforme";
export const LIBELLES_STATUT: Record<Statut, string> = { "a-corriger": "À corriger", avertissement: "Avertissement", conforme: "Conforme" };

export function statut(c: Comptes): Statut {
  return c.erreur ? "a-corriger" : c.avertissement ? "avertissement" : "conforme";
}

/** Bilan enregistré après un contrôle (affiché avant publication) : exceptions déjà retirées. */
export type Bilan = {
  version: number;
  comptes: Comptes;
  /** Nombres par écran. */
  ecrans: { largeur: number; comptes: Comptes }[];
  /** Principaux problèmes, du plus grave au moins grave, une fois chacun (tous écrans confondus). */
  principaux: { code: CodeRegle; gravite: Gravite; bloc: string | null; largeurs: number[]; message: string }[];
};

export const PRINCIPAUX_MAX = 12;

/**
 * Bilan d'un contrôle : les exceptions sont retirées, puis chaque alerte (règle + bloc) compte une fois, avec
 * la liste des écrans où elle apparaît. Les nombres globaux comptent les alertes distinctes, pas les écrans.
 */
export function bilanControle(resultats: ResultatEcran[], exceptions: Exception[]): Bilan {
  const distincts = new Map<string, Bilan["principaux"][number]>();
  const ecrans = resultats.map((r) => {
    const retenus = r.problemes.filter((p) => !estExcepte(p, exceptions));
    for (const p of retenus) {
      const cle = cleProbleme(p);
      const d = distincts.get(cle);
      if (d) {
        if (!d.largeurs.includes(r.largeur)) d.largeurs.push(r.largeur);
      } else distincts.set(cle, { code: p.code, gravite: p.gravite, bloc: p.bloc, largeurs: [r.largeur], message: p.message });
    }
    return { largeur: r.largeur, comptes: compter(retenus) };
  });
  const tous = [...distincts.values()].sort((a, b) => GRAVITES.indexOf(a.gravite) - GRAVITES.indexOf(b.gravite));
  return { version: VERSION_REGLES, comptes: compter(tous), ecrans, principaux: tous.slice(0, PRINCIPAUX_MAX) };
}

/** Repère de bloc valide (« 3 » ou « 3.2 »), ou chaîne vide pour la page. */
export function repereValide(v: unknown): v is string {
  return typeof v === "string" && /^(\d{1,4}(\.\d{1,4})?)?$/.test(v);
}

/** Libellé d'un repère : « Bloc 4 » ou « Section 3, bloc 2 » (numérotés à partir de 1). */
export function libelleBloc(bloc: string | null) {
  if (!bloc) return "Hors du texte";
  const [a, b] = bloc.split(".").map(Number);
  return b === undefined ? `Bloc ${a + 1}` : `Section ${a + 1}, bloc ${b + 1}`;
}
