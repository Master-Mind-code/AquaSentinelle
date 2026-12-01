import { Circle, HelpCircle, Octagon, Triangle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LIBELLE_NIVEAU, SENS_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'

/**
 * Étiquette de niveau d'alerte. Couleur ET forme (rond, triangle, octogone), comme sur le portail :
 * le niveau reste lisible pour un daltonien ou sur un écran en noir et blanc.
 * - variante « etiquette » : fond pâle, encre foncée (listes, tableaux) ;
 * - variante « plein » : champ saturé (bandeaux, marqueurs, KPI critiques).
 */
const FORME: Record<NiveauOuInconnu, LucideIcon> = {
  vert: Circle,
  orange: Triangle,
  rouge: Octagon,
  inconnu: HelpCircle,
}

const STYLE = {
  etiquette: {
    vert: 'bg-niveau-vert-fond text-niveau-vert-encre border-niveau-vert/40',
    orange: 'bg-niveau-orange-fond text-niveau-orange-encre border-niveau-orange/45',
    rouge: 'bg-niveau-rouge-fond text-niveau-rouge-encre border-niveau-rouge/40',
    inconnu: 'bg-niveau-gris-fond text-niveau-gris-encre border-niveau-gris/40',
  },
  plein: {
    vert: 'bg-niveau-vert text-[#0b1120] border-transparent',
    orange: 'bg-niveau-orange text-[#0b1120] border-transparent',
    rouge: 'bg-niveau-rouge text-white border-transparent',
    inconnu: 'bg-niveau-gris text-white border-transparent',
  },
} as const

export interface NiveauBadgeProps {
  niveau: NiveauOuInconnu
  variante?: keyof typeof STYLE
  taille?: 'sm' | 'md'
  /** Remplace le libellé (« Rouge ») ; le sens complet reste annoncé aux lecteurs d'écran. */
  libelle?: string
  className?: string
}

export function NiveauBadge({ niveau, variante = 'etiquette', taille = 'md', libelle, className }: NiveauBadgeProps) {
  const Forme = FORME[niveau]
  return (
    <span
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-sm border font-semibold whitespace-nowrap',
        taille === 'sm' ? 'h-5 px-1.5 text-xs' : 'h-6 px-2 text-[0.8125rem]',
        STYLE[variante][niveau],
        className,
      )}
      title={SENS_NIVEAU[niveau]}
    >
      <Forme
        aria-hidden
        className={cn('shrink-0', niveau !== 'inconnu' && 'fill-current', taille === 'sm' ? 'size-2.5' : 'size-3')}
        strokeWidth={niveau === 'inconnu' ? 2.5 : 0}
      />
      <span>{libelle ?? LIBELLE_NIVEAU[niveau]}</span>
      <span className="sr-only"> : {SENS_NIVEAU[niveau]}</span>
    </span>
  )
}
