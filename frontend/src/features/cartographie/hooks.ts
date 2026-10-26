import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { lireCarte, lireZones } from './api'

export const clesCartographie = {
  tout: ['cartographie'] as const,
  carte: () => [...clesCartographie.tout, 'carte'] as const,
  zones: () => [...clesCartographie.tout, 'zones'] as const,
}

/**
 * Toutes les couches de la carte. Rafraîchie chaque minute (le cycle de calcul tourne toutes les
 * PLANIFICATEUR_MINUTES) et seulement quand l'onglet est visible (comportement par défaut de TanStack Query).
 * Le partage structurel garde la même référence pour chaque couche inchangée : les couches mémoïsées
 * ne se redessinent pas à chaque rafraîchissement.
 */
export function useCarte() {
  return useQuery({
    queryKey: clesCartographie.carte(),
    queryFn: ({ signal }) => lireCarte(signal),
    refetchInterval: 60_000,
  })
}

export function useZonesRisque() {
  return useQuery({
    queryKey: clesCartographie.zones(),
    queryFn: ({ signal }) => lireZones(signal),
    refetchInterval: 120_000,
  })
}

/* Requêtes média lues sans effet (pas de rendu en double au montage). */
function abonnerMedia(requete: string) {
  return (rappel: () => void) => {
    const liste = window.matchMedia(requete)
    liste.addEventListener('change', rappel)
    return () => liste.removeEventListener('change', rappel)
  }
}

const REQUETE_LARGE = '(min-width: 1024px)'
const REQUETE_MOUVEMENT_REDUIT = '(prefers-reduced-motion: reduce)'
const abonnerLarge = abonnerMedia(REQUETE_LARGE)
const abonnerMouvement = abonnerMedia(REQUETE_MOUVEMENT_REDUIT)

/** Vrai à partir de 1024 px (même seuil que la barre latérale de la coquille). */
export function useEcranLarge() {
  return useSyncExternalStore(abonnerLarge, () => window.matchMedia(REQUETE_LARGE).matches, () => true)
}

export function useMouvementReduit() {
  return useSyncExternalStore(
    abonnerMouvement,
    () => window.matchMedia(REQUETE_MOUVEMENT_REDUIT).matches,
    () => false,
  )
}
