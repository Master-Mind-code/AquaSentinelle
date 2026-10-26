import { ChevronDown, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { LIBELLE_NIVEAU, NIVEAUX } from '@/lib/niveaux'
import type { StatutAlerte } from '../api'
import { LIBELLE_PERIODE, LIBELLE_STATUT, nbFiltresActifs, type Filtres, type Periode } from '../modele'

const STATUTS: StatutAlerte[] = ['en_attente', 'escaladee', 'envoyee', 'rejetee', 'annulee']
const PERIODES: Periode[] = ['24h', '7j', '30j', 'tout']

interface Props {
  filtres: Filtres
  zones: { id: string; nom: string }[]
  onChange: (f: Filtres) => void
  /** Nombre de lignes retenues, annoncé aux lecteurs d'écran. */
  resultat: number
}

/**
 * Filtres de la liste. Listes déroulantes natives (clavier, lecteurs d'écran, mobile) habillées aux jetons :
 * le projet n'a pas encore de composant Select partagé.
 */
export function FiltresAlertes({ filtres, zones, onChange, resultat }: Props) {
  const actifs = nbFiltresActifs(filtres)
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2" role="group" aria-label="Filtrer les alertes">
      <Choix libelle="Niveau" valeur={filtres.niveau} onChange={(v) => onChange({ ...filtres, niveau: v as Filtres['niveau'] })}>
        <option value="tous">Tous</option>
        {NIVEAUX.toReversed().map((n) => (
          <option key={n} value={n}>
            {LIBELLE_NIVEAU[n]}
          </option>
        ))}
      </Choix>
      <Choix libelle="Statut" valeur={filtres.statut} onChange={(v) => onChange({ ...filtres, statut: v as Filtres['statut'] })}>
        <option value="tous">Tous</option>
        {STATUTS.map((s) => (
          <option key={s} value={s}>
            {LIBELLE_STATUT[s]}
          </option>
        ))}
      </Choix>
      <Choix libelle="Zone" valeur={filtres.zone} onChange={(v) => onChange({ ...filtres, zone: v })}>
        <option value="toutes">Toutes</option>
        {zones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.nom}
          </option>
        ))}
      </Choix>
      <Choix libelle="Période" valeur={filtres.periode} onChange={(v) => onChange({ ...filtres, periode: v as Periode })}>
        {PERIODES.map((p) => (
          <option key={p} value={p}>
            {LIBELLE_PERIODE[p]}
          </option>
        ))}
      </Choix>
      {actifs > 0 && (
        <Button
          variant="ghost"
          className="h-9"
          onClick={() => onChange({ niveau: 'tous', statut: 'tous', zone: 'toutes', periode: 'tout' })}
        >
          <X aria-hidden />
          Effacer les filtres
        </Button>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {resultat} alerte{resultat > 1 ? 's' : ''} affichée{resultat > 1 ? 's' : ''}
      </p>
    </div>
  )
}

function Choix({
  libelle,
  valeur,
  onChange,
  children,
}: {
  libelle: string
  valeur: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {libelle}
      </label>
      <div className="relative">
        <select
          id={id}
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 min-w-36 appearance-none rounded-md border border-input bg-card py-1 pr-8 pl-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground"
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  )
}
