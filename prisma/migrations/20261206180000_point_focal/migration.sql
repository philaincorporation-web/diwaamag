-- DIWAA IMAGE STUDIO, phase 2 : point focal (partie de l'image gardée visible lors des recadrages automatiques).
-- Migration additive : deux colonnes facultatives, aucune donnée existante modifiée.
ALTER TABLE "Media" ADD COLUMN "pointFocal" TEXT;
ALTER TABLE "Article" ADD COLUMN "imageUnePoint" TEXT;
