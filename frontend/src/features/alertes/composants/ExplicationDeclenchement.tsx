import { Info } from 'lucide-react'
import type { SeuilsNiveau } from '@/features/commandement/api'
import { accorder, formaterJourIso, formaterMesure } from '@/lib/format'
import { libelleSource } from '@/lib/sources'
import { cn } from '@/lib/utils'
import type { Entrees } from '../api'
import { LIBELLE_LECTURE, UNITE_LECTURE, lectureRetenue } from '../modele'

interface Props {
  entrees: Entrees | null
  /** Repli si `entrees.valeur_retenue` est absent (scores anciens) : `pluie_24h_mm` de la file d'attente. */
  valeurRepli?: number | null
}

const nb = formaterMesure

/** « des 4 points », « du seul point », « des points » (effectif inconnu). */
function partDesPoints(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'des points'
  if (n === 1) return 'du seul point'
  return `des ${n} ${accorder(n, 'point', 'points')}`
}

/**
 * Pourquoi le calcul de risque a proposé cette alerte : lecture retenue, valeur et source, seuils, facteurs.
 * Fourni par l'API pour les alertes en attente comme pour les alertes traitées (modèle `Entrees`).
 * N'affiche que ce que renvoie l'API ; rien n'est extrapolé. Toutes les clés sont optionnelles (scores anciens).
 */
export function ExplicationDeclenchement({ entrees, valeurRepli = null }: Props) {
  if (!entrees) {
    return (
      <p className="flex gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        Aucune explication n’a été enregistrée pour le score à l’origine de cette alerte.
      </p>
    )
  }
  const lecture = lectureRetenue(entrees)
  const valeur = entrees.valeur_retenue ?? valeurRepli
  const unite = entrees.unite ?? (lecture ? UNITE_LECTURE[lecture] : '')
  const facteurs = entrees.facteurs ?? []
  const prevue = entrees.prevision?.pluie_prevue_mm ?? entrees.pluie_prevue_mm ?? null
  const seuilsPrevision = entrees.prevision?.seuils ?? entrees.seuils_prevision ?? null
  const capteur = entrees.capteur ?? null

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-surface-2 p-3">
        <p className="text-xs font-medium text-muted-foreground">Lecture qui a fixé le niveau</p>
        <p className="mt-1 text-sm text-foreground">
          <span className="font-semibold">{lecture ? LIBELLE_LECTURE[lecture] : 'Lecture non précisée'}</span>
          {valeur !== null && (
            <>
              {' '}: <span className="chiffres font-bold">{nb(valeur, unite)}</span>
            </>
          )}
          {entrees.source && <span className="text-muted-foreground"> · {libelleSource(entrees.source)}</span>}
        </p>
        {facteurs.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-foreground">
            {facteurs.map((f) => (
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
          seuils={entrees.seuils_observes ?? null}
          unite="mm"
        />
        <CarteLecture
          titre="Pluie prévue (24 h)"
          retenue={lecture === 'prevision'}
          valeur={nb(prevue, 'mm')}
          sous={prevue === null ? 'Aucune prévision' : libelleSource('prevision_max')}
          seuils={seuilsPrevision}
          unite="mm"
        />
        {entrees.crue && (
          <CarteLecture
            titre={`Débit prévu${entrees.crue.riviere ? ` · ${entrees.crue.riviere}` : ''}`}
            retenue={lecture === 'debit'}
            valeur={nb(entrees.crue.debit_max_m3s, 'm³/s')}
            sous={entrees.crue.jour_pic ? `Pic prévu le ${formaterJourIso(entrees.crue.jour_pic)}` : libelleSource('glofas')}
            seuils={{ orange: entrees.crue.seuil_orange, rouge: entrees.crue.seuil_rouge }}
            unite="m³/s"
            libelleSeuils={['crue annuelle', 'crue de 5 ans']}
          />
        )}
        {(capteur || lecture === 'capteur') && (
          <CarteLecture
            titre={capteur ? `Capteur ${capteur.nom ?? capteur.id}` : 'Capteur de hauteur d’eau'}
            retenue={lecture === 'capteur'}
            valeur={nb(capteur?.niveau_cm ?? valeur, 'cm')}
            sous={
              capteur
                ? capteur.nom
                  ? `${capteur.id} · seuils actuels du capteur`
                  : `${capteur.id} · capteur supprimé depuis`
                : 'Seuils du capteur non fournis'
            }
            seuils={capteur ? { orange: capteur.seuil_orange_cm, rouge: capteur.seuil_rouge_cm } : null}
            unite="cm"
          />
        )}
      </div>

      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>
          Caniveaux bouchés :{' '}
          {entrees.part_caniveaux_bouches === null || entrees.part_caniveaux_bouches === undefined
            ? 'aucun point à statut récent'
            : `${Math.round(entrees.part_caniveaux_bouches * 100)} % ${partDesPoints(entrees.points_a_statut_frais)} à statut récent (abaisse les seuils de pluie de 15 % au plus)`}
        </li>
        {entrees.seuils_transposes && <li>Seuils transposés depuis une zone de référence (pas encore calibrés localement).</li>}
        {capteur && (
          <li>Seuils du capteur : ceux d’aujourd’hui. Ceux du moment du calcul figurent dans les facteurs ci-dessus.</li>
        )}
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
  seuils: SeuilsNiveau | null
  unite: string
  libelleSeuils?: [string, string]
}) {
  return (
    <div className={cn('rounded-lg border bg-card p-3', retenue && 'border-niveau-rouge/60')}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-medium break-words text-muted-foreground">{titre}</p>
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
