import type { Niveau } from '@/lib/niveaux'
import type { Lecture } from '@/features/commandement/api'
import type { Alerte, AlerteEnAttente, CentreAlertes, Entrees, StatutAlerte, StatutEnvoi } from './api'

/* ------------------------------------------------------------------ */
/* Libellés (repris de STATUTS et LECTURES dans app/web.py)            */
/* ------------------------------------------------------------------ */

export const LIBELLE_STATUT: Record<StatutAlerte, string> = {
  en_attente: 'En attente',
  escaladee: 'Escaladée',
  envoyee: 'Envoyée',
  rejetee: 'Rejetée',
  annulee: 'Annulée (pluie retombée)',
}

export const LIBELLE_STATUT_ENVOI: Record<StatutEnvoi, string> = {
  ok: 'Livré',
  echec: 'Échec',
  bloque_doublon: 'Bloqué (doublon)',
  bloque_plafond: 'Bloqué (plafond du jour)',
}

const LIBELLE_CANAL: Record<string, string> = {
  sms: 'SMS',
  telegram: 'Telegram',
  telegram_canal: 'Canal Telegram de la zone',
  whatsapp: 'WhatsApp',
  voix: 'Appel vocal',
  console: 'Console',
}
export const libelleCanal = (canal: string) => LIBELLE_CANAL[canal] ?? canal

export const LIBELLE_LECTURE: Record<Lecture, string> = {
  observee: 'Pluie observée',
  prevision: 'Pluie prévue',
  debit: 'Débit de fleuve prévu',
  capteur: 'Hauteur d’eau mesurée par capteur',
}
/** Unité de la valeur retenue (`pluie_24h_mm`) selon la lecture qui a fixé le niveau. */
export const UNITE_LECTURE: Record<Lecture, string> = { observee: 'mm', prevision: 'mm', debit: 'm³/s', capteur: 'cm' }

/** Statuts qui attendent encore une décision humaine. */
export const STATUTS_OUVERTS: ReadonlySet<StatutAlerte> = new Set(['en_attente', 'escaladee'])

/* ------------------------------------------------------------------ */
/* Escalade (DEC-10)                                                    */
/* ------------------------------------------------------------------ */

export interface EtatEscalade {
  /** Temps écoulé depuis la création (ms). */
  ecoule: number
  /** Temps restant avant l'échéance d'escalade (ms, négatif si dépassée) ; null si déjà escaladée. */
  restant: number | null
  /** Part du délai consommée, bornée à [0, 1]. */
  part: number
}

/**
 * État du compte à rebours, fondé sur `escalade_prevue_le` fourni par l'API (cree_le + escalade_minutes).
 * `escalade_prevue_le` null : l'alerte est déjà escaladée. Une fois l'échéance passée, l'escalade
 * effective n'a lieu qu'au passage suivant du planificateur.
 */
export function etatEscalade(creeLe: string, escaladePrevueLe: string | null, maintenant: number): EtatEscalade {
  const cree = Date.parse(creeLe)
  const ecoule = Math.max(0, maintenant - cree)
  if (!escaladePrevueLe) return { ecoule, restant: null, part: 1 }
  const echeance = Date.parse(escaladePrevueLe)
  const total = Math.max(1, echeance - cree)
  return { ecoule, restant: echeance - maintenant, part: Math.min(1, ecoule / total) }
}

/* ------------------------------------------------------------------ */
/* Explicabilité (`Entrees`, typé par l'API ; toutes les clés optionnelles) */
/* ------------------------------------------------------------------ */

const LECTURES: readonly string[] = ['observee', 'prevision', 'debit', 'capteur']

/** Lecture retenue, si elle fait partie des valeurs connues (chaîne libre côté API). */
export function lectureRetenue(e: Entrees | null | undefined): Lecture | null {
  const l = e?.lecture_retenue
  return l && LECTURES.includes(l) ? (l as Lecture) : null
}

/** Libellé de la lecture retenue, ou null si absente ou inconnue. */
export function libelleLectureRetenue(e: Entrees | null | undefined): string | null {
  const l = lectureRetenue(e)
  return l ? LIBELLE_LECTURE[l] : null
}

/* ------------------------------------------------------------------ */
/* Ligne unifiée (file d'attente + historique)                          */
/* ------------------------------------------------------------------ */

export interface LigneAlerte {
  id: number
  zone_id: string
  zone: string
  niveau: Niveau
  statut: StatutAlerte
  texte: string
  cree_le: string
  escaladee_le: string | null
  /** Échéance d'escalade (alerte en attente) ; null une fois escaladée ou pour l'historique. */
  escalade_prevue_le: string | null
  /** Présent seulement pour une alerte encore en attente (l'API ne le renvoie pas pour l'historique). */
  pluie_24h_mm: number | null
  /** Explication du score : fournie par la liste pour une alerte en attente, par le détail sinon. */
  entrees: Entrees | null
  /** Présent seulement pour une alerte traitée. */
  traitee: Alerte | null
}

const depuisAttente = (a: AlerteEnAttente): LigneAlerte => ({
  id: a.id,
  zone_id: a.zone_id,
  zone: a.zone,
  niveau: a.niveau,
  statut: a.statut,
  texte: a.texte,
  cree_le: a.cree_le,
  escaladee_le: a.escaladee_le,
  escalade_prevue_le: a.escalade_prevue_le,
  pluie_24h_mm: a.pluie_24h_mm,
  entrees: a.entrees,
  traitee: null,
})

const depuisHistorique = (a: Alerte): LigneAlerte => ({
  id: a.id,
  zone_id: a.zone_id,
  zone: a.zone,
  niveau: a.niveau,
  statut: a.statut,
  texte: a.texte,
  cree_le: a.cree_le,
  escaladee_le: a.escaladee_le,
  escalade_prevue_le: null,
  pluie_24h_mm: null,
  entrees: null,
  traitee: a,
})

/** File d'attente d'abord (les plus anciennes en tête : elles approchent de l'escalade), puis l'historique. */
export function lignesDuCentre(c: CentreAlertes): LigneAlerte[] {
  return [...c.en_attente.map(depuisAttente), ...c.historique.map(depuisHistorique)]
}

/* ------------------------------------------------------------------ */
/* Filtres                                                              */
/* ------------------------------------------------------------------ */

export type Periode = '24h' | '7j' | '30j' | 'tout'
export const LIBELLE_PERIODE: Record<Periode, string> = {
  '24h': 'Dernières 24 h',
  '7j': '7 derniers jours',
  '30j': '30 derniers jours',
  tout: 'Toute la période',
}
const DUREE_PERIODE: Record<Exclude<Periode, 'tout'>, number> = {
  '24h': 86_400_000,
  '7j': 7 * 86_400_000,
  '30j': 30 * 86_400_000,
}

export interface Filtres {
  niveau: Niveau | 'tous'
  statut: StatutAlerte | 'tous'
  zone: string // zone_id ou 'toutes'
  periode: Periode
}

export const FILTRES_PAR_DEFAUT: Filtres = { niveau: 'tous', statut: 'tous', zone: 'toutes', periode: 'tout' }

export function filtrer(lignes: LigneAlerte[], f: Filtres, maintenant: number): LigneAlerte[] {
  const depuis = f.periode === 'tout' ? null : maintenant - DUREE_PERIODE[f.periode]
  return lignes.filter(
    (l) =>
      (f.niveau === 'tous' || l.niveau === f.niveau) &&
      (f.statut === 'tous' || l.statut === f.statut) &&
      (f.zone === 'toutes' || l.zone_id === f.zone) &&
      (depuis === null || new Date(l.cree_le).getTime() >= depuis),
  )
}

export const nbFiltresActifs = (f: Filtres) =>
  Number(f.niveau !== 'tous') + Number(f.statut !== 'tous') + Number(f.zone !== 'toutes') + Number(f.periode !== 'tout')
