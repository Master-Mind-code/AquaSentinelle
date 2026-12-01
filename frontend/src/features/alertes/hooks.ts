import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cles } from '@/lib/cles'
import { deciderAlerte, lireCentreAlertes, lireDetailAlerte, lireStatsAbonnes, type Decision } from './api'

/**
 * File en attente + historique ; rafraîchie toutes les 30 s : une rouge peut arriver à tout moment,
 * et une décision peut être prise par un autre opérateur.
 */
export function useCentreAlertes() {
  return useQuery({
    queryKey: cles.alertes.centre(),
    queryFn: ({ signal }) => lireCentreAlertes(signal),
    refetchInterval: 30_000,
  })
}

/**
 * Délai d'escalade (minutes) fourni par GET /alertes : même clé de cache que la page, aucune requête de plus.
 * undefined tant que le centre n'est pas chargé.
 */
export function useEscaladeMinutes(): number | undefined {
  const { data } = useQuery({
    queryKey: cles.alertes.centre(),
    queryFn: ({ signal }) => lireCentreAlertes(signal),
    refetchInterval: 30_000,
    select: (c) => c.escalade_minutes,
  })
  return data
}

/** Détail + journal des envois d'une alerte sélectionnée. */
export function useDetailAlerte(id: number | null) {
  return useQuery({
    queryKey: cles.alertes.detail(id ?? -1),
    queryFn: ({ signal }) => lireDetailAlerte(id as number, signal),
    enabled: id !== null,
  })
}

/** Abonnés actifs par zone et canal : estimation de l'audience avant validation. */
export function useStatsAbonnes(actif = true) {
  return useQuery({
    queryKey: cles.abonnes,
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
    mutationKey: cles.alertes.decision(),
    mutationFn: ({ id, decision }: { id: number; decision: Decision }) => deciderAlerte(id, decision),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: cles.alertes.tout }),
        client.invalidateQueries({ queryKey: cles.tableauDeBord }),
      ]),
  })
}
