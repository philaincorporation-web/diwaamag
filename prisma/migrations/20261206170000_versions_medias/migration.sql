-- DIWAA IMAGE STUDIO : versions retouchées liées à leur original, métadonnées éditoriales, poids et format. Colonnes facultatives seulement : les médias existants ne changent pas. Retour arrière : supprimer ces colonnes et l'index.

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "credit" TEXT,
ADD COLUMN     "droits" TEXT,
ADD COLUMN     "format" TEXT,
ADD COLUMN     "parentId" TEXT,
ADD COLUMN     "poids" INTEGER,
ADD COLUMN     "recette" JSONB,
ADD COLUMN     "source" TEXT;

-- CreateIndex
CREATE INDEX "Media_parentId_idx" ON "Media"("parentId");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
