import { Ban, Send } from 'lucide-react'
import { memo } from 'react'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import type { Decision } from '../api'
import { libelleLectureRetenue, type LigneAlerte } from '../modele'
import { BadgeStatut } from './BadgeStatut'
import { CompteAReboursEscalade } from './CompteAReboursEscalade'

interface Props {
  lignes: LigneAlerte[]
  idActif: number | null
  onExaminer: (id: number) => void
  onDecider: (ligne: LigneAlerte, decision: Decision) => void
}

/**
 * Rouges en attente de validation humaine (DEC-10), toujours en tête et hors filtres :
 * les plus anciennes d'abord (elles approchent de l'escalade). La file garde son cadre quand elle est vide.
 */
export const FileUrgente = memo(function FileUrgente({ lignes, idActif, onExaminer, onDecider }: Props) {
  return (
    <section aria-labelledby="titre-file-urgente" className="rounded-xl border bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
        <h2 id="titre-file-urgente" tabIndex={-1} className="text-base font-semibold text-foreground">
          À valider{' '}
          <span className="chiffres text-muted-foreground">({lignes.length})</span>
        </h2>
        <p className="text-xs text-muted-foreground">Aucune alerte rouge ne part sans validation d’un opérateur.</p>
      </header>

      {lignes.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          Aucune alerte rouge n’attend de décision. Les nouvelles propositions du calcul de risque apparaîtront ici.
        </p>
      ) : (
        <ul className="divide-y" data-retour-focus>
          {lignes.map((l) => (
            <li
              key={l.id}
              className="grid gap-3 border-l-4 border-l-niveau-rouge px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,20rem)_auto] lg:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <NiveauBadge niveau={l.niveau} variante="plein" taille="sm" />
                  <h3 className="text-base font-semibold text-foreground">{l.zone}</h3>
                  <BadgeStatut statut={l.statut} />
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {libelleLectureRetenue(l.entrees) && (
                    <span className="font-medium text-foreground">{libelleLectureRetenue(l.entrees)}. </span>
                  )}
                  {l.entrees?.facteurs?.length ? l.entrees.facteurs.join(' · ') : l.texte}
                </p>
              </div>
              <CompteAReboursEscalade creeLe={l.cree_le} statut={l.statut} escaladeeLe={l.escaladee_le} escaladePrevueLe={l.escalade_prevue_le} />
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <Button
                  variant="ghost"
                  onClick={() => onExaminer(l.id)}
                  aria-pressed={l.id === idActif}
                  aria-label={`Examiner l’alerte de ${l.zone}`}
                >
                  Examiner
                </Button>
                <Button variant="outline" onClick={() => onDecider(l, 'rejeter')} aria-label={`Rejeter l’alerte de ${l.zone}…`}>
                  <Ban aria-hidden />
                  Rejeter…
                </Button>
                <Button
                  variant="urgence"
                  onClick={() => onDecider(l, 'valider')}
                  aria-label={`Valider et diffuser l’alerte de ${l.zone}…`}
                >
                  <Send aria-hidden />
                  Valider…
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
})
