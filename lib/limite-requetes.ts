import "server-only";
// Limite simple du nombre de requêtes par visiteur (adresse IP), en mémoire.
// Sur Vercel, chaque instance du serveur tient son propre compteur : c'est un frein contre l'aspiration
// en masse, pas une garantie stricte. Pour une limite globale, il faudrait un stockage partagé (Redis).

type Fenetre = { debut: number; nombre: number };
const compteurs = new Map<string, Fenetre>();

export function adresseClient(entetes: Headers) {
  return entetes.get("x-forwarded-for")?.split(",")[0]?.trim() || entetes.get("x-real-ip") || "inconnu";
}

/** Vrai si la requête est acceptée ; `max` requêtes par fenêtre de `dureeMs`. */
export function autoriser(cle: string, max: number, dureeMs: number): { ok: boolean; reessayerDans: number } {
  const maintenant = Date.now();
  // Ménage régulier pour que la table ne grossisse pas indéfiniment.
  if (compteurs.size > 5000) {
    for (const [c, f] of compteurs) if (maintenant - f.debut > dureeMs) compteurs.delete(c);
  }
  const f = compteurs.get(cle);
  if (!f || maintenant - f.debut > dureeMs) {
    compteurs.set(cle, { debut: maintenant, nombre: 1 });
    return { ok: true, reessayerDans: 0 };
  }
  f.nombre++;
  return f.nombre <= max ? { ok: true, reessayerDans: 0 } : { ok: false, reessayerDans: Math.ceil((f.debut + dureeMs - maintenant) / 1000) };
}
