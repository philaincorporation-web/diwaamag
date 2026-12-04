// Colonne publicitaire (accueil, rubriques, articles ; ordinateur uniquement) : bande latérale réservée
// aux annonceurs. Les pavés 300 × 250 (BARRE_LATERALE) sont empilés par ordre de priorité, puis le
// half-page 300 × 600 (DEMI_PAGE) reste collé en haut de l'écran jusqu'à la fin du contenu.
// Sur téléphone et tablette, la colonne est masquée : les mêmes pavés sont répartis dans le contenu (COL-01),
// dans le même ordre, grâce au tirage commun de la page.
import { colonnePub } from "@/config/ads.config";
import { getPublicites, type PubliciteAffichee } from "@/lib/data";
import { dico, type Langue } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { AdBanner } from "@/components/ads/ad-banner";
import { HouseAd } from "@/components/ads/house-ads";

const pourLangue = (pubs: PubliciteAffichee[], lang: Langue) => pubs.filter((p) => p.langue === "TOUTES" || p.langue === (lang === "fr" ? "FR" : "EN"));

export async function ColonnePub({ lang, className }: { lang: Langue; className?: string }) {
  const toutes = await getPublicites();
  const paves = pourLangue(toutes.BARRE_LATERALE, lang);
  const demiPage = pourLangue(toutes.DEMI_PAGE, lang);
  const nombre = Math.min(paves.length, colonnePub.pavesMax);

  return (
    <aside aria-label={dico(lang).publicites} className={cn("hidden lg:flex lg:flex-col lg:gap-8", className)}>
      {nombre === 0 ? (
        <HouseAd maison="devenir-partenaire" forme="rectangle" lang={lang} />
      ) : (
        Array.from({ length: nombre }, (_, i) => <AdBanner key={i} pubs={paves} forme="rectangle" decalage={i} />)
      )}
      {demiPage.length > 0 && (
        <div className="flex-1">
          <AdBanner pubs={demiPage} forme="halfpage" className="sticky top-24" />
        </div>
      )}
    </aside>
  );
}
