import { useQuery } from '@tanstack/react-query'
import { lireTableauDeBord, type TableauDeBord } from './api'

export const cleTableauDeBord = ['tableau-de-bord'] as const

/**
 * Tableau de bord, rafraîchi chaque minute. Partagé par l'écran et la coquille ;
 * `select` permet à chaque consommateur de n'extraire que ce qu'il affiche (pas de rendu inutile).
 */
export function useTableauDeBord<T = TableauDeBord>(select?: (donnees: TableauDeBord) => T) {
  return useQuery({
    queryKey: cleTableauDeBord,
    queryFn: ({ signal }) => lireTableauDeBord(signal),
    refetchInterval: 60_000,
    select,
  })
}
