# Référentiel éditorial responsive : audit (phase A) et mise en œuvre (phase B)

Rien n'a encore été modifié. Ce document décrit l'existant, le compare aux références professionnelles et propose des valeurs. Les changements structurels attendent une validation.

## 1. Méthode

- **Code.** Lu : globals.css, lib/styles-globaux.ts, lib/blocs.ts, lib/appareils.ts, TexteRiche, page article, import PDF.
- **Mesures.** Faites sur un vrai article publié de 32 blocs (interview de l'ARCEP), dans le navigateur, à 320, 360, 390, 768, 1024, 1280 et 1440 px. Les valeurs relevées sont celles calculées par le navigateur.
- **Références.** Pages lues le 7 décembre 2026. Les colonnes « Référence » ne citent que des valeurs écrites sur ces pages :
  - **BBC GEL** : typographie et grille.
  - **USWDS** : typographie et espacements.
  - **GOV.UK** : échelle typographique et espacements.
  - **NICE** : responsive.
- **Sources inutilisables :**
  - **design.theguardian.com** : site inaccessible (il refuse la lecture automatique). Aucune valeur n'en est tirée.
  - **Étude NYT** (dvschultz) et **article Figma** (techreport.ngo) : lus, mais sans aucune valeur chiffrée. Ils ne servent qu'au principe « blocs empilés plutôt que flottants » et à la centralisation des variables (cas de The Economist).

## 2. État des lieux

| Sujet | Constat |
|---|---|
| Un seul rendu | Constructeur et import PDF produisent le même JSON, affiché par `TexteRiche` avec la même feuille (`.corps-article`). Un référentiel appliqué là vaut pour les deux, sans toucher à l'import. |
| Tokens existants | Les **styles globaux** (lib/styles-globaux.ts) pilotent des variables `--sg-…` dont la valeur par défaut est la charte. Le super administrateur peut les modifier sans code, et un réglage posé sur un bloc l'emporte toujours. C'est déjà un référentiel centralisé partiel : à **réutiliser**, pas à doubler. |
| Valeurs dispersées | Une partie des valeurs n'est pas dans ces variables : taille du titre (lib/blocs.ts, classes Tailwind), interlignes, espacements, marges de page (classes de la page article), règles « petits écrans » (globals.css, recopiées dans lib/appareils.ts pour l'éditeur), seuils du contrôle (lib/responsive-guard/regles.ts). |
| Breakpoints | Ceux de Tailwind : 640, 768, 1024, 1280. Ils concordent avec les références : GOV.UK et USWDS changent d'échelle à 640 px, USWDS passe en « desktop » à 1024. **Aucune raison de les changer.** |
| Contrôle | DIWAA RESPONSIVE GUARD existe : 13 règles, aperçu multi-écrans, bilan avant publication. Il reste la phase Playwright. |
| Tableaux | Pas de bloc tableau : sans objet. |

## 3. Mesures et comparaison

Les valeurs mesurées sont en px, sur l'article de référence. La « largeur de texte » exclut la barre de défilement (15 px dans les mesures).

| Écran | Largeur de texte | Caractères par ligne | Corps | Interligne | Entre paragraphes | Alignement | H1 | Chapô | H2 |
|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|
| 320 | 272 | ≈ 25 | 17 | 1,8 | 18,7 | gauche | 28 | 17 | 22 |
| 360 | 312 | ≈ 30 | 17 | 1,8 | 18,7 | gauche | 28 | 17 | 22 |
| 390 | 342 | ≈ 33 | 17 | 1,8 | 18,7 | gauche | 28 | 17 | 22 |
| 768 | 720 | ≈ 71 | 17 | 1,8 | 21,3 | justifié | 48 | 22 | 26 |
| 1024 | 644 | ≈ 66 | 17 | 1,8 | 21,3 | justifié | 60 | 22 | 26 |
| 1280 | 804 | **≈ 81** | 17 | 1,8 | 21,3 | justifié | 60 | 22 | 26 |
| 1440 | 804 | **≈ 81** | 17 | 1,8 | 21,3 | justifié | 60 | 22 | 26 |

Aucun défilement horizontal n'a été mesuré à ces largeurs (le menu a été corrigé le 7 décembre). H3, légendes et crédits sont lus dans le CSS, car l'article n'en contient pas : H3 17 px sur téléphone et 20 px au-delà, légende 14 px, crédit 12 px.

## 3 bis. Comparaison avec la démo JNews « Bloomnews »

- **Source** : https://jnews.jegstudio.com/bloomnews/, consultée le 7 décembre 2026 à la demande de la rédaction.
- **Méthode** : un article mesuré dans Edge aux 7 mêmes largeurs, avec des captures à 390 et 1440 px. Les valeurs sont celles calculées par le navigateur.
- **Nature de la source** : un thème WordPress commercial. C'est un point de comparaison, pas une norme ni un modèle à copier.

| Écran | Largeur de texte | Caractères par ligne | Corps | Interligne | Entre paragraphes | Alignement | H1 |
|---:|---:|---:|---:|---:|---:|---|---:|
| 320 | 290 | ≈ 34 | 16 (Heebo) | 1,6 | 16 | gauche | 32 (Poppins 700) |
| 360 | 330 | ≈ 41 | 16 | 1,6 | 16 | gauche | 32 |
| 390 | 360 | ≈ 44 | 16 | 1,6 | 16 | gauche | 32 |
| 768 | 720 | ≈ 88 | 16 | 1,6 | 16 | gauche | 33,6 |
| 1024 | 617 | ≈ 68 | 16 | 1,6 | 20 | gauche | 33,6 |
| 1280 | 750 | ≈ 88 | 16 | 1,6 | 20 | gauche | 42 |
| 1440 | 750 | ≈ 88 | 16 | 1,6 | 20 | gauche | 42 |

Autres relevés :

- **Grille et marges** : conteneur de 1170 px, colonne latérale de 390 px sur ordinateur, marges de 15 px sur téléphone, aucun défilement horizontal.
- **Titres** : relevés à 27 puis 31 px pour un H2 et 24 px pour un H3. **Non vérifié** qu'il s'agisse d'intertitres du texte : ils peuvent appartenir à des blocs voisins.
- **Mise en page** : titre de l'article aligné à gauche, lettrine sur le premier paragraphe.

Ce que la démo confirme dans les propositions :

- **Alignement** : texte à gauche sur tous les écrans.
- **Interligne** : 1,6, plus serré que les 1,8 de DiwaaMag.
- **Titre de l'article** : 32 px sur téléphone et 42 px sur ordinateur, bien en dessous des 60 px de DiwaaMag.
- **Marges** : petites sur téléphone (15–16 px).

Ce qu'elle ne fait pas mieux : **88 caractères par ligne** sur tablette et ordinateur, au-delà des 60–70 recommandés par GEL et WCAG et des 66 visés par USWDS. C'est à ne pas reproduire. Son corps de 16 px est aussi plus petit que les 17 px de DiwaaMag, pour une police (Heebo) plus étroite que Montserrat.

## 4. Décisions proposées

### 4.1 Longueur de ligne sur ordinateur

- **Constat** : environ 81 caractères par ligne à partir de 1280 px.
- **Références** :
  - GEL cite le critère WCAG 1.4.8 : « pas plus de 80 caractères, mais entre 60 et 70 c'est mieux encore », avec l'exemple `max-width: 65ch` ;
  - USWDS : « 45 à 90 caractères », « une bonne cible pour les textes longs : 66 caractères ».
- **Décision proposée (A)** : corps à **18 px à partir de 1024 px**. Cela donne environ 76 caractères dans la colonne actuelle (804 px), et le brief prévoit 18 px sur ordinateur. Rien ne change dans la mise en page.
- **Option (B), plus marquée** : limiter les **paragraphes** à environ 68ch (environ 700 px) et laisser images, colonnes et encadrés à 804 px. C'est le principe des grands sites de presse, mais cela change l'aspect des pages. À valider sur captures.
- **Validation** : le contrôle mesurera les caractères par ligne à chaque largeur. Le seuil d'alerte passe de 95 à 80 (GEL et WCAG).

### 4.2 Alignement

- **Constat** : justifié à partir de 640 px, et à gauche en dessous (décision du 7 décembre).
- **Références** : GEL a pour règle de ne pas justifier (« mandate not to justify text ») ; USWDS aligne à gauche et ne propose aucun autre alignement ; le brief demande « à gauche plutôt que justifié ».
- **Décision proposée** : **à gauche partout**. C'est possible **sans code** : Styles du texte › Paragraphe › Alignement › « À gauche ». La règle actuelle sur téléphone reste en place. Un alignement choisi sur un bloc reste prioritaire.

### 4.3 Interligne du corps

- **Constat** : 1,8, sur toutes les largeurs (la valeur du style global l'emporte sur la règle « petits écrans » de 1,75).
- **Références** : USWDS demande « au moins 1,5 » pour les textes longs ; WCAG, cité par GEL, fixe un minimum de 1,5 ; GOV.UK utilise 25 px pour 19 px (environ 1,3) ; le brief propose 1,6 à 1,65.
- **Décision proposée** : **1,7**. Montserrat a un grand œil (hauteur des minuscules), ce qui justifie de rester un peu au-dessus de la fourchette du brief. Les options du style global deviennent : Serré 1,6, Normal 1,7, Aéré 1,85.

### 4.4 Hiérarchie des titres

| | Actuel (tél. / tab. / ordi.) | Références | Proposé |
|---|---|---|---|
| H1 « Normale » | 28 / 48 / 60 | GOV.UK xl : 32 / 48 ; brief : 30–34 / 36–42 / 42–48 ; Bloomnews : 32 / 33,6 / 42 | **32 / 42 / 48** |
| H2 | 22 / 26 / 26 | GOV.UK l : 27 / 36, m : 21 / 24 ; brief : 25–28 / 28–32 / 30–36 | **24 / 28 / 30** |
| H3 | **17** / 20 / 20 | GOV.UK m : 21 / 24 ; brief : 21–23 / 23–25 / 24–28 | **20 / 22 / 22** |
| Chapô | 17 / 22 / 22 | GOV.UK body-l : 21 / 24 | 18 / 22 / 22 |
| Légende | 14 | brief : 13–14 | 14 (inchangé) |
| Crédit | 12 | (aucune) | 12 (inchangé) |

Le point le plus net : **le H3 fait 17 px sur téléphone, comme le texte**, et ne s'en distingue que par la graisse. Le H1 à 60 px reste le choix de marque le plus discutable : sur un titre long comme celui de l'ARCEP, il occupe beaucoup de lignes. Les tailles « Réduite », « Grande » et « Très grande » suivraient la même échelle.

### 4.5 Espacements

- **Constat** :
  - entre paragraphes : 1,25 em (21 px), et 1,1 em sur téléphone ;
  - avant un H2 : 2 em (52 px) ;
  - sections : 1,25 à 3,5 em.
- **Références** :
  - USWDS : entre paragraphes, au moins 1 em et pas plus de 1,5 em ; au-dessus d'un titre, au moins 1,5 fois l'espace en dessous ;
  - GEL : `p + p` à 1,375 rem, `h2` à 2,75 rem avant ;
  - GOV.UK : échelle de 5 à 60 px, avec un palier à 640 px.
- **Décision proposée** : les valeurs sont **conformes, on les garde**. Elles sont exprimées en em, donc elles suivent la taille du corps. Elles deviennent des variables nommées (§ 5).

### 4.6 Marges de page sur téléphone

- **Constat** : 24 px de chaque côté. Ce choix servait le texte justifié.
- **Références** : USWDS demande au moins 1 unité sur mobile (unités non lues) ; le brief propose 16 px.
- **Décision proposée** : **20 px sous 640 px**. Cela donne environ 1 caractère de plus par ligne à 320 px, sans coller au bord. Variante possible : 16 px.

### 4.7 Grille et largeurs

- **Constat** : article jusqu'à 1152 px (`max-w-6xl`), texte de 804 px et colonne de 300 px à partir de 1024.
- **Brief** : zone éditoriale de 1100 à 1200 px, lecture de 650 à 760 px.
- **Décision proposée** : **on garde la grille**. La largeur de lecture est traitée par la taille du corps (A) ou par la mesure en ch (B).

## 5. Tokens centralisés proposés

Le principe : **une seule source par valeur**, en réutilisant le mécanisme des styles globaux.

1. **app/globals.css**, bloc `:root` « Référentiel éditorial » : `--rf-corps`, `--rf-corps-ordi`, `--rf-interligne`, `--rf-mesure`, `--rf-espace-paragraphe`, `--rf-espace-titre`, `--rf-espace-section`, `--rf-marge-page`, `--rf-h1-…`, `--rf-h2-…`, `--rf-h3-…`, `--rf-legende`, `--rf-credit`.
   - Les règles `.corps-article` lisent `var(--sg-…, var(--rf-…))` : le style global l'emporte s'il est réglé, sinon c'est le référentiel.
   - Les paliers de largeur sont gérés dans ce seul bloc.
2. **lib/referentiel.ts** : les mêmes valeurs en TypeScript, pour le contrôle (seuils) et les libellés de l'interface.
   - Un **test Vitest** relit globals.css et vérifie que les deux sources concordent.
3. **Doublons à supprimer :**
   - les règles « petits écrans » recopiées dans lib/appareils.ts lisent les mêmes variables ;
   - les tailles de titre de lib/blocs.ts utilisent `--rf-h1-…` au lieu de classes fixes.

## 6. Contrôleur de qualité

Il existe déjà (DIWAA RESPONSIVE GUARD). Ajouts proposés, sans nouvelle dépendance :

- seuil « lignes trop longues » à **80 caractères** (au lieu de 95) ;
- nouvelle règle « **taille hors référentiel** » (information) : corps, titres ou légendes différents des tokens. C'est utile pour repérer les réglages par bloc qui dégradent la lecture ;
- nouvelle règle « **image sans légende** » (information) ;
- **contraste** : axe-core est déjà présent, mais seulement comme dépendance de l'outil de lint. L'utiliser au contrôle demande de l'ajouter en dépendance directe. Je propose de le faire avec la phase Playwright.

La séparation rendu / diagnostic / tests est déjà en place : CSS et composants ; lib/responsive-guard/audit.ts ; tests (Vitest, puis Playwright).

## 7. Tests

Matrice : **320, 360, 390, 768, 1024, 1280, 1440** (la demande de ce brief), plus 430 et 1920 (cahier RESPONSIVE GUARD).

Cas à couvrir :
- titres court et très long ;
- article long avec H2 et H3 ;
- images et légendes ;
- un article importé depuis un PDF ;
- listes, citations et liens longs.

Pas encore fait : Playwright (Edge installé, aucun téléchargement), avec un article de test fixe et des captures de référence.

## 8. Compatibilité et risques

- **Sans migration.** Aucune donnée d'article n'est modifiée : tout passe par le CSS. Les réglages par bloc et les styles globaux déjà choisis restent prioritaires.
- **Changement visible.** Tous les articles, anciens compris, changent d'aspect d'un coup : interligne, titres, alignement, marges. Les captures avant/après de 3 articles (court, long, PDF) seront présentées avant la mise en ligne.
- **Risque : titres plus petits.** Les titres réglés « Grande » ou « Très grande » sur des titres courts restent possibles.
- **Retour arrière.** Remettre les anciennes valeurs des variables `--rf-…`, au même endroit.

## 9. Fichiers qui seraient modifiés

| Fichier | Modification |
|---|---|
| app/globals.css | Ajout des tokens `--rf-…` ; les règles du corps les lisent |
| lib/referentiel.ts (nouveau) | Tokens en TypeScript |
| tests/referentiel.test.ts (nouveau) | Concordance entre CSS et TypeScript |
| lib/styles-globaux.ts | Options de taille et d'interligne alignées sur le référentiel |
| lib/blocs.ts | Tailles du titre H1 |
| lib/appareils.ts | Aperçu Téléphone : variables au lieu de copies |
| app/[lang]/article/[slug]/page.tsx, cadre de contrôle, aperçu | Marge de page |
| lib/responsive-guard/regles.ts, audit.ts | Seuils tirés du référentiel, 2 règles d'information |
| docs/referentiel-editorial.md | Charte finale (valeur, référence, raison) |

## 10. Phase B : mise en œuvre (7 décembre 2026)

Inspirée des références de la phase A et de la démo Bloomnews (alignement à gauche, interligne plus serré, titres
moins massifs), sans en reprendre les défauts mesurés (lignes de ~88 caractères sur ordinateur).

### 10.1 Valeurs retenues

| Variable | Rôle | Téléphone (< 640) | Tablette (640–1023) | Ordinateur (≥ 1024) | Avant |
|---|---|---|---|---|---|
| `--rf-corps` | Texte courant | 17 px | 17 px | 18 px | 17 px partout |
| `--rf-interligne` | Interligne | 1,7 | 1,7 | 1,7 | 1,75 / 1,8 |
| `--rf-espace-paragraphe` | Entre paragraphes | 1,1 em | 1,25 em | 1,25 em | inchangé |
| `--rf-h1` | Titre (taille normale) | 26 → 28 px (fluide) | 40 px | 48 px | 28 / 48 / 60 |
| `--rf-chapo` | Chapô | 18 px | 22 px | 22 px | 17 / 22 |
| `--rf-h2` | Intertitre | 24 px | 28 px | 30 px | 22 / 26 / 26 |
| `--rf-h2-avant` | Espace avant H2 | 1,7 em | 2 em | 2 em | inchangé |
| `--rf-h3` | Sous-intertitre | 20 px | 22 px | 22 px | 17 / 20 / 20 |
| `--rf-h3-avant` | Espace avant H3 | 1,5 em | 1,75 em | 1,75 em | inchangé |
| `--rf-citation` | Citation | 17 px | 19 px | 19 px | inchangé |
| `--rf-legende` / `--rf-credit` | Légende / crédit | 14 / 12 px | 14 / 12 px | 14 / 12 px | inchangé |
| `--rf-lettrine` | Lettrine | 3,4 em | 4,2 em | 4,2 em | inchangé |
| `--rf-marge-page` | Marge latérale | 20 px | 24 px | 16 px | 24 / 24 / 16 |

Alignement : à gauche sur tous les écrans (la justification reste un style global au choix, jamais sur téléphone).

### 10.2 Rapport par décision

**Source unique des valeurs**
- Constat : tailles et rythmes dispersés (globals.css, règles « petits écrans », copie pour l'aperçu de l'éditeur dans
  lib/appareils.ts, classes Tailwind du titre et du chapô, valeurs des styles globaux).
- Décision : variables `--rf-…` dans un seul bloc de app/globals.css, miroir TypeScript lib/referentiel.ts.
- Justification : une seule valeur à changer ; site, éditeur, builder et imports PDF lisent les mêmes variables
  (même rendu TexteRiche + .corps-article).
- Implémentation : règles `.corps-article` en `var(--sg-…, var(--rf-…))` ; bloc « petits écrans » réduit à
  l'alignement et au retrait des citations ; aperçus Téléphone / Tablette de l'éditeur : les jetons du palier sont
  posés sur `.corps-article` (plus de copie de valeurs) ; tailles « normales » par appareil en `var(--rf-h2/h3)` ;
  TAILLES_TITRE en multiples de `--rf-h1` (×0,85 / ×1,15 / ×1,3) ; chapô et marges de page sur leurs jetons.
- Validation : tests/referentiel.test.ts (CSS = TS pour les 3 paliers, chaque jeton utilisé) ; mesure des aperçus
  éditeur à 1280 px : Ordinateur 18 / 30 / 22 px, Tablette 17 / 28 / 22, Téléphone 17 / 24 / 20, à gauche.
- Limites : les valeurs restent écrites deux fois (CSS et TS), tenues identiques par le test et non générées.

**Alignement à gauche**
- Constat : texte justifié dès 640 px ; rivières de blancs visibles sur les colonnes de 630 à 800 px.
- Décision : à gauche partout par défaut ; « Justifié » reste un choix des styles globaux.
- Justification : pratique des titres de référence et de Bloomnews ; lisibilité (espacement régulier des mots).
- Implémentation : option « À gauche » placée en premier (= défaut) dans lib/styles-globaux.ts ; repli CSS `left`.
- Validation : mesures « align: left » aux 7 largeurs sur les 3 articles.
- Limites : si un super administrateur avait enregistré « À gauche », rien ne change ; s'il choisit « Justifié »,
  la justification revient (sauf téléphone).

**Corps 18 px sur ordinateur, interligne 1,7**
- Constat : 17 px sur 804 px de colonne = 81 à 89 caractères par ligne (au-delà de la cible 45–80).
- Décision : 18 px à partir de 1024 px ; interligne 1,7 partout.
- Justification : ramène la ligne dans la cible sans toucher à la grille ; 1,7 reste aéré pour Montserrat.
- Validation : 1280 px : 74 (court), 80 (long), 78 (PDF) caractères par ligne ; 1024 px : 60 à 63.
- Limites : les styles globaux « Petite / Grande » sont désormais relatifs (±1 px) au lieu de valeurs fixes.

**Titres**
- Constat : H1 à 60 px sur 4 à 5 lignes sur ordinateur ; H3 à 17 px sur téléphone (= taille du texte).
- Décision : H1 26–28 / 40 / 48 px, H2 24 / 28 / 30, H3 20 / 22 / 22.
- Validation : H1 sur 3 à 4 lignes sur ordinateur (au lieu de 4 à 5) ; hiérarchie H2 > H3 > texte testée sur chaque palier.
- Limites : le H1 d'un titre très long reste sur 5–6 lignes à 320 px (le contrôle le signale : TITRE_MORCELE) ;
  les tailles « Grande / Très grande » du titre sont plus modestes qu'avant (×1,15 / ×1,3 de la base).

**Contrôle qualité (Responsive Guard, règles v2)**
- Décision : seuils lus dans le référentiel (90 caractères par ligne max, 15 px, 12 px) ; caractères par ligne
  mesurés (texte / lignes, paragraphes d'au moins 3 lignes) au lieu d'une estimation ; nouvelle règle
  INTERLIGNE_SERRE (< 1,4) ; contrôles de lecture limités au texte courant (hors citations, encadrés, colonnes et
  styles de texte, qui ont des tailles voulues : cela supprime aussi un faux PETIT_TEXTE sur les signatures).
- Validation : article PDF à 320 / 768 / 1280 px : aucun signalement sauf TITRE_MORCELE légitime à 320 px ;
  contre-épreuve (texte forcé à 13 px / 1,2) : PETIT_TEXTE, INTERLIGNE_SERRE et LIGNES_LONGUES déclenchés.
- Limites : VERSION_REGLES passe à 2 ; les bilans enregistrés en v1 restent lisibles.

### 10.3 Mesures avant / après (3 articles, 7 largeurs)

Aucun débordement horizontal, avant comme après, aux 7 largeurs (320, 360, 390, 768, 1024, 1280, 1440) sur
l'article court, l'article long (interview ARCEP) et un article produit par le convertisseur d'import PDF
(blocsVersTiptap). Largeur de texte à 320 px : 272 → 280 px (marge 20 px).

### 10.4 Fichiers modifiés

- app/globals.css : bloc du référentiel, règles .corps-article branchées, bloc « petits écrans » allégé.
- lib/referentiel.ts (nouveau), tests/referentiel.test.ts (nouveau, 11 tests).
- lib/styles-globaux.ts : défauts sur les jetons, alignement à gauche par défaut, paliers relatifs.
- lib/appareils.ts : aperçu Téléphone sans copie de valeurs, tailles normales par appareil sur les jetons.
- lib/blocs.ts : tailles du titre sur `--rf-h1`.
- components/site/article-entete.tsx : chapô sur `--rf-chapo`.
- app/[lang]/article/[slug]/page.tsx, app/admin/(espace)/articles/[id]/apercu/page.tsx,
  app/admin/cadre-responsive/[id]/page.tsx : marge de page sur `--rf-marge-page`.
- lib/responsive-guard/regles.ts, lib/responsive-guard/audit.ts : règles v2.

Pas de migration de base de données. Points de rupture Tailwind inchangés.

### 10.5 Retour arrière

Tout est en CSS et en constantes : revenir au commit précédent suffit, aucun contenu d'article n'est modifié.
Pour un ajustement ponctuel, changer la valeur dans app/globals.css et lib/referentiel.ts (le test le vérifie).

### 10.6 Tests lancés

`npx tsc --noEmit` (OK), `npx eslint` sur les fichiers modifiés (OK), `npm test` : 61 tests OK (dont 11 nouveaux).
Mesures navigateur (Edge sans interface, protocole DevTools) aux 7 largeurs ; captures 390 et 1280 px.
Non fait : tests Playwright automatisés dans le dépôt (phase 3 du Guard, à décider).

## 11. Révision : valeurs Bloomnews et commentaires de la maquette (7 décembre 2026)

Demande : appliquer exactement les valeurs de style, d'animation et de structuration de l'information de la démo
Bloomnews, et les commentaires laissés sur la maquette avant / après (police plus petite sur téléphone, titre et
chapô alignés, image à la une trop grande). Polices et couleurs DIWA conservées (identité de la marque).

- Constat (mesures de la démo, styles calculés à 390 / 768 / 1280 px) : texte 16 px / 1,6 ; 16 px entre paragraphes
  (20 px dès 1024) ; H1 32 / 33,6 / 42 px, interligne 1,2, approche −0,04 em ; chapô 18 / 20 px, interligne 1,4 ;
  H2 27,25 / 31,25 px (1,35) ; H3 21,6 / 25 px (1,4), 1 em avant, 0,5 em après ; exergue 16 / 19,2 / 24 px (1,5) ;
  signature 13 px ; fil d'Ariane 14 px ; marges 15 px ; conteneur 1170 px = colonne 750 px + colonne latérale 390 px
  (30 px de retrait) ; image à la une 2:1 dans la colonne, légende à droite ; ordre : fil d'Ariane, en-tête, image,
  partage, texte, mots-clés, partage, auteur, articles liés (3 colonnes), commentaires ; transitions 0,2 s sur les
  liens, opacité 0,75 au survol des boutons de partage.
- Décision : jetons --rf-… remplacés par ces valeurs ; nouveaux jetons --rf-h1-interligne, --rf-titre-apres,
  --rf-exergue ; en-tête aligné à gauche ; gabarit 1170 / 750 / 390 sur la page publique, l'aperçu de relecture et le
  cadre du contrôle multi-écrans ; articles liés dans la colonne ; liens du texte en transition de couleur 0,2 s.
- Écart volontaire : légende de l'image à la une en 12 px (Bloomnews : 11 px), plancher de lisibilité du contrôle.
- Validation : mesures aux 7 largeurs sur les 3 articles : colonne 750 px à 1280 / 1440, marges 15 px, 16 / 1,6,
  H1 32 / 33,6 / 42, H2 27,2 / 31,2, H3 21,6 / 25, exergue 16 / 19,2 / 24, 79 à 89 caractères par ligne sur
  ordinateur, aucun débordement. Tests : 61 OK ; tsc et eslint OK.
- Limites : les titres DIWA, plus longs que ceux de la démo, font 6 à 7 lignes à 320 px avec un H1 de 32 px
  (contrôle : TITRE_MORCELE ; option de titre « Réduite » disponible). Lignes à 89 caractères sur ordinateur pour
  les textes aux mots courts, comme sur Bloomnews (88), sous le seuil du contrôle (90).

### 11.1 Alignement : retour au texte justifié (commentaire de la maquette, 7 décembre 2026)

- Constat : la rédaction préfère l'aspect justifié, y compris sur téléphone.
- Décision : paragraphes justifiés sur tous les écrans, avec césure française ; « À gauche » reste un style global.
  Cela remplace l'alignement à gauche des sections 10.2 et 11, et la règle « à gauche sous 640 px » du
  Responsive Guard (docs/responsive-guard.md).
- Implémentation : repli `var(--sg-p-align, justify)` ; option « Justifié (césure) » en premier dans les styles
  globaux ; règle « petits écrans » et aperçu Téléphone de l'éditeur sans forçage à gauche.
- Validation : alignement « justify » mesuré aux 7 largeurs sur les articles court et long, aucun débordement ;
  61 tests OK.
- Limites : sur colonne étroite (290 à 360 px), quelques lignes gardent des espaces larges entre les mots malgré la
  césure.

### 11.2 Téléphone : tailles réduites (commentaire de la maquette, 7 décembre 2026)

- Constat : sur téléphone, les tailles Bloomnews (texte 16 px, titre 32 px) paraissent encore grandes ; les longs
  titres DIWA prennent 6 à 7 lignes à 320 px.
- Décision (palier téléphone < 640 px seulement) : texte 15 px, H1 24 px, chapô 16 px, H2 21 px, H3 18 px,
  citation 15 px, légende 13 px ; exergue 16 px et crédit 12 px inchangés. Tablette et ordinateur inchangés.
- Validation : mesures à 320 / 360 / 390 px sur les articles court et long : texte 15 px, 34 à 44 caractères par
  ligne, titre sur 4 à 5 lignes, aucun débordement ; hiérarchie et tailles minimales testées sur les 3 paliers
  (61 tests OK).
- Limites : 15 px est le plancher du contrôle qualité (PETIT_TEXTE) ; descendre plus bas déclencherait l'alerte.

### 11.3 Encadré auteur et newsletter (commentaires de la maquette, 7 décembre 2026)

- Constat : l'encadré auteur affichait un monogramme « R » et des textes trop grands sur téléphone. L'encadré
  newsletter avait un cercle jaune décoratif et un fond uni ; un premier fond image à 15 % était trop pâle en thème
  clair.
- Décision :
  - Auteur : logo du magazine (`/icons/icon-192.png`) dans le cercle (48 px sur téléphone, 64 px à partir de 640 px).
    Textes sur téléphone : libellé 10 px, nom 15 px, bio 13 px (12 / 18 / 14 px au-delà).
  - Newsletter : cercle jaune supprimé. La couverture du dernier numéro sert de fond.
    - Thème clair : couverture à 55 % d'opacité sous un voile `fond-2` dégradé (80 % en haut, 25 % en bas).
    - Thème sombre : couverture à 20 % sous un voile noir.
    - Le formulaire suit le thème (`sombre="theme"`).
- Implémentation : `app/[lang]/article/[slug]/page.tsx` (encadré auteur), `components/site/barre-laterale.tsx`
  (`BlocNewsletter`), `components/site/interactifs.tsx` (`FormulaireNewsletter`, variante « theme »).
- Validation : captures à 1280 et 390 px en thème clair et sombre. La couverture est visible, le titre, le texte et le
  champ restent lisibles. tsc et eslint sans erreur, 61 tests OK.
- Limites : le contraste dépend de la couverture du mois. Il n'est pas mesuré automatiquement : à vérifier à chaque
  nouveau numéro.
- Couverture affichée : le bloc prend toujours celle du dernier numéro publié (`getNumeros(lang)[0]`, tri par mois
  décroissant). En production (vérifié sur diwaamag.com le 7 décembre 2026), c'est « DIWAA MAG 2026 » ; la base
  locale ne contient que le numéro de décembre 2025. Pour les captures de la maquette, la couverture 2026 de la
  production a été substituée dans la page ; aucune base n'a été modifiée.
