import { Info } from 'lucide-react'
import { formaterNombre } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  INSECABLE,
  LIBELLE_LECTURE,
  UNITE_LECTURE,
  libelleSource,
  type Entrees,
  type Seuils,
} from '../modele'

interface Props {
  entrees: Entrees | null
  /** Valeur retenue par le score (unité selon la lecture). */
  valeur: number | null
}

const nb = (v: number | null, unite: string) => (v === null ? '—' : `${formaterNombre(v)}${INSECABLE}${unite}`)

/**
 * Pourquoi le calcul de risque propose cette alerte : lecture retenue, valeur, seuils, facteurs.
 * N'affiche que ce que renvoie l'API (`entrees` du score) ; rien n'est extrapolé.
 */
export function ExplicationDeclenchement({ entrees, valeur }: Props) {
  if (!entrees) {
    return (
      <p className="flex gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        L’explication du calcul n’est fournie par l’API que pour les alertes en attente de décision.
      </p>
    )
  }
  const lecture = entrees.lecture_retenue
  const unite = lecture ? UNITE_LECTURE[lecture] : ''

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-surface-2 p-3">
        <p className="text-xs font-medium text-muted-foreground">Lecture qui a fixé le niveau</p>
        <p className="mt-1 text-sm text-foreground">
          <span className="font-semibold">{lecture ? LIBELLE_LECTURE[lecture] : 'Lecture non précisée'}</span>
          {valeur !== null && lecture && (
            <>
              {' '}: <span className="chiffres font-bold">{nb(valeur, unite)}</span>
            </>
          )}
          {lecture === 'observee' && entrees.source_observee && (
            <span className="text-muted-foreground"> · source {libelleSource(entrees.source_observee)}</span>
          )}
          {lecture === 'prevision' && <span className="text-muted-foreground"> · {libelleSource('prevision_max')}</span>}
          {lecture === 'debit' && <span className="text-muted-foreground"> · {libelleSource('glofas')}</span>}
        </p>
        {entrees.facteurs.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-foreground">
            {entrees.facteurs.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <CarteLecture
          titre="Pluie observée (24 h)"
          retenue={lecture === 'observee'}
          valeur={nb(entrees.pluie_observee_mm, 'mm')}
          sous={entrees.source_observee ? libelleSource(entrees.source_observee) : 'Aucune mesure'}
          seuils={entrees.seuils_observes}
          unite="mm"
        />
        <CarteLecture
          titre="Pluie prévue (24 h)"
          retenue={lecture === 'prevision'}
          valeur={nb(entrees.pluie_prevue_mm, 'mm')}
          sous={entrees.pluie_prevue_mm === null ? 'Aucune prévision' : libelleSource('prevision_max')}
          seuils={entrees.seuils_prevision}
          unite="mm"
        />
        {entrees.crue && (
          <CarteLecture
            titre={`Débit prévu${entrees.crue.riviere ? ` · ${entrees.crue.riviere}` : ''}`}
            retenue={lecture === 'debit'}
            valeur={nb(entrees.crue.debit_max_m3s, 'm³/s')}
            sous={entrees.crue.jour_pic ? `Pic prévu le ${formaterJour(entrees.crue.jour_pic)}` : libelleSource('glofas')}
            seuils={{ orange: entrees.crue.seuil_orange, rouge: entrees.crue.seuil_rouge }}
            unite="m³/s"
            libelleSeuils={['crue annuelle', 'crue de 5 ans']}
          />
        )}
        {lecture === 'capteur' && (
          <CarteLecture
            titre="Capteur de hauteur d’eau"
            retenue
            valeur={nb(valeur, 'cm')}
            sous="Seuils propres au capteur (non fournis ici)"
            seuils={null}
            unite="cm"
          />
        )}
      </div>

      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>
          Caniveaux bouchés :{' '}
          {entrees.part_caniveaux_bouches === null
            ? 'aucun point à statut récent'
            : `${Math.round(entrees.part_caniveaux_bouches * 100)} % des ${entrees.points_a_statut_frais ?? '?'} point(s) à statut récent (abaisse les seuils de pluie de 15 % au plus)`}
        </li>
        {entrees.seuils_transposes && <li>Seuils transposés depuis une zone de référence (pas encore calibrés localement).</li>}
      </ul>
    </div>
  )
}

function CarteLecture({
  titre,
  retenue,
  valeur,
  sous,
  seuils,
  unite,
  libelleSeuils = ['orange', 'rouge'],
}: {
  titre: string
  retenue: boolean
  valeur: string
  sous: string
  seuils: Seuils | null
  unite: string
  libelleSeuils?: [string, string]
}) {
  return (
    <div className={cn('rounded-lg border bg-card p-3', retenue && 'border-niveau-rouge/60')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{titre}</p>
        {retenue && (
          <span className="rounded-sm bg-niveau-rouge-fond px-1.5 text-xs font-semibold text-niveau-rouge-encre">Retenue</span>
        )}
      </div>
      <p className="chiffres mt-1 text-xl font-bold text-foreground">{valeur}</p>
      <p className="text-xs text-muted-foreground">{sous}</p>
      {seuils && (
        <p className="chiffres mt-2 border-t pt-2 text-xs text-muted-foreground">
          Seuils : {libelleSeuils[0]} {nb(seuils.orange, unite)} · {libelleSeuils[1]} {nb(seuils.rouge, unite)}
        </p>
      )}
    </div>
  )
}

function formaterJour(jour: string) {
  const [a, m, j] = jour.split('-')
  return a && m && j ? `${j}/${m}/${a}` : jour
}
