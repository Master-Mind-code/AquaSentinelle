import { Hourglass, Siren } from 'lucide-react'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDepuis } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { StatutAlerte } from '../api'
import { ESCALADE_MINUTES, etatEscalade, formaterDuree } from '../modele'

interface Props {
  creeLe: string
  statut: StatutAlerte
  escaladeeLe: string | null
  /** Variante courte pour les lignes de liste. */
  compact?: boolean
  className?: string
}

/**
 * Temps écoulé depuis la proposition d'une rouge et compte à rebours vers l'escalade (DEC-10).
 * Seul ce composant se re-rend chaque seconde (horloge isolée) ; le texte n'est pas annoncé
 * en continu aux lecteurs d'écran (pas d'aria-live), il est lu à la demande.
 */
export function CompteAReboursEscalade({ creeLe, statut, escaladeeLe, compact = false, className }: Props) {
  const maintenant = useMaintenant(1000).getTime()
  const { ecoule, restant, part } = etatEscalade(creeLe, maintenant)
  const escaladee = statut === 'escaladee'
  const depassee = !escaladee && restant <= 0

  const principal = escaladee
    ? `Escaladée ${escaladeeLe ? formaterDepuis(escaladeeLe, new Date(maintenant)) : ''}`.trim()
    : depassee
      ? 'Escalade imminente'
      : `Escalade dans ${formaterDuree(restant)}`

  if (compact) {
    return (
      <span className={cn('chiffres inline-flex items-center gap-1 text-xs font-semibold text-niveau-rouge-texte', className)}>
        {escaladee ? <Siren aria-hidden className="size-3.5" /> : <Hourglass aria-hidden className="size-3.5" />}
        {principal}
      </span>
    )
  }

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span className="chiffres inline-flex items-center gap-1.5 font-semibold text-niveau-rouge-texte">
          {escaladee ? <Siren aria-hidden className="size-4" /> : <Hourglass aria-hidden className="size-4" />}
          {principal}
        </span>
        <span className="chiffres text-xs text-muted-foreground">En attente depuis {formaterDuree(ecoule)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div
          className={cn('h-full rounded-full', escaladee || depassee ? 'bg-niveau-rouge' : 'bg-niveau-orange')}
          style={{ width: `${Math.round(part * 100)}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {escaladee
          ? `Non validée après ${ESCALADE_MINUTES} min : les administrateurs ont été relancés.`
          : `Sans décision, les administrateurs sont relancés au bout de ${ESCALADE_MINUTES} min.`}
      </p>
    </div>
  )
}
