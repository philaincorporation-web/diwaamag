# DIWAA RESPONSIVE GUARD : audit (phase 0) et plan d'intégration

Ce document est l'état des lieux demandé par le cahier des charges avant tout changement structurant. Il n'y a encore aucune modification du code.

## Décisions du 7 décembre 2026

1. Sous 640 px, le texte est aligné à gauche sur tous les articles, y compris ceux déjà publiés. Il reste justifié au-delà.
2. Les exceptions « volontaires » sont partagées entre tous les rédacteurs, avec leur auteur et leur raison. Il faut pour cela une petite migration, qui ajoute une table sans rien modifier.
3. Une maquette des écrans est montrée avant l'implémentation, puis on passe aux fondations et à la page de contrôle.

## 1. Ce qui existe déjà

| Sujet | État actuel | Fichiers |
|---|---|---|
| Versions | Next.js 16.4 (App Router, Cache Components), React 19.3, TypeScript 5, Tailwind 4.3 (configuration en CSS, `@theme`), Tiptap 3, Vitest 4 | package.json |
| Breakpoints | Ceux de Tailwind par défaut (`sm` 640, `md` 768, `lg` 1024…). Trois appareils définis dans lib/appareils.ts : téléphone < 640, tablette 640 à 1023, ordinateur ≥ 1024 | lib/appareils.ts, app/globals.css |
| Corps d'article | Une seule classe `.corps-article`, déclarée conteneur (`container: article`). Les blocs s'adaptent à la largeur du texte (container queries à 420, 520, 560 et 760 px), pas à celle de l'écran | app/globals.css (lignes 120 à 720) |
| Moteur de rendu | **Un seul.** Les articles du constructeur et ceux importés depuis un PDF sont enregistrés au même format (JSON Tiptap, champ `contenu`) et affichés par le même composant `TexteRiche` | components/site/texte-riche.tsx, lib/import-pdf/conversion.ts |
| Colonnes | Empilées sous 560 px de texte, côte à côte au-delà (`minmax(0, …)`, `min-width: 0`). Ordre inversé possible sur téléphone | globals.css, lib/blocs.ts |
| Images du corps | `next/image`, `sizes` calculé selon la taille du bloc, `loading` lazy. Choix explicite : proportions d'origine (`contain`, 80vh max) ou format imposé (`cover`) avec 5 positions | texte-riche.tsx, globals.css |
| Image de Une | `fill` + `cover` + point focal précis, `preload` | app/[lang]/article/[slug]/page.tsx |
| Réglages par appareil | Cacher un bloc, taille de texte, alignement et hauteur d'espaceur propres à la tablette ou au téléphone ; une seule table produit le CSS du site et celui de l'éditeur | lib/appareils.ts |
| Aperçu dans l'éditeur | Boutons Ordinateur / Tablette (768) / Téléphone (375). C'est l'éditeur lui-même qui se rétrécit ; les règles « petits écrans » du site y sont **recopiées** | components/admin/editeur-riche.tsx, lib/appareils.ts |
| Aperçu de relecture | Page /admin/articles/[id]/apercu : rendu public (`TexteRiche`) de la version enregistrée | app/admin/(espace)/articles/[id]/apercu/page.tsx |
| Texte | Justifié par défaut (`--sg-p-align`, réglable dans Styles globaux), césure automatique, `overflow-wrap: break-word` (les URL longues ne débordent pas) | globals.css |
| Tableaux | **Aucun** : le schéma des blocs n'a pas de tableau. Les contrôles « tableau » du cahier des charges sont sans objet pour l'instant | lib/blocs.ts |
| Tests | Vitest (38 tests, Image Studio). Pas de Playwright, pas de CI (Vercel déploie depuis main). axe-core est présent comme dépendance d'eslint, Microsoft Edge est installé sur le poste | package.json |

## 2. Problèmes et écarts relevés

1. **Aperçu de l'éditeur non fidèle à 100 %.** Il simule le téléphone avec une copie des règles CSS (`PETITS_ECRANS_EDITEUR`). Les règles `@media` du reste de la page (en-tête, Une, barre latérale) ne sont pas visibles, et la copie peut diverger du site.
2. **Réservation de place des images.** Les images du corps sont déclarées en 1200×800 quelle que soit leur forme. Une photo en hauteur en « proportions d'origine » réserve un cadre 3:2 puis la page saute au chargement. La médiathèque connaît pourtant les vraies dimensions (`Media.largeur` / `hauteur`).
3. **Justification sur téléphone.** Le texte est justifié partout, y compris sur un écran de 320 px, où il peut laisser de grands blancs. Le cahier des charges recommande l'alignement à gauche par défaut sur petit écran. C'est une décision éditoriale qui change l'apparence de tous les articles publiés.
4. **Aperçu de relecture différent du site.** Il est en une colonne de 768 px, sans barre latérale ni point focal (`object-top`). Ce qu'on y voit n'est donc pas exactement la page publiée.
5. **Point focal des images du corps** limité à 5 positions (le point précis existe seulement pour la Une).
6. **Aucun contrôle automatique.** Rien ne détecte un débordement, une image cassée ou un texte alternatif manquant avant publication.

## 3. Architecture proposée

Le principe est de réutiliser l'existant (container queries, `TexteRiche`, lib/appareils.ts) et d'ajouter seulement ce qui manque.

### Contrôle multi-écrans (phases 2 et 4)

- **Nouvelle page** /admin/articles/[id]/responsive. Elle affiche l'**aperçu de relecture dans des iframes** de vraies largeurs : 320, 375, 430, 768, 1024, 1280, 1440 et 1920 px, une largeur libre, portrait ou paysage, avec un zoom.
- **Fidélité.** Une iframe est un vrai viewport : les `@media` et les container queries du site s'appliquent exactement comme chez le lecteur. On ne recopie aucun CSS.
- **Diagnostic.** Il est lancé à la demande (bouton « Vérifier le responsive »), dans chaque iframe. Il ne modifie jamais le DOM.
- **Code du diagnostic.** lib/responsive-guard/ contient deux parties, testées avec Vitest :
  - des **règles déclaratives et versionnées** : code, gravité, seuils et type de bloc concerné ;
  - une **fonction d'audit** exécutée dans le navigateur.
- **Contrôles du diagnostic :**
  - débordement horizontal de la page et du corps de l'article (tolérance de 2 px, zones à défilement volontaire exclues) ;
  - image non chargée ou plus large que son conteneur ;
  - `alt` absent ;
  - mot ou titre qui dépasse ;
  - lignes trop longues (au-delà d'environ 90 caractères) ;
  - texte coupé par une hauteur fixe ;
  - colonne trop étroite ;
  - légende trop petite.
- **Identifier le bloc.** `TexteRiche` ajoute un attribut `data-bloc` (index du bloc) sur chaque bloc de premier niveau. Le rapport peut alors dire « bloc 7 » et le constructeur peut le sélectionner.
- **Rapport.** Un tableau par viewport : erreurs, avertissements, informations, explication et conseil. Une alerte peut être marquée « volontaire » (stockage local au départ, sans migration).
- **Avant publication.** Un bilan non bloquant s'affiche (lien vers la page de contrôle). Aucun blocage tant que l'équipe n'a pas mesuré les faux positifs.

### Fondations (phase 1, petites corrections ciblées)

- Dimensions réelles des images : ajouter `largeur` / `hauteur` facultatifs au nœud image, remplis à l'insertion depuis la médiathèque. Les anciens articles gardent le comportement actuel, sans migration de base.
- Aperçu de relecture aligné sur la page publique : même gabarit et point focal.
- Justification sur téléphone : selon votre décision (question ci-dessous).

### Tests automatiques (phase 3)

- **Outil.** `@playwright/test` en dépendance de développement, lancé avec le **Edge déjà installé** (`channel: "msedge"`), donc sans télécharger de navigateur.
- **Ce qui est testé :**
  - une page de test avec des contenus extrêmes : titre et URL très longs, images portrait, paysage, carrée et transparente, longue légende, colonnes, encadré, citation ;
  - la page d'accueil ;
  - un article importé depuis un PDF.
- **Comment c'est testé.** Sur la matrice de 8 largeurs, avec la même fonction d'audit et des captures de référence.
- **Où ça tourne.** En local (`npm run test:ecrans`), puisqu'il n'y a pas de CI. Les captures dépendent de la machine : elles servent de référence sur ce poste.

## 4. Dépendances

Une seule : `@playwright/test` (licence Apache 2.0, développement uniquement, rien d'ajouté au site).

## 5. Retour arrière

- Phases 2 à 4 : du code nouveau seulement (une page d'admin, lib/responsive-guard, les tests). Retirer le lien suffit à les désactiver.
- Phase 1 : des attributs facultatifs. Un ancien article sans dimensions s'affiche comme aujourd'hui.
- Aucune migration de base n'est prévue. Si les exceptions doivent être partagées entre rédacteurs, il en faudra une, additive.

## 6. Mise en œuvre (7 décembre 2026) : fondations, contrôle multi-écrans et bilan avant publication

### Pour la rédaction

- **Ouvrir le contrôle.** Dans un article, la colonne « Publication » contient un encadré « Bilan multi-écrans » avec le bouton « Ouvrir le contrôle multi-écrans ».
- **Vérifier.** Le contrôle porte sur la **version enregistrée** : enregistrez avant de le lancer. Il se lance seul à l'ouverture de la page, puis avec « Vérifier le responsive ».
- **Lire le rapport.** Une carte par écran (À corriger, Avertissement, Conforme). Les blocs signalés sont entourés dans les aperçus : rouge pour une erreur, orange pour un avertissement.
- **Corriger.** « Voir le bloc dans l'éditeur » ouvre l'article avec ce bloc sélectionné.
- **Marquer volontaire.** Avec une raison facultative. L'exception vaut pour la même règle sur le même bloc, sur tous les écrans, et toute l'équipe la voit. On peut l'annuler.
- **Publier.** Rien n'est jamais bloqué : le bilan informe seulement.

### Fichiers

| Fichier | Rôle |
|---|---|
| app/globals.css, lib/appareils.ts | Paragraphes alignés à gauche sous 640 px, sur le site et dans l'aperçu Téléphone de l'éditeur |
| lib/dimensions-images.ts, lib/data.ts | Vraies dimensions des images (médiathèque) ajoutées à l'affichage : aucune donnée réécrite |
| components/site/texte-riche.tsx | Utilise ces dimensions ; option `reperes` (data-bloc « 3 » ou « 3.2 ») réservée à l'aperçu |
| components/site/article-entete.tsx | En-tête et image de Une communs à la page publique, à l'aperçu de relecture et au contrôle |
| app/admin/cadre-responsive/[id] | L'article dans le gabarit public, sans barre d'admin (affiché dans les iframes) |
| app/admin/(espace)/articles/[id]/responsive | Page « Contrôle multi-écrans » |
| components/admin/responsive-guard/ | Page de contrôle (controle.tsx) et bilan du formulaire (bilan.tsx) |
| lib/responsive-guard/regles.ts | Écrans, 13 règles, seuils (SEUILS), bilan ; version VERSION_REGLES |
| lib/responsive-guard/audit.ts | Mesures dans le navigateur, sans jamais modifier le DOM |
| lib/actions/responsive.ts | Bilan (gravités imposées par les règles côté serveur) et exceptions (journalisées) |
| components/admin/editeur-riche.tsx | `?bloc=` sélectionne le bloc à l'ouverture |
| prisma/migrations/20261207120000_responsive_guard | Tables ExceptionResponsive et ControleResponsive (additive) |
| tests/responsive-guard/ | Règles, bilan, exceptions, dimensions (Vitest) |

### Premier défaut trouvé par le contrôle (corrigé le 7 décembre 2026)

Le défaut concernait l'en-tête du site (components/site/en-tete.tsx) :

- **Entre 1024 et environ 1100 px**, le menu principal débordait. Les dernières rubriques, « Plus » et les boutons thème et recherche sortaient de l'écran, et la page défilait sur le côté.
- **Jusqu'à 1280 px**, le sous-menu « Plus », caché tant qu'il n'est pas ouvert, dépassait de 3 px à droite.

La correction est la suivante :

- **Entre 1024 et 1279 px**, les liens du menu sont un peu plus serrés (13 px au lieu de 15 px, espacement réduit), et la 2e rubrique thématique passe dans « Plus ».
- **Le sous-menu « Plus »** s'ouvre vers la gauche.
- **À partir de 1280 px**, l'en-tête est inchangé (captures avant et après comparées à 1280 et 1440 px).

Résultat mesuré : la page ne déborde plus à 1024, 1100, 1180, 1279 et 1280 px, que le menu soit normal ou compact (après défilement).

### Retour arrière

- **Page et bilan.** Retirer le lien du bilan dans formulaire-article.tsx suffit à désactiver la page et le bilan.
- **Tables.** `DROP TABLE "ControleResponsive"; DROP TABLE "ExceptionResponsive";`. Aucune autre donnée n'en dépend.
- **Alignement sur téléphone.** Retirer la règle `--sg-p-align-telephone` dans globals.css et appareils.ts.

### Reste à faire

La phase 3 : tests Playwright sur les 8 largeurs et captures de référence, avec la même fonction d'audit.

## 7. Corrections proposées (8 décembre 2026)

Après chaque vérification, le panneau « Corrections proposées » de la page Contrôle multi-écrans liste, pour les alertes
dont la cause est un réglage de bloc, la correction correspondante. Le rédacteur coche ou décoche, modifie au besoin le
texte alternatif proposé, puis applique : l'article est enregistré (une version est créée, donc annulable depuis
l'historique), les aperçus se rechargent et le contrôle repart. Un bouton « Publier l'article » permet ensuite de publier
sans repasser par l'éditeur (mêmes conditions que la publication habituelle).

Corrections sûres, jamais de texte réécrit (`lib/responsive-guard/corrections.ts`) :

| Alerte | Correction |
|---|---|
| Texte trop petit (paragraphe ou intertitre réglé « Petite ») | taille « Normale » |
| Interligne trop serré (réglé « Serré ») | interligne « Normal » |
| Un mot ou un lien dépasse (césure désactivée) | césure automatique |
| Intertitre morcelé (taille « Grande » ou « Très grande ») | taille « Normale » |
| Titre de l'article morcelé | taille du titre d'un cran plus petite |
| Image déformée | proportions d'origine |
| Image rognée (un format paysage, carré… cache plus de 10 % de la photo sur un écran) | proportions d'origine |
| Image coupée par son cadre (masquée par un bloc parent) | pleine largeur, centrée, proportions d'origine |
| Image ou bloc image qui dépasse | pleine largeur, centrée |
| Colonne trop étroite | colonnes égales |
| Texte alternatif absent | légende de l'image (ou titre de l'article), modifiable avant validation |

Les autres alertes (texte coupé, lignes trop longues, éléments hors du texte) gardent leur conseil : elles demandent un
choix de la rédaction ou une correction du site. Côté serveur (`appliquerCorrections`, `lib/actions/responsive.ts`), seuls
ces attributs et ces valeurs sont acceptés ; les mêmes réglages de mise en page sont reportés dans la traduction quand sa
structure est identique.

Même jour : deux fausses alertes présentes sur tous les articles ont été supprimées. Le texte des encarts internes
(« Diwaa Mag sur WhatsApp », « Votre marque ici ») débordait sur téléphone, car `block` annulait la limite de lignes. Et les
images publicitaires placées dans le texte ne sont plus comptées dans « Texte alternatif absent ».

Règles version 3 (8 décembre 2026) : « Image rognée » et « Image coupée par son cadre » sont mesurées sur chaque écran
(téléphone, tablette, ordinateur). Consigne de la rédaction : les photos du corps ne sont jamais rognées ni déformées.
