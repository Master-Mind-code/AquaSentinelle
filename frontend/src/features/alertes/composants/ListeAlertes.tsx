import { memo, useRef, useState } from 'react'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { formaterDateHeure, formaterNombre } from '@/lib/format'
import { cn } from '@/lib/utils'
import { STATUTS_OUVERTS, type LigneAlerte } from '../modele'
import { BadgeStatut } from './BadgeStatut'
import { CompteAReboursEscalade } from './CompteAReboursEscalade'

interface Props {
  lignes: LigneAlerte[]
  idActif: number | null
  onChoisir: (id: number) => void
}

/** Lignes affichées par tranche : la liste reste courte (jusqu'à 100 alertes traitées + les ouvertes). */
const PAS = 20

/**
 * Liste maître : une ligne par alerte, la sélection pilote le panneau de détail.
 * Affichage par tranches de 20 (« Afficher plus ») ; l'alerte choisie reste toujours affichée.
 * Le parent remonte la liste (clé) quand les filtres changent : on repart de la première tranche.
 */
export const ListeAlertes = memo(function ListeAlertes({ lignes, idActif, onChoisir }: Props) {
  const [limite, setLimite] = useState(PAS)
  const refListe = useRef<HTMLUListElement>(null)
  const rangActif = idActif === null ? -1 : lignes.findIndex((l) => l.id === idActif)
  const n = Math.min(lignes.length, Math.max(limite, rangActif + 1))
  const reste = lignes.length - n

  const afficherPlus = () => {
    const premiere = n
    setLimite(n + PAS)
    // Le focus va à la première ligne ajoutée : la lecture continue là où elle s'arrêtait.
    requestAnimationFrame(() => refListe.current?.children[premiere]?.querySelector<HTMLElement>('button')?.focus())
  }

  return (
    <>
      <ul ref={refListe} className="divide-y" aria-label="Alertes" data-retour-focus>
        {lignes.slice(0, n).map((l) => (
          <li key={l.id}>
            <Ligne ligne={l} active={l.id === idActif} onChoisir={onChoisir} />
          </li>
        ))}
      </ul>
      {lignes.length > PAS && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
          <p className="chiffres text-xs text-muted-foreground">
            {formaterNombre(n)} sur {formaterNombre(lignes.length)} affichées
          </p>
          {reste > 0 ? (
            <Button variant="outline" size="sm" onClick={afficherPlus}>
              Afficher {formaterNombre(Math.min(PAS, reste))} de plus
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setLimite(PAS)}>
              Réduire la liste
            </Button>
          )}
        </div>
      )}
    </>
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
