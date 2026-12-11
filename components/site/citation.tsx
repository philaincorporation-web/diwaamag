"use client";
// Piste 4 : le lecteur surligne une phrase du texte, une petite barre propose de l'envoyer
// (WhatsApp, LinkedIn) ou de la copier, avec le titre et le lien de l'article.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Copy, Quote } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";
import { IconeMarque } from "@/components/site/reseaux";

const MIN = 12;
const MAX = 280;

type Barre = { texte: string; x: number; y: number; dessous: boolean };

export function ZoneCitation({ titre, url, children }: { titre: string; url: string; children: React.ReactNode }) {
  const { t } = useLangue();
  const reduit = useReducedMotion();
  const zone = useRef<HTMLDivElement>(null);
  const [barre, setBarre] = useState<Barre | null>(null);
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    // Sur écran tactile, le menu natif de sélection s'affiche au-dessus : la barre se place dessous.
    const tactile = window.matchMedia("(pointer: coarse)").matches;
    const mesurer = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !zone.current) return setBarre(null);
      const plage = sel.getRangeAt(0);
      if (!zone.current.contains(plage.commonAncestorContainer)) return setBarre(null);
      const texte = sel.toString().replace(/\s+/g, " ").trim();
      if (texte.length < MIN) return setBarre(null);
      const r = plage.getBoundingClientRect();
      const dessous = tactile || r.top < 72;
      const x = Math.min(Math.max(r.left + r.width / 2, 110), window.innerWidth - 110);
      setBarre({ texte, x, y: dessous ? r.bottom + 10 : r.top - 10, dessous });
      setCopie(false);
    };
    const surSelection = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(mesurer, 160);
    };
    const masquer = () => setBarre(null);
    const echap = (e: KeyboardEvent) => e.key === "Escape" && masquer();
    document.addEventListener("selectionchange", surSelection);
    window.addEventListener("scroll", masquer, { passive: true });
    window.addEventListener("resize", masquer);
    document.addEventListener("keydown", echap);
    return () => {
      clearTimeout(minuteur);
      document.removeEventListener("selectionchange", surSelection);
      window.removeEventListener("scroll", masquer);
      window.removeEventListener("resize", masquer);
      document.removeEventListener("keydown", echap);
    };
  }, []);

  const extrait = barre ? (barre.texte.length > MAX ? `${barre.texte.slice(0, MAX - 1).trimEnd()}…` : barre.texte) : "";
  const message = `« ${extrait} »\n— ${titre}\n${url}`;
  const m = encodeURIComponent(message);
  const liens = [
    { nom: "whatsapp" as const, libelle: "WhatsApp", href: `https://wa.me/?text=${m}`, couleur: "hover:bg-[#25D366]" },
    // LinkedIn n'accepte pas de texte avec share-offsite : le fil s'ouvre avec la citation déjà rédigée.
    { nom: "linkedin" as const, libelle: "LinkedIn", href: `https://www.linkedin.com/feed/?shareActive=true&text=${m}`, couleur: "hover:bg-[#0A66C2]" },
  ];
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopie(true);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  return (
    <div ref={zone}>
      {children}
      <AnimatePresence>
        {barre && (
          <motion.div
            role="toolbar"
            aria-label={t.partagerCitation}
            // Un clic dans la barre ne doit pas effacer la sélection.
            onMouseDown={(e) => e.preventDefault()}
            initial={reduit ? { opacity: 0 } : { opacity: 0, y: barre.dessous ? -6 : 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{ left: barre.x, top: barre.y }}
            className={`fixed z-50 flex -translate-x-1/2 items-center gap-1 bg-noir p-1.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.35)] ${barre.dessous ? "" : "-translate-y-full"}`}
          >
            <span className="flex items-center gap-1.5 px-2 font-titre text-[11px] font-semibold uppercase tracking-[0.14em] text-or">
              <Quote className="size-3.5" aria-hidden /> {t.partager}
            </span>
            {liens.map((l) => (
              <a
                key={l.nom}
                href={l.href}
                target="_blank"
                rel="noopener"
                aria-label={`${t.partagerCitation} : ${l.libelle}`}
                title={l.libelle}
                className={`grid size-9 place-items-center bg-white/10 transition-colors duration-200 ${l.couleur}`}
              >
                <IconeMarque nom={l.nom} />
              </a>
            ))}
            <button
              type="button"
              onClick={copier}
              aria-label={t.copierCitation}
              title={t.copierCitation}
              className="grid size-9 place-items-center bg-white/10 transition-colors duration-200 hover:bg-or hover:text-noir"
            >
              {copie ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            </button>
            <span role="status" className="sr-only">{copie ? t.citationCopiee : ""}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
