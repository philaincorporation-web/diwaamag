-- Brouillons de travail enregistrés automatiquement pendant l'édition (un par article et par rédacteur). Nouvelle table : aucune donnée existante ne change.

-- CreateTable
CREATE TABLE "BrouillonArticle" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "chapeau" TEXT NOT NULL,
    "contenu" JSONB NOT NULL,
    "versionBase" TEXT,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrouillonArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BrouillonArticle_articleId_adminId_key" ON "BrouillonArticle"("articleId", "adminId");

-- AddForeignKey
ALTER TABLE "BrouillonArticle" ADD CONSTRAINT "BrouillonArticle_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrouillonArticle" ADD CONSTRAINT "BrouillonArticle_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
