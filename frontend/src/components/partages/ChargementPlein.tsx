import { Loader2 } from 'lucide-react'

/** Chargement plein écran (vérification de session, chargement différé d'un écran). */
export function ChargementPlein({ libelle = 'Chargement…' }: { libelle?: string }) {
  return (
    <div role="status" aria-live="polite" className="grid min-h-[50dvh] place-items-center">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Loader2 aria-hidden className="size-5 animate-spin text-primary" />
        <span>{libelle}</span>
      </div>
    </div>
  )
}
