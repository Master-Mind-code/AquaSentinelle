import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cles } from '@/lib/cles'
import { fermerSession, lireSession, ouvrirSession, type Identifiants } from './api'

/**
 * État de session (toujours lu au chargement : il apporte aussi le jeton CSRF).
 * `data.connecte` dit si un opérateur est connecté.
 */
export function useSession() {
  return useQuery({
    queryKey: cles.session,
    queryFn: ({ signal }) => lireSession(signal),
    staleTime: 5 * 60_000,
    retry: 1,
  })
}

export function useConnexion() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (identifiants: Identifiants) => ouvrirSession(identifiants),
    onSuccess: (session) => client.setQueryData(cles.session, session),
  })
}

export function useDeconnexion() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fermerSession,
    // Tout le cache appartient à l'opérateur sortant ; la session sera relue (nouveau jeton CSRF).
    onSettled: () => client.clear(),
  })
}
