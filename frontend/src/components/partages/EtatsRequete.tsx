import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { EtatErreur } from './EtatErreur'

export interface EtatsRequeteProps<T> {
  requete: UseQueryResult<T>
  /** Rendu pendant le premier chargement (Skeleton à la forme du contenu final). */
  squelette: ReactNode
  /** Rendu quand la réponse est vide. */
  vide?: ReactNode
  estVide?: (donnees: T) => boolean
  titreErreur?: string
  children: (donnees: T) => ReactNode
}

/**
 * Aiguillage standard des quatre états d'un écran : chargement, erreur, vide, contenu.
 * Les données déjà affichées restent visibles pendant un rafraîchissement en arrière-plan.
 */
export function EtatsRequete<T>({ requete, squelette, vide, estVide, titreErreur, children }: EtatsRequeteProps<T>) {
  if (requete.isPending) {
    return (
      <div aria-busy="true">
        <span className="sr-only" role="status">
          Chargement en cours…
        </span>
        {squelette}
      </div>
    )
  }
  if (requete.isError) {
    return <EtatErreur erreur={requete.error} titre={titreErreur} onReessayer={() => void requete.refetch()} />
  }
  if (vide && estVide?.(requete.data)) return <>{vide}</>
  return <>{children(requete.data)}</>
}
