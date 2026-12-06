# DIWAA IMAGE STUDIO — audit et proposition d'intégration (phase 0)

Établi le 6 décembre 2026 d'après le code réel de DIWA MAG, avant tout changement de structure.

## 1. Audit de l'existant

| Sujet | Constat dans le code |
|---|---|
| Framework | Next.js 16.4 (App Router, Cache Components), React 19.3, TypeScript, Tailwind 4, Prisma 7 / PostgreSQL (Neon en production). |
| Authentification | NextAuth v5. Rôles `SUPER_ADMIN` et `ADMIN`. Contrôle à chaque action serveur : `exigerAdmin` et `exigerSuperAdmin` dans `lib/admin.ts`. |
| Médiathèque | Page `app/admin/(espace)/medias`, composants `components/admin/mediatheque.tsx` (téléversement, sélecteur) et `EditionMedia` (texte alternatif, légende). |
| Modèle `Media` | `url`, `publicId`, `type` (IMAGE, VIDEO, PDF), `legende`, `texteAlternatif`, `largeur`, `hauteur`, `ajoutePar`, `creeLe`. **Pas de crédit séparé, pas de versions, pas de parent.** |
| Stockage | **Cloudinary**, en envoi signé côté serveur (`lib/cloudinary.ts`), dossier `CLOUDINARY_FOLDER`. En développement sans Cloudinary : `public/uploads`. |
| Téléversement | `POST /api/admin/upload`, limité à 25 Mo. Le type est contrôlé d'après le type MIME **déclaré par le navigateur** : pas de vérification de la signature réelle ni des dimensions. |
| Traitement serveur | **sharp 0.35** est déjà une dépendance, utilisée par l'import PDF. Il est compatible avec Vercel, où il tourne déjà. |
| Optimisation à l'affichage | `next/image` sert les images locales et Cloudinary (`remotePatterns`), avec redimensionnement et conversion automatiques. Les autres adresses sont affichées sans optimisation (`lib/images.ts`). |
| Liens articles ↔ images | Les articles référencent une image **par son URL** : `src` d'un bloc image, `imageUneUrl` et `imageUneAlt` pour l'image de Une. Un bloc image porte aussi `title` (légende), `credit`, `taille`, `alignement`, `format` (original, paysage 3:2, large 16:9, carré, portrait 4:5) et `point` (point de cadrage). |
| Formats affichés sur le site | Une 16:9, cartes 4:3 et 16:10, portraits 3:4, plus les formats de bloc ci-dessus. |
| Import PDF | Extrait les images avec sharp, les envoie à Cloudinary puis crée des `Media`. **Le studio n'y touche pas.** |
| Tests | Pas de lanceur de tests automatisés (ni Vitest ni Playwright). Vérifications jusqu'ici : `tsc`, eslint, scripts tsx et Edge sans interface. |

**Conséquence clé :** comme les articles pointent vers une URL, créer une nouvelle version d'une image (nouvelle URL) **ne peut jamais modifier un article existant**. L'original reste intact et les articles publiés continuent de fonctionner. Seul le rédacteur décide d'insérer la nouvelle version.

## 2. Architecture proposée

```
Médiathèque ─┐                          ┌─> aperçu immédiat (navigateur, CSS + canvas)
Bloc image ──┼─> DIWAA IMAGE STUDIO ────┤
Image de Une ┘   (page plein écran)     └─> « Enregistrer comme nouvelle version »
                                              │  recette JSON (opérations, pas de fichier)
                                              ▼
                       Action serveur : droits (exigerAdmin), validation Zod stricte de la recette,
                       lecture de l'ORIGINAL (Cloudinary ou local), vérification du type réel (sharp),
                       limites (poids, 40 Mpx), traitement sharp, export WebP / JPEG / PNG
                                              │
                                              ▼
                       Cloudinary (nouveau fichier) + Media enfant (parentId → original, recette,
                       auteur, date) ; journal d'activité ; retour { id, url } → insertion proposée
```

- **Aperçu côté navigateur, rendu final côté serveur.** Le navigateur n'envoie que la *recette* : recadrage, rotation, retournements, réglages, format, qualité. Le serveur la refait sur l'original avec sharp. Il ne fait donc jamais confiance à un fichier venu du navigateur, les réglages sont réellement appliqués dans le fichier exporté, l'orientation EXIF est corrigée (`rotate()`) et les métadonnées EXIF (GPS, appareil) sont retirées de l'export public.
- **Un bouton « Aperçu exact »** renvoie le rendu sharp réel, avec son poids et ses dimensions avant et après. Il sert à contrôler l'export, puisque l'aperçu immédiat en CSS est une approximation.
- **Variantes responsive : rien à générer.** `next/image` produit déjà les tailles et les formats WebP ou AVIF à la volée. Les « variantes par emplacement » (Une 16:9, carte 4:3, portrait 4:5…) sont des versions recadrées au bon ratio. Le point focal réutilise l'attribut `point` déjà présent sur les blocs.

## 3. Comparaison des bibliothèques

| Bibliothèque | Rôle | Licence* | Poids (gzip, ordre de grandeur) | Mobile / tactile | Avis |
|---|---|---|---|---|---|
| react-easy-crop | Recadrage, zoom, rotation, ratios | MIT | ≈ 10 ko | Oui (pincer, glisser) | Proposé d'abord, **écarté à la réalisation** : son cadre a toujours un ratio fixe, il ne permet pas le **recadrage libre** demandé par le cahier des charges. |
| **Cropper.js v1** (1.7) | Recadrage libre ou à ratio, zoom, rotation, miroirs | MIT | ≈ 12 ko | Oui (pincer, glisser) | **Retenu** : recadrage libre et à ratio, poignées, rotation et miroirs. Utilisé seulement pour lire la géométrie, jamais pour produire le fichier. |
| **sharp** | Traitement serveur | Apache-2.0 (libvips : LGPL-3.0, binaires fournis) | Serveur seulement | — | **Retenu** : déjà installé, déjà en production. |
| Fabric.js | Calques, texte, formes | MIT | ≈ 90 ko et plus | Moyen | Inutile en phase 1. À comparer à Konva au moment des annotations (phase 3). |
| Konva / React Konva | Calques, annotations | MIT | ≈ 50 ko | Bon | Candidat pour la phase 3. On ne prendra pas Fabric et Konva ensemble. |
| Jodit | Éditeur WYSIWYG complet | MIT (modules Pro payants) | Lourd | — | Écarté : concurrent de Tiptap. |
| Editx | Éditeur d'images | Non vérifiée | — | — | Exploratoire. Écarté en production. |
| Pintura (ex-Doka) | Éditeur d'images commercial | Payante | — | Oui | **Non installé** : payant, nécessite votre validation explicite. Doka est remplacé par Pintura. |

\* Licences d'après les dépôts publics, à reconfirmer au moment de l'installation : `npm view <paquet> license`.

**Aucune API externe ni service payant** n'est nécessaire pour les phases 1 à 3. La suppression d'arrière-plan par IA (phase 4) fera l'objet d'une étude séparée.

## 4. Gestion des versions (migration minimale, rétrocompatible)

Uniquement des ajouts à `Media`, tous facultatifs. Les médias existants restent valables tels quels.

| Champ | Rôle |
|---|---|
| `parentId` (→ Media, `onDelete: SetNull`) | Lien vers l'original. Supprimer un dérivé ne touche pas l'original ; supprimer l'original détache ses dérivés sans les supprimer. |
| `recette` (JSON) | Opérations appliquées, validées strictement (versionnées : `v: 1`). Elle permet de comparer, de réutiliser et de repartir d'une version. |
| `credit`, `source`, `droits` | Métadonnées éditoriales (crédit photo, source, conditions d'utilisation). Elles restent distinctes de la légende propre à un bloc d'article. |
| `poids`, `format` | Affichage du poids et du format dans la médiathèque et le studio. |

**Retour arrière :** supprimer ces colonnes. Les dérivés restent des médias ordinaires, avec des URL valides.

## 5. Plan de réalisation proposé

1. **Phase 1 — Studio essentiel**, depuis la médiathèque :
   - recadrage libre et par ratio (16:9, 4:3, 3:2, 1:1, 4:5, 9:16), zoom et déplacement ;
   - rotation par quarts de tour et fine, retournements ;
   - luminosité, contraste, saturation, température, netteté ;
   - avant/après, annuler, rétablir, réinitialiser ;
   - choix du format (WebP, JPEG, PNG si transparence), qualité, largeur maximale, poids avant/après ;
   - enregistrement comme nouvelle version. La médiathèque affiche les versions liées à l'original.
   - Le téléversement vérifie désormais le type réel et les dimensions.
2. **Phase 2 — Intégration éditoriale** :
   - bouton « Retoucher » sur un bloc image et sur l'image de Une ;
   - remplacement proposé dans **ce bloc seulement**, avec confirmation ;
   - champs crédit, source et droits ;
   - aperçus aux formats réels du site : Une, carte, corps, miniature.
3. **Phase 3 — Outils avancés** :
   - préréglages photo sobres, appliqués seulement sur action explicite ;
   - floutage et pixellisation de zones, appliqués dans le fichier par sharp ;
   - filigrane DIWA MAG facultatif ;
   - annotations (Konva, après validation).
4. **Phase 4 — Optionnel** : arrière-plan IA, traitement par lots (étude préalable).

**Tests automatisés :** ajout de **Vitest 4** (la version 5 exige @types/node 22, le projet est en 20) (dépendance de développement seulement), pour la validation des recettes et le traitement sharp. Cas couverts : portrait, paysage, grande résolution, transparence, orientation EXIF, fichier invalide, image utilisée par plusieurs articles.

## 6. Phase 1 réalisée (6 décembre 2026)

| Élément | Fichier |
|---|---|
| Recette (format JSON v1, validation Zod stricte, matrice de couleurs partagée) | `lib/image-studio/recette.ts` |
| Rendu sharp sur l'original, vérification du type réel, limites (40 Mo, 50 Mpx, 60 s) | `lib/image-studio/traitement.ts` |
| Lecture de l'original : dossier public du site ou `res.cloudinary.com` en HTTPS seulement | `lib/image-studio/source.ts` |
| Stockage de la version (Cloudinary, ou `public/uploads` en développement) | `lib/image-studio/stockage.ts` |
| Actions serveur `apercuExact` et `enregistrerVersion` (2 rendus simultanés au plus) | `lib/actions/image-studio.ts` |
| Page plein écran `/admin/studio/[id]` | `app/admin/studio/[id]/page.tsx` |
| Interface (onglets Cadrage, Réglages, Export, Infos) et recadreur Cropper.js | `components/admin/image-studio/` |
| Migration additive `Media` (crédit, source, droits, poids, format, parentId, recette) | `prisma/migrations/20261206170000_versions_medias` |
| Tests (22) : `npm test` | `tests/image-studio/` |

**Fidélité de l'aperçu.** Les couleurs sont une seule transformation affine, calculée par `matriceCouleurs()` et appliquée telle quelle par le filtre SVG de l'aperçu et par sharp (matrice 4 × 4, écrêtage unique à la fin). Un test vérifie que le pixel exporté correspond au calcul de l'aperçu, à 1 niveau près. La netteté n'est visible que dans l'aperçu exact.

**Géométrie.** Le recadrage est exprimé en fractions du cadre de l'image tournée. Il ne dépend donc pas de la taille de l'image de travail : Cloudinary livre au navigateur une copie réduite à 2 000 px, et le serveur applique la même recette à l'original en pleine définition.

**Versions.** Une version d'une version reste rattachée à l'original d'origine (`parentId`), avec dans sa recette la version de départ (`depuis`). Supprimer l'original ne supprime pas ses versions (`ON DELETE SET NULL`). Aucune adresse d'article n'est modifiée.

## 7. Phase 2, premier volet : point focal et aperçus par écran (6 décembre 2026)

**Le problème.** Le site recadre automatiquement chaque image selon son cadre : Une (≈ 1,58:1 sur ordinateur,
≈ 1:1 sur téléphone), page article (16:9), cartes (16:10 et 4:3), partage sur les réseaux (1,91:1). Jusqu'ici il
gardait toujours le **haut** de l'image (`object-top`) : un sujet placé sur le côté pouvait être coupé sur certains écrans.

**La solution.** Un **point focal** (« x,y » en pourcentages) indique la partie à garder visible. Le site l'applique
avec `object-fit: cover` + `object-position` : le point reste toujours dans le cadre, et il est centré dès que le
recadrage le permet. Sans point focal, le comportement historique (haut de l'image) est conservé.

| Élément | Où |
|---|---|
| Format, lecture stricte, position CSS, cadres du site | `lib/point-focal.ts` (+ tests) |
| Migration additive : `Media.pointFocal`, `Article.imageUnePoint` | `prisma/migrations/20261206180000_point_focal` |
| Choix du point (clic, glisser, flèches) et aperçus des 6 cadres | `components/admin/point-focal.tsx` |
| Studio : onglet **Écrans** (sur le résultat du cadrage, couleurs comprises) ; enregistré avec la nouvelle version, ou seul sur l'image si elle n'est pas retouchée | `components/admin/image-studio/studio.tsx`, action `enregistrerPointFocal` |
| Article : point de la Une copié du média choisi, réglable sur place, aperçu sur les écrans, lien « Retoucher » (nouvel onglet) | `components/admin/formulaire-article.tsx` |
| Site : cartes, carrousel de Une, page article | `components/site/cartes.tsx`, `components/site/animations.tsx`, `app/[lang]/article/[slug]/page.tsx` |

Le point focal d'un article est une **copie** : changer celui d'un média ne modifie pas les articles déjà publiés.
Les blocs image du corps de l'article gardent leurs réglages actuels (centre, haut, bas, gauche, droite).

## 8. Phase 2, second volet : retoucher depuis l'article (6 décembre 2026)

- **Bloc image** (bandeau de réglages et panneau Propriétés) et **image de Une** : bouton « Retoucher ». Le studio
  s'ouvre par-dessus l'article (`components/admin/image-studio/modale.tsx`), qui n'est donc pas quitté.
- Après « Enregistrer comme nouvelle version », le studio propose **« Utiliser dans ce bloc »** (ou « Utiliser comme
  image de Une ») ou **« Garder l'image actuelle »** : c'est la confirmation. Seul ce bloc change
  (`remplacer-bloc.ts`) : adresse, texte alternatif, légende, crédit et partie gardée (déduite du point focal).
  Le remplacement s'annule par Ctrl+Z ; l'article n'est enregistré qu'au bouton habituel.
- **Images hors médiathèque** (images importées du DIWA MAG, `/images/mag/…`) : elles peuvent être retouchées ; leur
  original est enregistré dans la médiathèque au premier enregistrement (fichier inchangé).
- **Production** : les fichiers du dossier `public` ne sont pas sur le disque des fonctions Vercel ; l'original est alors
  lu par HTTP sur le site lui-même (`NEXT_PUBLIC_SITE_URL`, redirections refusées).

## 9. Phase 3 : préréglages, zones masquées, filigrane (6 décembre 2026)

| Outil | Fonctionnement |
|---|---|
| **Préréglages** (Naturel, Lumineux, Contrasté, Chaleureux, Froid, Portrait doux, Noir et blanc) | Ne font que positionner les curseurs, sur clic explicite ; ajustables et annulables (Ctrl+Z). |
| **Zones masquées** (onglet Protéger) | Rectangles tracés sur le résultat du cadrage (20 au plus), en **flou** (gaussien fort, σ = 12 % du petit côté, deux passes) ou **pixellisation** (10 blocs au plus sur le petit côté). Appliquées par le serveur, en pleine définition, **dans le fichier** : irréversible, rien ne subsiste sous la zone. |
| **Filigrane DIWA MAG** | Logo blanc ou couleur, 4 coins, 3 tailles (14, 20 ou 28 % de la largeur), opacité 20 à 100 %, marge de 3 %. Posé en dernier, sur l'image finale ; même calcul de position pour l'aperçu et le serveur (`cadreFiligrane`). |

La recette reste en version 1 : `zones` et `filigrane` sont facultatifs, les recettes déjà enregistrées restent valides.
Les zones sont recopiées et le logo fondu directement dans les pixels bruts (la composition sharp sur pixels bruts ignore
la position demandée). Tests : `tests/image-studio/proteger.test.ts` (détail détruit dans la zone, reste intact, zones
liées au cadrage, logo au bon endroit).

**Non réalisé :** les annotations (flèches, textes, formes avec Konva), que le cahier des charges soumet à validation
préalable.
