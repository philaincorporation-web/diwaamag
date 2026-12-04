-- Priorité de diffusion (3 niveaux) et diffusion obligatoire dans les articles, à la place du poids de rotation.

-- CreateEnum
CREATE TYPE "PrioritePub" AS ENUM ('PREMIUM', 'STANDARD', 'REMPLISSAGE');

-- AlterTable
ALTER TABLE "Publicite"
ADD COLUMN     "obligatoire" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priorite" "PrioritePub" NOT NULL DEFAULT 'STANDARD';

-- Reprise : une campagne de poids 2 ou plus était mise en avant, elle devient PREMIUM.
UPDATE "Publicite" SET "priorite" = 'PREMIUM' WHERE "poids" >= 2;

-- ART-02 devient une bannière horizontale de transition : les pavés 300 × 250 qui l'occupaient
-- rejoignent la colonne publicitaire (même format), au lieu de s'afficher réduits dans une bannière.
UPDATE "Publicite" SET "emplacement" = 'BARRE_LATERALE' WHERE "emplacement" = 'ARTICLE_MILIEU';

ALTER TABLE "Publicite" DROP COLUMN "poids";
