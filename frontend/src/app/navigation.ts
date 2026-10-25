import {
  BellRing,
  CloudRain,
  FileText,
  LayoutDashboard,
  Map,
  ScanSearch,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'

/** Entrées de navigation de la console : une seule source pour la barre latérale et le titre d'onglet. */
export interface EntreeNavigation {
  chemin: string
  libelle: string
  icone: LucideIcon
  /** Phrase courte affichée en infobulle et lue par les lecteurs d'écran. */
  description: string
}

export const NAVIGATION_PRINCIPALE: EntreeNavigation[] = [
  {
    chemin: '/commandement',
    libelle: 'Centre de commandement',
    icone: LayoutDashboard,
    description: 'Situation consolidée, indicateurs et alertes prioritaires',
  },
  {
    chemin: '/cartographie',
    libelle: 'Cartographie du risque',
    icone: Map,
    description: 'Zones à risque, capteurs et signalements sur la carte',
  },
  {
    chemin: '/alertes',
    libelle: "Centre d'alertes",
    icone: BellRing,
    description: 'Alertes en cours, validation et diffusion',
  },
  {
    chemin: '/verification',
    libelle: 'Vérification photos & IA',
    icone: ScanSearch,
    description: 'Photos citoyennes à confirmer, avis du modèle',
  },
]

export const NAVIGATION_SECONDAIRE: EntreeNavigation[] = [
  {
    chemin: '/pluviometrie',
    libelle: 'Surveillance pluviométrique',
    icone: CloudRain,
    description: 'Relevés des pluviomètres et cumuls',
  },
  {
    chemin: '/rapports',
    libelle: 'Rapports & terrain',
    icone: FileText,
    description: 'Comptes rendus, SitRep et retours des équipes',
  },
  {
    chemin: '/parametres',
    libelle: 'Paramètres & seuils',
    icone: SlidersHorizontal,
    description: 'Seuils de déclenchement, comptes et réglages',
  },
]

export const TOUTE_LA_NAVIGATION = [...NAVIGATION_PRINCIPALE, ...NAVIGATION_SECONDAIRE]
