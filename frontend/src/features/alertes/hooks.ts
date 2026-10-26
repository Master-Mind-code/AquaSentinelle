import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cleTableauDeBord } from '@/features/commandement/hooks'
import { deciderAlerte, lireCentreAlertes, lireDetailAlerte, lireStatsAbonnes, type Decision } from './api'

export const clesAlertes = {
  tout: ['alertes'] as const,
  centre: () => [...clesAlertes.tout, 'centre'] as const,
  detail: (id: number) => [...clesAlertes.tout, 'detail', id] as const,
  /** Effectifs d'abonnés (GET /abonnes) : rangés ici faute de clé partagée. */
  abonnes: () => [...clesAlertes.tout, 'abonnes'] as const,
}

/**
 * File en attente + historique ; rafraîchie toutes les 30 s : une rouge peut arriver à tout moment,
 * et une décision peut être prise par un autre opérateur.
 */
export function useCentreAlertes() {
  return useQuery({
    queryKey: clesAlertes.centre(),
    queryFn: ({ signal }) => lireCentreAlertes(signal),
    refetchInterval: 30_000,
  })
}

/** Détail + journal des envois d'une alerte sélectionnée. */
export function useDetailAlerte(id: number | null) {
  return useQuery({
    queryKey: clesAlertes.detail(id ?? -1),
    queryFn: ({ signal }) => lireDetailAlerte(id as number, signal),
    enabled: id !== null,
  })
}

/** Abonnés actifs par zone et canal : estimation de l'audience avant validation. */
export function useStatsAbonnes(actif = true) {
  return useQuery({
    queryKey: clesAlertes.abonnes(),
    queryFn: ({ signal }) => lireStatsAbonnes(signal),
    staleTime: 5 * 60_000,
    enabled: actif,
  })
}

/**
 * Valider (diffusion immédiate, synchrone côté serveur) ou rejeter une alerte.
 * Quel que soit le résultat (succès, 409 « déjà traitée », 404, délai dépassé), l'état serveur a pu changer :
 * on invalide toujours le centre d'alertes, le détail et le tableau de bord (bandeau, cloche, commandement).
 */
export function useDecisionAlerte() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: [...clesAlertes.tout, 'decision'],
    mutationFn: ({ id, decision }: { id: number; decision: Decision }) => deciderAlerte(id, decision),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: clesAlertes.tout }),
        client.invalidateQueries({ queryKey: cleTableauDeBord }),
      ]),
  })
}
