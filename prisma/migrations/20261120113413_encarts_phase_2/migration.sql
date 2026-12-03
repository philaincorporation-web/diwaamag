-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EmplacementPub" ADD VALUE 'PARRAINAGE';
ALTER TYPE "EmplacementPub" ADD VALUE 'DEMI_PAGE';
ALTER TYPE "EmplacementPub" ADD VALUE 'RUBRIQUE_LISTE';

-- AlterTable
ALTER TABLE "Publicite" ADD COLUMN     "cible" TEXT;
