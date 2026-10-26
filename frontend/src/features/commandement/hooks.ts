import { useQuery } from '@tanstack/react-query'
import { lireCapteurs, lireScoresZone, lireTableauDeBord, type TableauDeBord } from './api'

/** Cadence de rafraîchissement conseillée par le contrat (API_CONSOLE.md §4) pour le tableau de bord. */
export const RAFRAICHISSEMENT_MS = 60_000

export const cleTableauDeBord = ['tableau-de-bord'] as const

export const clesCommandement = {
  capteurs: ['commandement', 'capteurs'] as const,
  scoresZone: (zoneId: string) => ['commandement', 'zones', zoneId, 'scores'] as const,
}

/**
 * Tableau de bord, rafraîchi chaque minute. Partagé par l'écran et la coquille ;
 * `select` permet à chaque consommateur de n'extraire que ce qu'il affiche (pas de rendu inutile).
 */
export function useTableauDeBord<T = TableauDeBord>(select?: (donnees: TableauDeBord) => T) {
  return useQuery({
    queryKey: cleTableauDeBord,
    queryFn: ({ signal }) => lireTableauDeBord(signal),
    refetchInterval: RAFRAICHISSEMENT_MS,
    select,
  })
}

/** Liste détaillée des capteurs (dernière mesure, batterie, silence), au même rythme que le tableau de bord. */
export function useCapteurs() {
  return useQuery({
    queryKey: clesCommandement.capteurs,
    queryFn: ({ signal }) => lireCapteurs(signal),
    refetchInterval: RAFRAICHISSEMENT_MS,
  })
}

/**
 * Historique des scores d'une zone : chargé seulement quand le panneau de détail est ouvert,
 * rafraîchi au rythme du tableau de bord tant qu'il reste ouvert.
 */
export function useScoresZone(zoneId: string | null) {
  return useQuery({
    queryKey: clesCommandement.scoresZone(zoneId ?? ''),
    queryFn: ({ signal }) => lireScoresZone(zoneId as string, signal),
    enabled: zoneId !== null,
    refetchInterval: RAFRAICHISSEMENT_MS,
    // Pas de keepPreviousData : afficher l'historique d'une autre zone pendant le chargement serait trompeur.
  })
}
