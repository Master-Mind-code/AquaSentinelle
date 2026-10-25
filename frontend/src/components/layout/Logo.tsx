import { cn } from '@/lib/utils'

const BASE = import.meta.env.BASE_URL

/**
 * Marque : picto (goutte-bouclier) + nom en texte. Le nom est du texte et non l'image
 * « logo-complet » pour rester lisible en thème sombre ; « CI » garde l'orange de la marque.
 */
export function Logo({ sousTitre = true, className }: { sousTitre?: boolean; className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <img src={`${BASE}logo-picto.png`} alt="" width={28} height={34} className="h-8 w-auto shrink-0" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[1.0625rem] font-extrabold tracking-tight text-foreground">
          AquaSentinelle <span className="text-marque">CI</span>
        </span>
        {sousTitre && (
          <span className="hidden truncate text-xs font-medium text-muted-foreground sm:block">
            Anticiper · Alerter · Protéger
          </span>
        )}
      </span>
    </span>
  )
}
