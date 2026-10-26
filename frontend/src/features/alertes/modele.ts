import { formaterNombre } from '@/lib/format'
import type { Niveau } from '@/lib/niveaux'
import type { Alerte, AlerteEnAttente, CentreAlertes, StatutAlerte, StatutEnvoi } from './api'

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

const LIBELLE_SOURCE: Record<string, string> = {
  chirps_max: 'CHIRPS (satellite)',
  pluviometre: 'Pluviomètre relais',
  simulation: 'Simulation',
  imerg_early: 'IMERG (satellite)',
  prevision_max: 'Prévision (max. des modèles)',
  glofas: 'GloFAS (débit prévu)',
}
export const libelleSource = (source: string) => LIBELLE_SOURCE[source] ?? source

export type Lecture = 'observee' | 'prevision' | 'debit' | 'capteur'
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

/**
 * Délai avant escalade : ESCALADE_MINUTES côté serveur (app/settings.py, 15 par défaut).
 * L'API ne l'expose pas : valeur par défaut recopiée ici (voir rapport, besoin API).
 */
export const ESCALADE_MINUTES = 15
const ESCALADE_MS = ESCALADE_MINUTES * 60_000

export interface EtatEscalade {
  /** Temps écoulé depuis la création (ms). */
  ecoule: number
  /** Temps restant avant l'escalade (ms, négatif si dépassé). */
  restant: number
  /** Part du délai consommée, bornée à [0, 1]. */
  part: number
}

export function etatEscalade(creeLe: string, maintenant: number): EtatEscalade {
  const ecoule = Math.max(0, maintenant - new Date(creeLe).getTime())
  const restant = ESCALADE_MS - ecoule
  return { ecoule, restant, part: Math.min(1, ecoule / ESCALADE_MS) }
}

/** 492 000 → « 8 min 12 s » ; 3 900 000 → « 1 h 05 min ». */
export function formaterDuree(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}${INSECABLE}h ${String(m).padStart(2, '0')}${INSECABLE}min`
  if (m > 0) return `${m}${INSECABLE}min ${String(sec).padStart(2, '0')}${INSECABLE}s`
  return `${sec}${INSECABLE}s`
}

/** Espace insécable entre un nombre et son unité (jamais coupés en fin de ligne). */
export const INSECABLE = ' '

/** Durée technique (latence, délai d'envoi) : 98 → « 98 ms », 3108 → « 3,1 s ». Comme duree() de app/web.py. */
export function formaterLatence(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${Math.round(ms)}${INSECABLE}ms`
  const s = ms / 1000
  if (s < 60) return `${formaterNombre(s)}${INSECABLE}s`
  if (s < 3600) return `${Math.round(s / 60)}${INSECABLE}min`
  return `${formaterNombre(s / 3600)}${INSECABLE}h`
}

/* ------------------------------------------------------------------ */
/* Explicabilité : lecture prudente de `entrees` (dict libre côté API)  */
/* ------------------------------------------------------------------ */

export interface Seuils {
  orange: number | null
  rouge: number | null
}

export interface Crue {
  riviere: string | null
  debit_max_m3s: number | null
  jour_pic: string | null
  seuil_orange: number | null
  seuil_rouge: number | null
}

export interface Entrees {
  lecture_retenue: Lecture | null
  facteurs: string[]
  pluie_observee_mm: number | null
  source_observee: string | null
  pluie_prevue_mm: number | null
  seuils_observes: Seuils | null
  seuils_prevision: Seuils | null
  seuils_transposes: boolean
  part_caniveaux_bouches: number | null
  points_a_statut_frais: number | null
  crue: Crue | null
}

const objet = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const chaine = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const seuils = (v: unknown): Seuils | null => {
  const o = objet(v)
  return o ? { orange: nombre(o.orange), rouge: nombre(o.rouge) } : null
}
const LECTURES: readonly string[] = ['observee', 'prevision', 'debit', 'capteur']

/** `entrees` est un dict JSON non typé par l'API : on ne garde que ce qui a la forme attendue. */
export function lireEntrees(brut: Record<string, unknown> | null | undefined): Entrees | null {
  const e = objet(brut)
  if (!e) return null
  const lecture = chaine(e.lecture_retenue)
  const crue = objet(e.crue)
  return {
    lecture_retenue: lecture && LECTURES.includes(lecture) ? (lecture as Lecture) : null,
    facteurs: Array.isArray(e.facteurs) ? e.facteurs.filter((f): f is string => typeof f === 'string') : [],
    pluie_observee_mm: nombre(e.pluie_observee_mm),
    source_observee: chaine(e.source_observee),
    pluie_prevue_mm: nombre(e.pluie_prevue_mm),
    seuils_observes: seuils(e.seuils_observes),
    seuils_prevision: seuils(e.seuils_prevision),
    seuils_transposes: e.seuils_transposes === true,
    part_caniveaux_bouches: nombre(e.part_caniveaux_bouches),
    points_a_statut_frais: nombre(e.points_a_statut_frais),
    crue: crue
      ? {
          riviere: chaine(crue.riviere),
          debit_max_m3s: nombre(crue.debit_max_m3s),
          jour_pic: chaine(crue.jour_pic),
          seuil_orange: nombre(crue.seuil_orange),
          seuil_rouge: nombre(crue.seuil_rouge),
        }
      : null,
  }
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
  /** Présent seulement pour une alerte encore en attente (l'API ne le renvoie pas pour l'historique). */
  pluie_24h_mm: number | null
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
  pluie_24h_mm: a.pluie_24h_mm,
  entrees: lireEntrees(a.entrees),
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
