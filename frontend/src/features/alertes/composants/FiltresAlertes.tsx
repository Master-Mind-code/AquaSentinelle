import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { SelectNatif } from '@/components/partages/SelectNatif'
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
 * Filtres de la liste. Listes déroulantes natives (clavier, lecteurs d'écran, mobile) : composant partagé SelectNatif.
 */
export function FiltresAlertes({ filtres, zones, onChange, resultat }: Props) {
  const actifs = nbFiltresActifs(filtres)
  return (
    <div className="grid grid-cols-2 items-end gap-x-3 gap-y-2 sm:grid-cols-4" role="group" aria-label="Filtrer les alertes">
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
          className="col-span-full h-9 justify-self-start"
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
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {libelle}
      </label>
      <SelectNatif id={id} value={valeur} onChange={(e) => onChange(e.target.value)} className="w-full min-w-0">
        {children}
      </SelectNatif>
    </div>
  )
}
