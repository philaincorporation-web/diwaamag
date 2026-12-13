"use client";
// Page « Flux RSS » : copie de l'adresse du flux dans le presse-papiers.
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useLangue } from "@/components/i18n/contexte";

export function AdresseFlux({ url }: { url: string }) {
  const { t } = useLangue();
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      /* presse-papiers indisponible : l'adresse reste sélectionnable */
    }
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input
        readOnly
        value={url}
        aria-label={t.fluxRssAdresse}
        onFocus={(e) => e.currentTarget.select()}
        className="h-12 min-w-0 flex-1 border border-ligne bg-fond px-4 font-mono text-sm text-encre outline-none focus:border-or"
      />
      <button
        type="button"
        onClick={copier}
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-noir px-5 font-titre text-sm font-semibold uppercase tracking-[0.1em] text-white transition-colors duration-200 hover:bg-or hover:text-noir"
      >
        {copie ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copie ? t.fluxRssCopie : t.fluxRssCopier}
      </button>
      <span role="status" className="sr-only">{copie ? t.fluxRssCopie : ""}</span>
    </div>
  );
}
