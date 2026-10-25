import { useQuery } from '@tanstack/react-query'
import { lireFileVerification } from './api'

export const clesVerification = {
  tout: ['verification'] as const,
  file: () => [...clesVerification.tout, 'file'] as const,
}

export function useFileVerification() {
  return useQuery({
    queryKey: clesVerification.file(),
    queryFn: ({ signal }) => lireFileVerification(signal),
    refetchInterval: 60_000,
  })
}
