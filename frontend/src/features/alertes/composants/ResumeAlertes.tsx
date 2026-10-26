import { BandeKpi, CelluleKpi } from '@/components/partages/KpiCard'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterLatence, formaterNombre } from '@/lib/format'
import type { CentreAlertes } from '../api'

/**
 * Bande de chiffres en un seul conteneur divisé (pas de tuile par indicateur). Tous calculés depuis
 * GET /alertes ; l'historique étant limité aux 100 dernières, « 24 h » se lit dans cette fenêtre.
 */
export function ResumeAlertes({ centre }: { centre: CentreAlertes }) {
  const maintenant = useMaintenant(60_000).getTime()
  const depuis = maintenant - 86_400_000
  let enAttente = 0
  let escaladees = 0
  for (const a of centre.en_attente) {
    if (a.statut === 'escaladee') escaladees++
    else enAttente++
  }
  let diffusees = 0
  let validees = 0
  let echecs = 0
  for (const a of centre.historique) {
    if (a.statut !== 'envoyee' || !a.envoyee_le || new Date(a.envoyee_le).getTime() < depuis) continue
    diffusees++
    if (a.validee_par) validees++
    echecs += a.echecs
  }
  const { latence } = centre

  return (
    <BandeKpi className="grid-cols-2 lg:grid-cols-4">
      <CelluleKpi libelle="En attente de décision" valeur={enAttente} alerte={enAttente > 0} />
      <CelluleKpi
        libelle="Escaladées"
        valeur={escaladees}
        alerte={escaladees > 0}
        sous={escaladees > 0 ? 'Administrateurs relancés' : 'Aucune relance en cours'}
      />
      <CelluleKpi
        libelle="Diffusées en 24 h"
        valeur={diffusees}
        sous={
          diffusees === 0
            ? 'Aucune diffusion'
            : `${formaterNombre(validees)} validée${validees > 1 ? 's' : ''} par un opérateur${echecs ? ` · ${formaterNombre(echecs)} échec${echecs > 1 ? 's' : ''} d’envoi` : ''}`
        }
      />
      <CelluleKpi
        libelle="Latence des envois automatiques"
        valeur={latence.moyenne_ms === null ? '—' : formaterLatence(latence.moyenne_ms)}
        sous={latence.n ? `Moyenne sur ${formaterNombre(latence.n)} alertes · max ${formaterLatence(latence.max_ms)}` : 'Aucune mesure'}
      />
    </BandeKpi>
  )
}
