import { Hourglass, Siren } from 'lucide-react'
import { useMaintenant } from '@/hooks/useMaintenant'
import { INSECABLE, formaterDepuis, formaterDuree } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { StatutAlerte } from '../api'
import { useEscaladeMinutes } from '../hooks'
import { etatEscalade } from '../modele'

interface Props {
  creeLe: string
  statut: StatutAlerte
  escaladeeLe: string | null
  /** Échéance fournie par l'API (cree_le + escalade_minutes) ; null : déjà escaladée. */
  escaladePrevueLe: string | null
  /** Variante courte pour les lignes de liste. */
  compact?: boolean
  className?: string
}

/**
 * Temps écoulé depuis la proposition d'une rouge et compte à rebours vers l'escalade (DEC-10), fondé sur
 * `escalade_prevue_le` et `escalade_minutes` de l'API. L'escalade effective a lieu au passage suivant du
 * planificateur une fois l'échéance passée : on ne l'annonce donc pas comme faite avant que l'API la confirme.
 * Seul ce composant se re-rend chaque seconde (horloge isolée) ; pas d'aria-live, lu à la demande.
 */
export function CompteAReboursEscalade({ creeLe, statut, escaladeeLe, escaladePrevueLe, compact = false, className }: Props) {
  const maintenant = useMaintenant(1000).getTime()
  const minutes = useEscaladeMinutes()
  const { ecoule, restant, part } = etatEscalade(creeLe, escaladePrevueLe, maintenant)
  const escaladee = statut === 'escaladee' || restant === null
  const echue = !escaladee && restant <= 0
  const delai = minutes !== undefined ? `${minutes}${INSECABLE}min` : 'le délai prévu'

  const principal = escaladee
    ? `Escaladée ${escaladeeLe ? formaterDepuis(escaladeeLe, new Date(maintenant)) : ''}`.trim()
    : echue
      ? 'Escalade au prochain cycle'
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
          className={cn('h-full rounded-full', escaladee || echue ? 'bg-niveau-rouge' : 'bg-niveau-orange')}
          style={{ width: `${Math.round(part * 100)}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {escaladee
          ? `Non validée après ${delai} : les administrateurs ont été relancés.`
          : echue
            ? `Délai de ${delai} écoulé : les administrateurs seront relancés au passage suivant du planificateur.`
            : `Sans décision après ${delai}, les administrateurs sont relancés (au passage suivant du planificateur).`}
      </p>
    </div>
  )
}
