import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface PageHeaderProps {
  titre: string
  description?: ReactNode
  /** Petite ligne de contexte au-dessus du titre (ex. « Grand Abidjan · saison des pluies »). */
  contexte?: ReactNode
  /** Boutons d'action alignés à droite (passent sous le titre sur mobile). */
  actions?: ReactNode
  className?: string
}

/** En-tête de page : un seul h1 par écran. */
export function PageHeader({ titre, description, contexte, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {contexte && <p className="text-label font-semibold text-muted-foreground">{contexte}</p>}
        <h1 className="text-2xl font-bold text-foreground md:text-[1.75rem] md:leading-9">{titre}</h1>
        {description && <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
