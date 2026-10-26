import { useSyncExternalStore } from 'react'

/** Seuil `lg` de Tailwind (64rem = 1024 px), le même que la barre latérale de la coquille. */
export const REQUETE_ECRAN_LARGE = '(min-width: 64rem)'
const REQUETE_MOUVEMENT_REDUIT = '(prefers-reduced-motion: reduce)'

const abonnements = new Map<string, (rappel: () => void) => () => void>()

/** Fonction d'abonnement stable par requête : useSyncExternalStore ne se réabonne pas à chaque rendu. */
function abonnement(requete: string) {
  let abonner = abonnements.get(requete)
  if (!abonner) {
    abonner = (rappel) => {
      const liste = window.matchMedia(requete)
      liste.addEventListener('change', rappel)
      return () => liste.removeEventListener('change', rappel)
    }
    abonnements.set(requete, abonner)
  }
  return abonner
}

/**
 * Requête média lue sans effet (pas de rendu en double au montage).
 * `valeurServeur` : valeur hors navigateur (rendu serveur, tests).
 */
export function useMediaQuery(requete: string, valeurServeur = false): boolean {
  return useSyncExternalStore(
    abonnement(requete),
    () => window.matchMedia(requete).matches,
    () => valeurServeur,
  )
}

/** Vrai à partir de 1024 px : liste et détail côte à côte (sinon détail en feuille). */
export const useEcranLarge = () => useMediaQuery(REQUETE_ECRAN_LARGE, true)

/** Préférence système « réduire les animations ». */
export const useMouvementReduit = () => useMediaQuery(REQUETE_MOUVEMENT_REDUIT, false)
