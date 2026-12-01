import { RefreshCw, TriangleAlert, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError, messageErreur } from '@/lib/api'
import { cn } from '@/lib/utils'

export interface EtatErreurProps {
  erreur?: unknown
  titre?: string
  onReessayer?: () => void
  className?: string
}

/** Échec de chargement : message compréhensible, action de reprise, annoncé aux lecteurs d'écran. */
export function EtatErreur({ erreur, titre = 'Chargement impossible', onReessayer, className }: EtatErreurProps) {
  const horsLigne = erreur instanceof ApiError && erreur.estHorsLigne
  const Icone = horsLigne ? WifiOff : TriangleAlert
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-card px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-niveau-rouge-fond text-niveau-rouge-encre">
        <Icone aria-hidden className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-semibold text-foreground">{titre}</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {erreur ? messageErreur(erreur) : "Les données n'ont pas pu être récupérées."}
        </p>
      </div>
      {onReessayer && (
        <Button variant="outline" onClick={onReessayer}>
          <RefreshCw aria-hidden />
          Réessayer
        </Button>
      )}
    </div>
  )
}
