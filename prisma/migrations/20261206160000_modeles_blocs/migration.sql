-- Bibliothèque partagée de l'éditeur (presets, sections, modèles d'article) et préférences par compte (favoris, récents). Ajouts seulement : aucune donnée existante ne change.

-- CreateEnum
CREATE TYPE "CategorieModele" AS ENUM ('PRESET', 'SECTION', 'ARTICLE');

-- AlterTable
ALTER TABLE "Admin" ADD COLUMN     "preferencesEditeur" JSONB;

-- CreateTable
CREATE TABLE "ModeleBloc" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "categorie" "CategorieModele" NOT NULL,
    "typeArticle" "TypeContenu",
    "contenu" JSONB NOT NULL,
    "archive" BOOLEAN NOT NULL DEFAULT false,
    "auteurId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModeleBloc_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ModeleBloc_categorie_archive_idx" ON "ModeleBloc"("categorie", "archive");

-- AddForeignKey
ALTER TABLE "ModeleBloc" ADD CONSTRAINT "ModeleBloc_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
