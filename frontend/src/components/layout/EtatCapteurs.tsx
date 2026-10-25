import { Separator } from '@/components/ui/separator'
import { useEtatSysteme } from '@/features/systeme/hooks'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDepuis, formaterNombre } from '@/lib/format'
import { cn } from '@/lib/utils'
import { HorlogeAbidjan } from './HorlogeAbidjan'

type Etat = 'ok' | 'degrade' | 'panne' | 'inconnu'

const PASTILLE: Record<Etat, string> = {
  ok: 'bg-niveau-vert',
  degrade: 'bg-niveau-orange',
  panne: 'bg-niveau-rouge',
  inconnu: 'bg-niveau-gris',
}

function Indicateur({ libelle, valeur, etat }: { libelle: string; valeur: string; etat: Etat }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-full', PASTILLE[etat])} />
      <span className="text-muted-foreground">{libelle}</span>
      <strong className="chiffres font-semibold text-foreground">{valeur}</strong>
    </span>
  )
}

/** Bloc d'état de l'en-tête : horloge, réseau de capteurs, fraîcheur de la dernière collecte. */
export function EtatCapteurs() {
  const { data, isError } = useEtatSysteme()
  const maintenant = useMaintenant(30_000)

  let capteurs = { valeur: '…', etat: 'inconnu' as Etat }
  let collecte = { valeur: '…', etat: 'inconnu' as Etat }
  if (isError) {
    capteurs = { valeur: 'indisponible', etat: 'inconnu' }
    collecte = { valeur: 'indisponible', etat: 'inconnu' }
  } else if (data) {
    // Capteurs en service : actifs et non muets (aucun signal depuis plus d'une heure).
    const { actifs, muets, total } = data.capteurs
    const enService = Math.max(actifs - muets, 0)
    const taux = total > 0 ? (enService / total) * 100 : 0
    capteurs = {
      valeur: total > 0 ? `${formaterNombre(taux)} %` : 'aucun',
      etat: total === 0 ? 'inconnu' : taux >= 90 ? 'ok' : taux >= 70 ? 'degrade' : 'panne',
    }
    // Collecte SODEXAM / prévisions : en retard au-delà de 2 h, en panne au-delà de 6 h.
    if (data.derniere_collecte) {
      const age = (maintenant.getTime() - new Date(data.derniere_collecte).getTime()) / 3_600_000
      collecte = {
        valeur: formaterDepuis(data.derniere_collecte, maintenant),
        etat: age <= 2 ? 'ok' : age <= 6 ? 'degrade' : 'panne',
      }
    } else {
      collecte = { valeur: 'jamais', etat: 'panne' }
    }
  }

  return (
    <div
      className="hidden items-center gap-3 rounded-lg border bg-background/70 px-3 py-1.5 text-[0.8125rem] xl:flex"
      aria-label="État du système"
      role="group"
    >
      <HorlogeAbidjan />
      <Separator orientation="vertical" className="h-4" />
      <Indicateur libelle="Capteurs" valeur={capteurs.valeur} etat={capteurs.etat} />
      <Separator orientation="vertical" className="h-4" />
      <Indicateur libelle="Collecte" valeur={collecte.valeur} etat={collecte.etat} />
    </div>
  )
}
