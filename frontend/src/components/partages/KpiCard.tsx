import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formaterNombre } from '@/lib/format'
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
  /**
   * « metrique » (défaut) pour un nombre ; « texte » pour une valeur rédigée plus longue
   * (ex. « il y a 8 minutes »), affichée plus petit pour tenir sur une ligne.
   */
  taille?: 'metrique' | 'texte'
  className?: string
}

const TAILLE_VALEUR = { metrique: 'text-metric', texte: 'text-xl' } as const

export function KpiCard({
  libelle,
  valeur,
  unite,
  icone: Icone,
  detail,
  pied,
  accent = 'neutre',
  taille = 'metrique',
  className,
}: KpiCardProps) {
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
      <p className={cn('chiffres px-3 font-bold', TAILLE_VALEUR[taille], VALEUR[accent])}>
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

/* ---------------------------------------------------------------- */
/* Variante « bande divisée » : un seul conteneur, cellules séparées  */
/* par des filets (pas de tuile par indicateur).                      */
/* ---------------------------------------------------------------- */

/**
 * Conteneur de la bande. Les filets viennent du fond `bg-border` visible entre les cellules (`gap-px`).
 * La grille (nombre de colonnes) est donnée par l'appelant via `className`.
 */
export function BandeKpi({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('grid gap-px overflow-hidden rounded-xl border bg-border', className)}>{children}</dl>
}

export interface CelluleKpiProps {
  libelle: string
  valeur: ReactNode
  /** Ligne d'explication sous la valeur. */
  sous?: ReactNode
  /** Valeur en rouge : situation qui demande une action. */
  alerte?: boolean
}

/** Cellule de BandeKpi ; un nombre est formaté à la française. */
export function CelluleKpi({ libelle, valeur, sous, alerte = false }: CelluleKpiProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 py-3">
      <dt className="text-xs font-medium text-muted-foreground">{libelle}</dt>
      <dd className={cn('chiffres text-2xl font-semibold', alerte ? 'text-niveau-rouge-texte' : 'text-foreground')}>
        {typeof valeur === 'number' ? formaterNombre(valeur) : valeur}
      </dd>
      {sous && <dd className="text-xs text-muted-foreground">{sous}</dd>}
    </div>
  )
}

/** Squelette d'une bande de `n` cellules (même grille que la bande chargée). */
export function BandeKpiSquelette({ n, className }: { n: number; className?: string }) {
  return (
    <div className={cn('grid gap-px overflow-hidden rounded-xl border bg-border', className)} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="space-y-2 bg-card px-4 py-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-12" />
        </div>
      ))}
    </div>
  )
}
