import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { NiveauOuInconnu } from '@/lib/niveaux'

/**
 * Indicateur clé. Liseré supérieur de 2 px teinté selon le niveau ou la catégorie (Stitch),
 * chiffres tabulaires, unité, détail et pied optionnels.
 */
export type AccentKpi = NiveauOuInconnu | 'hydro' | 'neutre'

const LISERE: Record<AccentKpi, string> = {
  vert: 'before:bg-niveau-vert',
  orange: 'before:bg-niveau-orange',
  rouge: 'before:bg-niveau-rouge',
  inconnu: 'before:bg-niveau-gris',
  hydro: 'before:bg-hydro-vif',
  neutre: 'before:bg-border',
}
const VALEUR: Record<AccentKpi, string> = {
  vert: 'text-foreground',
  orange: 'text-niveau-orange-texte',
  rouge: 'text-niveau-rouge-texte',
  inconnu: 'text-muted-foreground',
  hydro: 'text-primary',
  neutre: 'text-foreground',
}

export interface KpiCardProps {
  libelle: string
  valeur: ReactNode
  unite?: string
  icone?: LucideIcon
  /** Détail sous la valeur (ex. communes concernées). */
  detail?: ReactNode
  /** Pied séparé (ex. seuil, latence). */
  pied?: ReactNode
  accent?: AccentKpi
  className?: string
}

export function KpiCard({ libelle, valeur, unite, icone: Icone, detail, pied, accent = 'neutre', className }: KpiCardProps) {
  return (
    <Card
      className={cn(
        'relative gap-2 py-3 before:absolute before:inset-x-0 before:top-0 before:h-0.5',
        LISERE[accent],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 px-3">
        <p className="text-label font-semibold text-muted-foreground uppercase">{libelle}</p>
        {Icone && <Icone aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
      </div>
      <p className={cn('chiffres px-3 text-metric font-bold', VALEUR[accent])}>
        {valeur}
        {unite && <span className="ml-1 text-sm font-semibold text-muted-foreground">{unite}</span>}
      </p>
      {detail && <p className="truncate px-3 text-xs text-muted-foreground">{detail}</p>}
      {pied && <div className="mt-1 border-t px-3 pt-2 text-xs text-muted-foreground">{pied}</div>}
    </Card>
  )
}

export function KpiCardSquelette({ className }: { className?: string }) {
  return (
    <Card className={cn('gap-3 px-3 py-3', className)} aria-hidden>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-7 w-20" />
      <Skeleton className="h-3 w-32" />
    </Card>
  )
}
