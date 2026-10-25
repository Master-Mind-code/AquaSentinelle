import { useQuery } from '@tanstack/react-query'
import { lireZones } from './api'

export const clesCartographie = {
  tout: ['cartographie'] as const,
  zones: () => [...clesCartographie.tout, 'zones'] as const,
}

export function useZonesRisque() {
  return useQuery({
    queryKey: clesCartographie.zones(),
    queryFn: ({ signal }) => lireZones(signal),
    refetchInterval: 120_000,
  })
}
