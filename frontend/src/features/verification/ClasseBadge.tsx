import { CircleCheck, CircleHelp, CircleMinus, CircleX, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Classe } from './api'
import { CLASSES } from './libelles'

/**
 * Classe d'un caniveau : icône + texte + teinte (jamais la couleur seule).
 * La teinte reprend l'échelle de gravité des niveaux (propre → vert, partiel → orange, bouché → rouge).
 */
const ICONE: Record<Classe, LucideIcon> = { propre: CircleCheck, partiel: CircleMinus, bouche: CircleX }
const STYLE: Record<Classe, string> = {
  propre: 'bg-niveau-vert-fond text-niveau-vert-encre border-niveau-vert/40',
  partiel: 'bg-niveau-orange-fond text-niveau-orange-encre border-niveau-orange/45',
  bouche: 'bg-niveau-rouge-fond text-niveau-rouge-encre border-niveau-rouge/40',
}

export interface ClasseBadgeProps {
  classe: Classe | null
  /** Texte affiché quand la classe est inconnue. */
  vide?: string
  className?: string
}

export function ClasseBadge({ classe, vide = 'Non déclarée', className }: ClasseBadgeProps) {
  const Icone = classe ? ICONE[classe] : CircleHelp
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-sm border px-2 text-[0.8125rem] font-semibold whitespace-nowrap',
        classe ? STYLE[classe] : 'border-niveau-gris/40 bg-niveau-gris-fond text-niveau-gris-encre',
        className,
      )}
    >
      <Icone aria-hidden className="size-3.5 shrink-0" />
      {classe ? CLASSES[classe] : vide}
    </span>
  )
}
