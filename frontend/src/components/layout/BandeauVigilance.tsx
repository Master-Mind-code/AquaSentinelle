import { Link } from 'react-router'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { useEtatSysteme } from '@/features/systeme/hooks'
import { formaterDepuis } from '@/lib/format'
import { SENS_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'

const FOND: Record<NiveauOuInconnu, string> = {
  vert: 'border-niveau-vert/40 bg-niveau-vert-fond text-niveau-vert-encre',
  orange: 'border-niveau-orange/45 bg-niveau-orange-fond text-niveau-orange-encre',
  rouge: 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre',
  inconnu: 'border-border bg-niveau-gris-fond text-niveau-gris-encre',
}

/**
 * Bandeau de vigilance : niveau le plus élevé en cours, message et fraîcheur de la donnée.
 * Annonce polie aux lecteurs d'écran quand le niveau change.
 */
export function BandeauVigilance() {
  const { data, isPending, isError } = useEtatSysteme()

  if (isPending) {
    return <Skeleton className="h-11 w-full rounded-lg" aria-hidden />
  }

  const niveau: NiveauOuInconnu = isError || !data ? 'inconnu' : data.niveau_global
  let message: string = SENS_NIVEAU[niveau]
  if (isError) message = 'Niveau de vigilance indisponible : la liaison avec le serveur est interrompue.'
  else if (data && data.zones_concernees.length > 0) {
    const zones = data.zones_concernees
    const liste = zones.length > 4 ? `${zones.slice(0, 4).join(', ')} et ${zones.length - 4} ${zones.length - 4 > 1 ? 'autres' : 'autre'}` : zones.join(', ')
    message = `${SENS_NIVEAU[niveau]}. Zone${zones.length > 1 ? 's' : ''} : ${liste}.`
  } else if (data && niveau === 'vert') message = 'Aucune zone en vigilance orange ou rouge.'
  else if (data) message = 'Aucun niveau calculé pour le moment.'

  return (
    <section
      aria-label="Bandeau de vigilance"
      className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border px-3 py-2 text-sm', FOND[niveau])}
    >
      <NiveauBadge niveau={niveau} variante="plein" libelle={`Vigilance ${niveau === 'inconnu' ? 'inconnue' : niveau}`} />
      <p aria-live="polite" className="min-w-48 flex-1 font-medium">
        {message}
      </p>
      {data?.derniere_collecte && !isError && (
        <span className="chiffres text-xs opacity-90">
          Collecte {formaterDepuis(data.derniere_collecte)}
          {data.planificateur_actif ? '' : ' · planificateur arrêté'}
        </span>
      )}
      {niveau !== 'vert' && niveau !== 'inconnu' && (
        <Link to="/alertes" className="text-xs font-bold underline underline-offset-2">
          Voir les alertes
        </Link>
      )}
    </section>
  )
}
