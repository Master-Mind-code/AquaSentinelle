/**
 * Clés de cache TanStack Query de toute la console, en un seul endroit.
 * Un écran qui invalide le cache d'un autre importe sa clé d'ici : plus de préfixes recopiés en dur.
 * Convention : `tout` est le préfixe d'un domaine (invalide toutes ses requêtes) ; les fonctions
 * construisent les clés précises.
 */
const ALERTES = ['alertes'] as const
const CARTOGRAPHIE = ['cartographie'] as const
const COMMANDEMENT = ['commandement'] as const
const VERIFICATION = ['verification'] as const

export const cles = {
  /** GET /session (porte aussi le jeton CSRF). */
  session: ['session'] as const,
  /** GET /tableau-de-bord : écran Commandement et coquille (bandeau, cloche, état des capteurs). */
  tableauDeBord: ['tableau-de-bord'] as const,
  /** Compteurs « à traiter » de la coquille. */
  compteurs: ['compteurs'] as const,
  /** GET /abonnes : effectifs d'abonnés actifs par zone et canal. */
  abonnes: ['abonnes'] as const,

  alertes: {
    tout: ALERTES,
    centre: () => [...ALERTES, 'centre'] as const,
    detail: (id: number) => [...ALERTES, 'detail', id] as const,
    decision: () => [...ALERTES, 'decision'] as const,
  },

  cartographie: {
    tout: CARTOGRAPHIE,
    carte: () => [...CARTOGRAPHIE, 'carte'] as const,
    zones: () => [...CARTOGRAPHIE, 'zones'] as const,
  },

  commandement: {
    tout: COMMANDEMENT,
    capteurs: () => [...COMMANDEMENT, 'capteurs'] as const,
    scoresZone: (zoneId: string) => [...COMMANDEMENT, 'zones', zoneId, 'scores'] as const,
  },

  verification: {
    tout: VERIFICATION,
    file: () => [...VERIFICATION, 'file'] as const,
    etatIA: () => [...VERIFICATION, 'etat-ia'] as const,
    decision: () => [...VERIFICATION, 'decision'] as const,
    annulation: () => [...VERIFICATION, 'annulation'] as const,
  },
}
