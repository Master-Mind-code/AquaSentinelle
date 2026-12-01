import { Separator } from '@/components/ui/separator'
import { useEtatSysteme } from '@/features/systeme/hooks'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDepuis, formaterNombre } from '@/lib/format'
import { fraicheurCollecte, type EtatFraicheur } from '@/lib/fraicheur'
import { cn } from '@/lib/utils'
import { HorlogeAbidjan } from './HorlogeAbidjan'

type Etat = 'ok' | 'degrade' | 'panne' | 'inconnu'

const PASTILLE: Record<Etat, string> = {
  ok: 'bg-niveau-vert',
  degrade: 'bg-niveau-orange',
  panne: 'bg-niveau-rouge',
  inconnu: 'bg-niveau-gris',
}

const ETAT_FRAICHEUR: Record<EtatFraicheur, Etat> = { ok: 'ok', retard: 'degrade', panne: 'panne' }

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
  let arrete = false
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
    // Collecte SODEXAM / prévisions : seuils partagés avec le Centre de commandement (lib/fraicheur).
    if (data.derniere_collecte) {
      collecte = {
        valeur: formaterDepuis(data.derniere_collecte, maintenant),
        etat: ETAT_FRAICHEUR[fraicheurCollecte(data.derniere_collecte, maintenant, data.planificateur_minutes)],
      }
    } else {
      collecte = { valeur: 'jamais', etat: 'panne' }
    }
    arrete = !data.planificateur_actif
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
      {arrete && <span className="text-muted-foreground">· planificateur arrêté</span>}
    </div>
  )
}
