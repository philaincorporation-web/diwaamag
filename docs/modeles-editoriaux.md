# Modèles éditoriaux DIWA MAG — ressources étudiées, modèles livrés, licences

Rapport établi le 6 décembre 2026, à la suite du document « Ressources de modèles éditoriaux ».

## 1. Principe retenu

Les ressources ont été **étudiées pour leurs idées de composition**. Aucun code, texte, image, police ou icône n'en a été copié. Les modèles sont des compositions originales DIWA MAG, construites uniquement avec les blocs natifs du constructeur :

- sections ;
- intertitres ;
- accroches ;
- exergues avec signature ;
- questions d'interview ;
- encadrés (doré, doux, sombre, filet, chiffre clé, fiche bio) ;
- colonnes ;
- chronologies ;
- listes de sources ;
- « Lire aussi ».

Ils s'affichent avec le rendu public existant et ne changent ni l'import PDF, ni la médiathèque, ni le SEO, ni le circuit de publication.

Aucune dépendance n'a été ajoutée :

- **Tiptap/ProseMirror** reste le moteur. Lexical serait un doublon.
- **Le glisser-déposer actuel** couvre les besoins. dnd-kit n'est pas nécessaire.
- **Puck** n'est pas adopté. Le constructeur DIWA MAG couvre déjà les composants configurables, les zones imbriquées (sections, colonnes, encadrés), l'aperçu par appareil et le stockage des compositions (ModeleBloc). Le remplacer reviendrait à refaire l'éditeur, les rendus et l'import PDF.

## 2. Matrice des ressources

| Source | Type de mise en page | Idées retenues | Licence constatée | Adaptation |
|---|---|---|---|---|
| WordPress Pattern Directory (wordpress.org/patterns) | Patterns Gutenberg : couverture, média + texte, colonnes, galeries, en-têtes | Média + texte côte à côte, trois colonnes, galerie deux par deux, grand en-tête d'ouverture | Patterns utilisables « sans coût ni attribution » (page About). Les médias propres à chaque pattern ne sont pas couverts. | Idées seulement, recréées en colonnes et sections natives. Aucun média repris. |
| edgarlr/magazine (Magazine Starter, Next.js) | Starter de magazine : article, rubrique, recherche, PWA | Article lié en fin d'article, rubrique et temps de lecture en tête (déjà présents sur le site) | MIT, © 2020 Edgar López | Aucun code repris : aucune mention requise. |
| jonajinga/broadsheet | Plateforme de publication | Chronologies, galerie, outils de lecture (déjà couverts par les blocs chronologie et galerie) | Non vérifiable : le dépôt et son LICENSE répondent 404 au 6 décembre 2026 | Rien repris. |
| Freeframe — Ledger | Magazine long format : sommaire, progression de lecture, notes, exergues, graphiques | Encadré « Dans cet article » en ouverture, chapitres en sections, exergues entre les chapitres, notes de fin numérotées | HTML + Tailwind : MIT. Next.js, Astro, Nuxt et WordPress : licence commerciale payante. | Idées seulement (modèle « Grand récit »). Aucun fichier Ledger utilisé. |
| Puck (puckeditor.com) | Moteur de constructeur React | Comparaison seulement | MIT, © The Puck Contributors | Non intégré (voir § 1). |

Si un jour du code ou un fichier sous licence MIT est réellement repris (Ledger HTML, Magazine Starter, Puck), il faudra conserver sa notice de copyright et le texte de la licence à côté du fichier repris.

## 3. Modèles d'article livrés (17)

Les modèles sont définis dans `lib/modeles-article.ts`. Chacun a un nom, une description, une catégorie, un type d'article conseillé et une vignette générée à partir de son contenu.

| Catégorie | Modèle | Structure |
|---|---|---|
| Information | Actualité | Accroche, contexte, section « Les faits » avec exergue, « Et maintenant ? », Lire aussi |
| Information | Article classique | Chapô, 1er paragraphe, deux parties en sections, exergue, conclusion, Lire aussi |
| Information | Chiffres clés | Accroche, trois chiffres clés en colonnes, analyse, comparaison, sources |
| Information | Article économique | Trois chiffres, mécanisme et définition, acteurs et exergue, encadré « Ce que ça change pour vous », sources |
| Information | Analyse / décryptage | Question, contexte et « En bref » en colonnes, pourquoi maintenant, scénarios numérotés, « Notre lecture », sources |
| Information | Compte rendu d'événement | Fiche de l'événement, temps forts, exergue, trois chiffres, prochain rendez-vous |
| Entretien et portrait | Interview | Présentation, fiche bio et contexte en colonnes, questions-réponses (style « question »), exergue, « Propos recueillis par » |
| Entretien et portrait | Portrait | Scène, récit et fiche bio en colonnes, son combat et exergue, repères chronologiques, la suite |
| Long format | Reportage | Scène, sur place avec photo, témoignage en exergue, ce qu'il faut comprendre et repères, et demain |
| Long format | Enquête | Révélations, À retenir, faits, documents et extrait, chronologie, réponses des intéressés, méthode, sources |
| Long format | Dossier | À retenir, trois parties en sections, chiffre fort, sources, Lire aussi |
| Long format | Grand récit | Ouverture, « Dans cet article », trois chapitres, exergues, chiffre, épilogue, notes |
| Opinion | Tribune | Thèse, signature, arguments, exergue, conclusion, encadré « L'auteur » et avertissement |
| Opinion | Chronique | Attaque, développement, formule en exergue, chute, signature |
| Visuel | Galerie photo | Introduction, séries de photos deux par deux avec légendes, photo finale, exergue, crédits |
| Pratique et institutionnel | Article pédagogique | Question, définition, comprendre, étapes numérotées, « À retenir » sur fond doré, pour aller plus loin |
| Pratique et institutionnel | Article institutionnel | Annonce, contexte, déclaration en exergue, chiffres, modalités, « À propos de… » et contact |

Chaque texte à écrire est une consigne « [À compléter : …] ». La publication reste refusée tant qu'il en reste, comme pour les modèles existants. Les identifiants des anciens modèles (actualite, interview, portrait, dossier, chiffres) sont conservés.

Le constructeur fournit aussi sept **sections prédéfinies** (`components/admin/sections-predefinies.ts`) :

- ouverture de partie ;
- À retenir ;
- bloc interview ;
- trois chiffres clés ;
- portrait ;
- repères chronologiques ;
- pour aller plus loin.

Les rédacteurs peuvent enregistrer **leurs propres presets, sections et modèles d'article**. Ils sont partagés avec toute la rédaction (table `ModeleBloc`).

## 4. Appliquer un modèle

**Page « Nouvel article » :**

- Les modèles y sont regroupés par catégorie, avec une vignette, suivis des modèles enregistrés.
- Changer de modèle alors que du texte n'est pas enregistré demande une confirmation.

**Éditeur, bouton « Appliquer un modèle »** (barre d'aperçu, ou panneau Éléments en plein écran) :

- choix par catégorie ;
- vignettes ;
- aperçu à la largeur d'un ordinateur, d'une tablette ou d'un téléphone, avec le rendu du site ;
- trois façons d'appliquer :
  - **Ajouter après le texte actuel** (par défaut) : rien n'est retiré ;
  - **Ajouter avant le texte actuel** : rien n'est retiré ;
  - **Remplacer le contenu actuel** : il faut cocher une confirmation qui indique ce qui sera retiré (paragraphes, images, autres blocs). Ce mode est refusé si l'article contient des blocs verrouillés. Ctrl + Z annule le remplacement, et les images restent dans la médiathèque.
- Pour un article vide, le modèle prend directement sa place.

## 5. Tests réalisés

- **Schéma :** les 17 modèles et les 7 sections prédéfinies sont acceptés par le schéma de l'éditeur. Le rendu public de chaque modèle fonctionne (script tsx).
- **Navigateur (Edge, base locale) :**
  - filtre par catégorie et aperçu téléphone à 360 px, avec les colonnes empilées ;
  - « Ajouter après » conserve le texte d'origine en tête ;
  - « Remplacer » reste bloqué sans confirmation, puis Ctrl + Z restaure le texte ;
  - un bloc verrouillé bloque le remplacement ;
  - le document reste valide.
- **Lisibilité :** les vignettes ont été vérifiées en thème sombre.
- **Non testé :** la page « Nouvel article », qui demande une session admin, et le rendu publié réel d'un article créé à partir de chaque modèle.

## 6. Fichiers modifiés

- `lib/modeles-article.ts` : 17 modèles et leurs catégories.
- `components/admin/appliquer-modele.tsx` (nouveau) : fenêtre « Appliquer un modèle ».
- `components/admin/editeur-riche.tsx`, `components/admin/panneau-elements.tsx` : boutons d'accès.
- `app/admin/(espace)/articles/nouveau/page.tsx` : modèles par catégorie, section repliable.
- `components/admin/bibliotheque-modeles.tsx` : vignettes lisibles en thème sombre.
