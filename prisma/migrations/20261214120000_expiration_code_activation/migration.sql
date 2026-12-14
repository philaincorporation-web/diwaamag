-- Code d'activation des comptes du back-office : date de fin de validité du mot de passe provisoire.
-- Les comptes existants n'ont pas de date : leur mot de passe provisoire éventuel reste valable.
ALTER TABLE "Admin" ADD COLUMN IF NOT EXISTS "motDePasseExpireLe" TIMESTAMP(3);
