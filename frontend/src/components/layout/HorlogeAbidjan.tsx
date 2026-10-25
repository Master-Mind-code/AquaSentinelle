import { Clock } from 'lucide-react'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDateLongue, formaterHeure } from '@/lib/format'

/** Heure légale d'Abidjan (UTC+0), à la seconde. Non annoncée en continu aux lecteurs d'écran. */
export function HorlogeAbidjan() {
  const maintenant = useMaintenant(1000)

  return (
    <span className="flex items-center gap-1.5" title={formaterDateLongue(maintenant)}>
      <Clock aria-hidden className="size-4 text-primary" />
      <span className="text-muted-foreground">Abidjan</span>
      <time dateTime={maintenant.toISOString()} className="chiffres font-semibold text-foreground">
        {formaterHeure(maintenant)}
      </time>
    </span>
  )
}
