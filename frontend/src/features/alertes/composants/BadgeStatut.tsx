import { Ban, CheckCheck, Clock, Siren, Undo2, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StatutAlerte } from '../api'
import { LIBELLE_STATUT } from '../modele'

/** Statut d'une alerte : icône + texte (jamais la couleur seule). */
const APPARENCE: Record<StatutAlerte, { icone: LucideIcon; classe: string }> = {
  en_attente: { icone: Clock, classe: 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre' },
  escaladee: { icone: Siren, classe: 'border-transparent bg-niveau-rouge text-white' },
  envoyee: { icone: CheckCheck, classe: 'border-primary/30 bg-primary-soft text-primary-soft-foreground' },
  rejetee: { icone: Ban, classe: 'border-border bg-surface-2 text-foreground' },
  annulee: { icone: Undo2, classe: 'border-niveau-gris/40 bg-niveau-gris-fond text-niveau-gris-encre' },
}

export function BadgeStatut({ statut, className }: { statut: StatutAlerte; className?: string }) {
  const { icone: Icone, classe } = APPARENCE[statut]
  return (
    <span
      className={cn(
        'inline-flex h-5 w-fit shrink-0 items-center gap-1 rounded-sm border px-1.5 text-xs font-semibold whitespace-nowrap',
        classe,
        className,
      )}
    >
      <Icone aria-hidden className="size-3" />
      {LIBELLE_STATUT[statut]}
    </span>
  )
}
