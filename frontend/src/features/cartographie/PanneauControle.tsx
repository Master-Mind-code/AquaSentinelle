import { Search, X } from 'lucide-react'
import { memo, useDeferredValue, useId, useMemo, useState } from 'react'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { GRAVITE_NIVEAU, LIBELLE_NIVEAU, SENS_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'
import type { Zone } from './api'
import {
  COUCHES,
  ETATS_POINT,
  LIBELLE_ETAT_POINT,
  NIVEAU_ETAT_POINT,
  niveauZone,
  normaliser,
  type CleCouche,
  type CouchesActives,
  type EtatPoint,
  type EtatsPointActifs,
} from './modele'
import { htmlRepereZone, htmlTuile, svgForme, type OptionsTuile } from './symboles'

/* Symboles statiques (aucune donnée utilisateur) : injectés tels quels, masqués aux lecteurs d'écran. */
function Symbole({ html, className }: { html: string; className?: string }) {
  return <span aria-hidden className={cn('inline-flex shrink-0', className)} dangerouslySetInnerHTML={{ __html: html }} />
}

const TUILE_COUCHE: Record<Exclude<CleCouche, 'zones'>, OptionsTuile> = {
  points: { categorie: 'points' },
  capteurs: { categorie: 'capteurs' },
  rivieres: { categorie: 'rivieres' },
  lieux: { categorie: 'lieux', habillage: 'abri' },
  signalements: { categorie: 'signalements' },
  aide: { categorie: 'aide', habillage: 'urgence' },
}

const symboleCouche = (cle: CleCouche) => (cle === 'zones' ? htmlRepereZone('orange') : htmlTuile(TUILE_COUCHE[cle]))

/* ------------------------------------------------------------------ */
/* Recherche de commune                                                */
/* ------------------------------------------------------------------ */

interface PropsCommunes {
  zones: Zone[]
  communeId: string | null
  onCommune: (id: string | null) => void
}

/** Liste des communes, la plus exposée d'abord : sert de filtre et d'accès clavier aux zones de la carte. */
const RechercheCommune = memo(function RechercheCommune({ zones, communeId, onCommune }: PropsCommunes) {
  const [requete, setRequete] = useState('')
  const requeteDifferee = useDeferredValue(requete)
  const idChamp = useId()
  const idAide = useId()

  const triees = useMemo(
    () =>
      zones.toSorted(
        (a, b) => GRAVITE_NIVEAU[niveauZone(b)] - GRAVITE_NIVEAU[niveauZone(a)] || a.nom.localeCompare(b.nom, 'fr'),
      ),
    [zones],
  )
  const resultats = useMemo(() => {
    const q = normaliser(requeteDifferee)
    if (!q) return triees
    return triees.filter((z) => normaliser(z.nom).includes(q) || normaliser(z.region ?? '').includes(q))
  }, [triees, requeteDifferee])

  return (
    <section aria-labelledby={`${idChamp}-titre`} className="flex min-h-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={`${idChamp}-titre`} className="text-sm font-semibold text-foreground">
          Communes
        </h2>
        {communeId && (
          <Button variant="link" size="sm" className="h-auto px-0" onClick={() => onCommune(null)}>
            Toutes les communes
          </Button>
        )}
      </div>
      <div className="relative">
        <label htmlFor={idChamp} className="sr-only">
          Rechercher une commune
        </label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={idChamp}
          type="search"
          name="commune"
          inputMode="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Rechercher une commune…"
          value={requete}
          onChange={(e) => setRequete(e.target.value)}
          aria-describedby={idAide}
          className="h-10 pr-9 pl-9"
        />
        {requete && (
          <button
            type="button"
            onClick={() => setRequete('')}
            className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground hover:text-foreground"
            aria-label="Effacer la recherche"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
      <p id={idAide} className="sr-only" aria-live="polite">
        {resultats.length === 0 ? 'Aucune commune trouvée' : `${resultats.length} commune${resultats.length > 1 ? 's' : ''}`}
      </p>

      {resultats.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
          Aucune commune ne correspond à « {requete} ».
        </p>
      ) : (
        <ul className="-mx-1 flex max-h-56 flex-col overflow-y-auto px-1 py-0.5 lg:max-h-64">
          {resultats.map((z) => {
            const choisie = z.id === communeId
            return (
              <li key={z.id}>
                <button
                  type="button"
                  aria-pressed={choisie}
                  onClick={() => onCommune(choisie ? null : z.id)}
                  className={cn(
                    'flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                    choisie ? 'bg-primary-soft font-semibold text-primary-soft-foreground' : 'hover:bg-surface-2',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{z.nom}</span>
                    {z.region && <span className="block truncate text-xs font-normal text-muted-foreground">{z.region}</span>}
                  </span>
                  <NiveauBadge niveau={niveauZone(z)} taille="sm" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
})

/* ------------------------------------------------------------------ */
/* Couches                                                             */
/* ------------------------------------------------------------------ */

interface PropsCouches {
  couches: CouchesActives
  compteurs: Record<CleCouche, number>
  onBasculer: (cle: CleCouche) => void
  etatsPoint: EtatsPointActifs
  compteursEtats: Record<EtatPoint, number>
  onBasculerEtat: (etat: EtatPoint) => void
}

const CASE = 'size-4 shrink-0 accent-primary'

const ListeCouches = memo(function ListeCouches({
  couches,
  compteurs,
  onBasculer,
  etatsPoint,
  compteursEtats,
  onBasculerEtat,
}: PropsCouches) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-0.5">
      <legend className="mb-1.5 text-sm font-semibold text-foreground">Couches affichées</legend>
      {COUCHES.map((c) => (
        <div key={c.cle}>
          <label
            htmlFor={`${id}-${c.cle}`}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1 hover:bg-surface-2"
          >
            <input
              id={`${id}-${c.cle}`}
              type="checkbox"
              className={CASE}
              checked={couches[c.cle]}
              onChange={() => onBasculer(c.cle)}
            />
            <Symbole html={symboleCouche(c.cle)} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-foreground">{c.libelle}</span>
              <span className="block text-xs text-muted-foreground">{c.detail}</span>
            </span>
            <span className="chiffres text-sm text-foreground tabular-nums">{compteurs[c.cle]}</span>
          </label>

          {c.cle === 'points' && couches.points && (
            <fieldset className="mb-1 ml-9 flex flex-col border-l pl-3">
              <legend className="sr-only">État des caniveaux</legend>
              {ETATS_POINT.map((etat) => (
                <label
                  key={etat}
                  htmlFor={`${id}-etat-${etat}`}
                  className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-surface-2"
                >
                  <input
                    id={`${id}-etat-${etat}`}
                    type="checkbox"
                    className={CASE}
                    checked={etatsPoint[etat]}
                    onChange={() => onBasculerEtat(etat)}
                  />
                  <Symbole html={svgForme(NIVEAU_ETAT_POINT[etat], 'size-3.5')} />
                  <span className="flex-1 text-sm text-foreground">{LIBELLE_ETAT_POINT[etat]}</span>
                  <span className="chiffres text-sm text-muted-foreground">{compteursEtats[etat]}</span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      ))}
    </fieldset>
  )
})

/* ------------------------------------------------------------------ */
/* Légende                                                             */
/* ------------------------------------------------------------------ */

const NIVEAUX_LEGENDE: NiveauOuInconnu[] = ['rouge', 'orange', 'vert', 'inconnu']

/** Légende statique : hissée hors des rendus (aucune prop). */
const Legende = memo(function Legende() {
  return (
    <section aria-labelledby="legende-carte-titre" className="flex flex-col gap-2">
      <h2 id="legende-carte-titre" className="text-sm font-semibold text-foreground">
        Légende
      </h2>
      <ul className="flex flex-col gap-1.5 text-sm">
        {NIVEAUX_LEGENDE.map((n) => (
          <li key={n} className="flex items-start gap-2.5">
            <Symbole html={svgForme(n, 'size-4')} className="mt-0.5" />
            <span>
              <span className="font-medium text-foreground">{LIBELLE_NIVEAU[n]}</span>
              <span className="text-muted-foreground"> : {SENS_NIVEAU[n]}</span>
            </span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        <li>
          Cercle autour du centre de la commune, ou son contour quand il est connu. Pointillé : niveau non calculé.
        </li>
        <li className="flex items-center gap-2.5">
          <Symbole html={htmlTuile({ categorie: 'points', niveau: 'rouge' })} />
          <span>La pastille donne l'état du caniveau, le niveau du capteur ou la crue prévue de la rivière.</span>
        </li>
        <li className="flex items-center gap-2.5">
          <Symbole html={htmlTuile({ categorie: 'signalements', habillage: 'attente' })} />
          <span>Bord pointillé : signalement à valider. Bord plein : validé.</span>
        </li>
      </ul>
    </section>
  )
})

/* ------------------------------------------------------------------ */
/* Panneau                                                             */
/* ------------------------------------------------------------------ */

export type PropsPanneauControle = PropsCommunes & PropsCouches

/** Contenu du panneau de contrôle : colonne fixe sur grand écran, tiroir sur téléphone et tablette. */
export function PanneauControle(props: PropsPanneauControle) {
  const { zones, communeId, onCommune, ...couches } = props
  return (
    <div className="flex flex-col gap-5">
      <RechercheCommune zones={zones} communeId={communeId} onCommune={onCommune} />
      <hr />
      <ListeCouches {...couches} />
      <hr />
      <Legende />
    </div>
  )
}
