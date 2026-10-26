import { useCallback, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router'
import { NIVEAUX, type Niveau } from '@/lib/niveaux'
import type { StatutAlerte } from './api'
import { FILTRES_PAR_DEFAUT, LIBELLE_PERIODE, LIBELLE_STATUT, type Filtres, type Periode } from './modele'

/* ------------------------------------------------------------------ */
/* Filtres et sélection dans l'URL : lien partageable, retour arrière   */
/* ------------------------------------------------------------------ */

const estNiveau = (v: string | null): v is Niveau => v !== null && (NIVEAUX as readonly string[]).includes(v)
const estStatut = (v: string | null): v is StatutAlerte => v !== null && Object.hasOwn(LIBELLE_STATUT, v)
const estPeriode = (v: string | null): v is Periode => v !== null && Object.hasOwn(LIBELLE_PERIODE, v)

export function useEtatEcranAlertes() {
  const [params, setParams] = useSearchParams()

  const filtres: Filtres = {
    niveau: estNiveau(params.get('niveau')) ? (params.get('niveau') as Niveau) : FILTRES_PAR_DEFAUT.niveau,
    statut: estStatut(params.get('statut')) ? (params.get('statut') as StatutAlerte) : FILTRES_PAR_DEFAUT.statut,
    zone: params.get('zone') || FILTRES_PAR_DEFAUT.zone,
    periode: estPeriode(params.get('periode')) ? (params.get('periode') as Periode) : FILTRES_PAR_DEFAUT.periode,
  }
  const brut = Number(params.get('alerte'))
  const idChoisi = Number.isInteger(brut) && brut > 0 ? brut : null

  const changerFiltres = useCallback(
    (f: Filtres) =>
      setParams(
        (p) => {
          const n = new URLSearchParams(p)
          const poser = (cle: string, v: string, defaut: string) => (v === defaut ? n.delete(cle) : n.set(cle, v))
          poser('niveau', f.niveau, FILTRES_PAR_DEFAUT.niveau)
          poser('statut', f.statut, FILTRES_PAR_DEFAUT.statut)
          poser('zone', f.zone, FILTRES_PAR_DEFAUT.zone)
          poser('periode', f.periode, FILTRES_PAR_DEFAUT.periode)
          return n
        },
        { replace: true },
      ),
    [setParams],
  )

  /** Choisir une alerte crée une entrée d'historique : « retour » revient à la liste (téléphone). */
  const choisir = useCallback(
    (id: number | null) =>
      setParams((p) => {
        const n = new URLSearchParams(p)
        if (id === null) n.delete('alerte')
        else n.set('alerte', String(id))
        return n
      }),
    [setParams],
  )

  return { filtres, changerFiltres, idChoisi, choisir }
}

/* ------------------------------------------------------------------ */
/* Largeur d'écran (liste + détail côte à côte, ou détail en feuille)   */
/* ------------------------------------------------------------------ */

const REQUETE_LARGE = '(min-width: 64rem)' // lg de Tailwind

function abonner(rappel: () => void) {
  const mq = window.matchMedia(REQUETE_LARGE)
  mq.addEventListener('change', rappel)
  return () => mq.removeEventListener('change', rappel)
}

export function useEcranLarge(): boolean {
  return useSyncExternalStore(
    abonner,
    () => window.matchMedia(REQUETE_LARGE).matches,
    () => true,
  )
}
