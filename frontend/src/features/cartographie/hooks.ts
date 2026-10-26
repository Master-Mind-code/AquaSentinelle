import { useQuery } from '@tanstack/react-query'
import { cles } from '@/lib/cles'
import { lireCarte, lireZones } from './api'


/**
 * Toutes les couches de la carte. Rafraîchie chaque minute (le cycle de calcul tourne toutes les
 * PLANIFICATEUR_MINUTES) et seulement quand l'onglet est visible (comportement par défaut de TanStack Query).
 * Le partage structurel garde la même référence pour chaque couche inchangée : les couches mémoïsées
 * ne se redessinent pas à chaque rafraîchissement.
 */
export function useCarte() {
  return useQuery({
    queryKey: cles.cartographie.carte(),
    queryFn: ({ signal }) => lireCarte(signal),
    refetchInterval: 60_000,
  })
}

export function useZonesRisque() {
  return useQuery({
    queryKey: cles.cartographie.zones(),
    queryFn: ({ signal }) => lireZones(signal),
    refetchInterval: 120_000,
  })
}
