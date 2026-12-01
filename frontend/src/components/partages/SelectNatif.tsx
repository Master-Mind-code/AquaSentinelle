import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export interface SelectNatifProps extends ComponentProps<'select'> {
  /** Classes du conteneur (largeur, marges) ; `className` s'applique au <select> lui-même. */
  classNameConteneur?: string
}

/**
 * Liste déroulante native habillée aux jetons de la console.
 * Choix délibéré du natif plutôt qu'un Select Radix : clavier, lecteurs d'écran et sélecteur système
 * du téléphone fonctionnent sans effort, et le formulaire reste utilisable sans JavaScript chargé.
 * Les <option> reprennent les couleurs du popover : lisibles en thème sombre (sinon blanc sur blanc sous Windows).
 * L'appelant fournit l'étiquette (<label htmlFor> ou <label> englobant).
 */
export function SelectNatif({ className, classNameConteneur, children, ...props }: SelectNatifProps) {
  return (
    <div className={cn('relative', classNameConteneur)}>
      <select
        className={cn(
          'h-9 w-full appearance-none rounded-md border border-input bg-card py-1 pr-8 pl-3 text-sm text-foreground outline-none',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
          'dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}
