import { Navigate, Outlet, useLocation } from 'react-router'
import { EtatErreur } from '@/components/partages/EtatErreur'
import { ChargementPlein } from '@/components/partages/ChargementPlein'
import { useSession } from './hooks'

/** Garde des routes de la console : redirige vers /connexion en conservant la page demandée. */
export function RouteProtegee() {
  const { data: session, isPending, isError, error, refetch } = useSession()
  const location = useLocation()

  if (isPending) return <ChargementPlein libelle="Vérification de la session…" />
  if (isError) {
    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <EtatErreur erreur={error} titre="Impossible de vérifier la session" onReessayer={() => void refetch()} />
      </main>
    )
  }
  if (!session.connecte) {
    const suivant = location.pathname + location.search
    return <Navigate to={`/connexion?suivant=${encodeURIComponent(suivant)}`} replace />
  }
  return <Outlet />
}
