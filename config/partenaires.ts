// « Ils soutiennent Diwaa Mag » : partenaires affichés en permanence au-dessus du pied de page (HP-10).
// Logos en couleurs d'origine, fond blanc retiré (public/partenaires). Pour en ajouter un : déposer le PNG
// puis compléter la liste (largeur et hauteur du fichier). Un partenaire qui a aussi une campagne SPONSORS
// active dans le back-office n'est affiché qu'une fois (la campagne).
export type PartenaireFixe = { nom: string; logo: string; largeur: number; hauteur: number; lien?: string };

export const partenairesFixes: PartenaireFixe[] = [
  { nom: "Mairie de Libreville", logo: "/partenaires/mairie-de-libreville.png", largeur: 164, hauteur: 118 },
  { nom: "ARCEP Gabon", logo: "/partenaires/arcep-gabon.png", largeur: 334, hauteur: 160 },
  { nom: "Turkish Airlines", logo: "/partenaires/turkish-airlines.png", largeur: 400, hauteur: 113 },
  { nom: "Moov Africa", logo: "/partenaires/moov-africa.png", largeur: 332, hauteur: 160 },
  { nom: "Radio Gabon", logo: "/partenaires/radio-gabon.png", largeur: 171, hauteur: 109 },
  { nom: "Omnium Gabon", logo: "/partenaires/omnium-gabon.png", largeur: 142, hauteur: 160 },
  { nom: "Façade Maritime du Champ Triomphal (FMCT)", logo: "/partenaires/fmct.png", largeur: 187, hauteur: 160 },
  { nom: "La Baie des Rois", logo: "/partenaires/la-baie-des-rois.png", largeur: 239, hauteur: 160 },
  { nom: "Nomad Suites Résidence", logo: "/partenaires/nomad-suites-residence.png", largeur: 218, hauteur: 160 },
  { nom: "D&C Virtuel Communication", logo: "/partenaires/dc-virtuel-communication.png", largeur: 247, hauteur: 160 },
  { nom: "Rengus Digital", logo: "/partenaires/rengus-digital.png", largeur: 194, hauteur: 138 },
  { nom: "DigiEWomen Awards Africa", logo: "/partenaires/digiewomen-awards-africa.png", largeur: 290, hauteur: 160 },
  { nom: "DigiEWomen School", logo: "/partenaires/digiewomen-school.png", largeur: 310, hauteur: 160 },
  { nom: "Intrav", logo: "/partenaires/intrav.png", largeur: 537, hauteur: 160 },
  { nom: "Partenaire de Diwaa Mag", logo: "/partenaires/partenaire-g.png", largeur: 190, hauteur: 160 },
];
