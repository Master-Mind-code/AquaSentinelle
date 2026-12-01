import { Inbox, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface EtatVideProps {
  titre: string
  description?: ReactNode
  icone?: LucideIcon
  action?: ReactNode
  className?: string
}

/** Absence de données : dit ce qui manque et, si possible, quoi faire. */
export function EtatVide({ titre, description, icone: Icone = Inbox, action, className }: EtatVideProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-surface-2 text-muted-foreground">
        <Icone aria-hidden className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-semibold text-foreground">{titre}</p>
        {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}
