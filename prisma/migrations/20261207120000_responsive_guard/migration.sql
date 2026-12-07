-- DIWAA RESPONSIVE GUARD : exceptions partagées du contrôle multi-écrans et bilan du dernier contrôle.
-- Migration additive : deux nouvelles tables, aucune donnée existante modifiée.
-- Retour arrière : DROP TABLE "ControleResponsive"; DROP TABLE "ExceptionResponsive";
CREATE TABLE "ExceptionResponsive" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "bloc" TEXT NOT NULL DEFAULT '',
    "raison" TEXT,
    "auteurId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExceptionResponsive_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ControleResponsive" (
    "articleId" TEXT NOT NULL,
    "bilan" JSONB NOT NULL,
    "versionDu" TIMESTAMP(3) NOT NULL,
    "auteurId" TEXT NOT NULL,
    "verifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControleResponsive_pkey" PRIMARY KEY ("articleId")
);

CREATE UNIQUE INDEX "ExceptionResponsive_articleId_code_bloc_key" ON "ExceptionResponsive"("articleId", "code", "bloc");

ALTER TABLE "ExceptionResponsive" ADD CONSTRAINT "ExceptionResponsive_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExceptionResponsive" ADD CONSTRAINT "ExceptionResponsive_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ControleResponsive" ADD CONSTRAINT "ControleResponsive_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ControleResponsive" ADD CONSTRAINT "ControleResponsive_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
