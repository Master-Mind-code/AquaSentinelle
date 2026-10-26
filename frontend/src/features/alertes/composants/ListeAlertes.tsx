import { memo } from 'react'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { formaterDateHeure } from '@/lib/format'
import { cn } from '@/lib/utils'
import { STATUTS_OUVERTS, type LigneAlerte } from '../modele'
import { BadgeStatut } from './BadgeStatut'
import { CompteAReboursEscalade } from './CompteAReboursEscalade'

interface Props {
  lignes: LigneAlerte[]
  idActif: number | null
  onChoisir: (id: number) => void
}

/** Liste maître : une ligne par alerte, la sélection pilote le panneau de détail. */
export const ListeAlertes = memo(function ListeAlertes({ lignes, idActif, onChoisir }: Props) {
  return (
    <ul className="divide-y" aria-label="Alertes">
      {lignes.map((l) => (
        <li key={l.id}>
          <Ligne ligne={l} active={l.id === idActif} onChoisir={onChoisir} />
        </li>
      ))}
    </ul>
  )
})

function Ligne({ ligne: l, active, onChoisir }: { ligne: LigneAlerte; active: boolean; onChoisir: (id: number) => void }) {
  const ouverte = STATUTS_OUVERTS.has(l.statut)
  const date = l.traitee?.envoyee_le ?? l.traitee?.validee_le ?? l.cree_le
  return (
    <button
      type="button"
      onClick={() => onChoisir(l.id)}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'grid min-h-14 w-full gap-1 px-4 py-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset motion-reduce:transition-none',
        active ? 'bg-surface-2' : 'hover:bg-surface-2/60',
      )}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <NiveauBadge niveau={l.niveau} taille="sm" />
        <span className="min-w-0 truncate font-semibold text-foreground">{l.zone}</span>
        <BadgeStatut statut={l.statut} />
        <span className="chiffres ml-auto text-xs text-muted-foreground">
          <time dateTime={date}>{formaterDateHeure(date)}</time>
        </span>
      </span>
      {ouverte ? (
        <CompteAReboursEscalade creeLe={l.cree_le} statut={l.statut} escaladeeLe={l.escaladee_le} escaladePrevueLe={l.escalade_prevue_le} compact />
      ) : (
        <span className="line-clamp-1 text-sm text-muted-foreground">{l.texte}</span>
      )}
    </button>
  )
}
