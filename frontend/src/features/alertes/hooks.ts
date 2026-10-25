import { useQuery } from '@tanstack/react-query'
import { lireCentreAlertes } from './api'

export const clesAlertes = {
  tout: ['alertes'] as const,
  centre: () => [...clesAlertes.tout, 'centre'] as const,
  detail: (id: number) => [...clesAlertes.tout, 'detail', id] as const,
}

/** File en attente + historique ; rafraîchie toutes les 30 s (décisions prises par d'autres opérateurs). */
export function useCentreAlertes() {
  return useQuery({
    queryKey: clesAlertes.centre(),
    queryFn: ({ signal }) => lireCentreAlertes(signal),
    refetchInterval: 30_000,
  })
}
