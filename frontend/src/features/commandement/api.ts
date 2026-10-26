import { api } from '@/lib/api'
import type { Niveau, NiveauOuInconnu } from '@/lib/niveaux'

/**
 * Centre de commandement. Types recopiés des modèles Pydantic de `app/routes_api_op.py`
 * (font foi sur docs/06-CONCEPTION/API_CONSOLE.md). Dates : chaînes ISO 8601 (UTC) ; jours : `AAAA-MM-JJ`.
 *
 * GET /tableau-de-bord alimente l'écran ET la coquille (bandeau de vigilance, état capteurs,
 * notifications) : même clé de cache, donc une seule requête par minute.
 */
export interface Zone {
  id: string
  nom: string
  region: string | null
  type: string | null
  lat: number
  lon: number
  /** Niveau annoncé, à défaut le dernier niveau calculé. */
  niveau: Niveau | null
  niveau_annonce: Niveau | null
  niveau_calcule: Niveau | null
  /** Valeur retenue par le score (pluie, débit ou hauteur : voir `unite`). */
  pluie_24h_mm: number | null
  source: string | null
  unite: string
  calcule_le: string | null
}

export interface Compteurs {
  alertes: number
  signalements: number
  aide: number
}

export interface AlerteEnAttente {
  id: number
  zone_id: string
  zone: string
  niveau: Niveau
  statut: 'en_attente' | 'escaladee'
  texte: string
  cree_le: string
  escaladee_le: string | null
  /** cree_le + escalade_minutes tant que l'alerte est « en_attente » ; null une fois escaladée. */
  escalade_prevue_le: string | null
  pluie_24h_mm: number | null
  /** Explicabilité du score (seuils, lectures, facteurs). */
  entrees: Entrees | null
}

/* ---------------------------------------------------------------- */
/* Explicabilité d'un score — modèle `Entrees` (tout est optionnel)   */
/* ---------------------------------------------------------------- */

export interface SeuilsNiveau {
  orange?: number | null
  rouge?: number | null
}

export interface EntreeCrue {
  riviere?: string | null
  debit_max_m3s?: number | null
  jour_pic?: string | null
  seuil_orange?: number | null
  seuil_rouge?: number | null
}

export interface EntreeCapteur {
  id: string
  /** null si le capteur a été supprimé depuis. */
  nom: string | null
  /** Hauteur d'eau retenue par le score. */
  niveau_cm: number | null
  /** Seuils ACTUELS du capteur (ceux du moment du calcul ne figurent que dans `facteurs`). */
  seuil_orange_cm: number | null
  seuil_rouge_cm: number | null
}

export interface EntreePrevision {
  pluie_prevue_mm: number
  /** Maximum des modèles de prévision (modèle et jour non stockés). */
  source: 'prevision_max'
  seuils: SeuilsNiveau | null
}

export type Lecture = 'observee' | 'prevision' | 'debit' | 'capteur'

export interface Entrees {
  /** observee | prevision | debit | capteur (chaîne libre côté API). */
  lecture_retenue?: string | null
  /** chirps_max, pluviometre, simulation, prevision_max, glofas ou identifiant de capteur. */
  source?: string | null
  /** Valeur comparée aux seuils (score_risque.pluie_24h_mm). */
  valeur_retenue?: number | null
  unite?: string | null
  pluie_observee_mm?: number | null
  source_observee?: string | null
  pluie_prevue_mm?: number | null
  part_caniveaux_bouches?: number | null
  points_a_statut_frais?: number | null
  seuils_observes?: SeuilsNiveau | null
  seuils_prevision?: SeuilsNiveau | null
  seuils_transposes?: boolean | null
  facteurs?: string[]
  crue?: EntreeCrue | null
  /** Seulement si lecture_retenue = capteur. */
  capteur?: EntreeCapteur | null
  /** Dès qu'une pluie prévue est connue. */
  prevision?: EntreePrevision | null
}

export interface ZoneACurer {
  zone_id: string
  nom: string
  prevu_mm: number
  points: string[]
  depuis: string | null
}

export interface Riviere {
  zone_id: string
  nom: string
  ville: string
  lat: number
  lon: number
  seuil_orange: number | null
  seuil_rouge: number | null
  /** Débit maximal prévu sur 7 jours (m³/s). */
  pic_prevu: number | null
  /** Jour du débit maximal prévu (AAAA-MM-JJ). */
  jour_pic: string | null
  en_crue: boolean
  /** Pic prévu comparé aux seuils (rouge ≥ crue de 5 ans, orange ≥ crue annuelle) ; « inconnu » sans prévision ou sans seuil orange. */
  niveau: NiveauOuInconnu
}

export interface ResumeCapteurs {
  total: number
  actifs: number
  muets: number
  en_alerte: number
}

export interface TableauDeBord {
  zones: Zone[]
  repartition: Record<Niveau, number>
  compteurs: Compteurs
  alertes_en_attente: AlerteEnAttente[]
  a_curer: ZoneACurer[]
  derniere_collecte: string | null
  crues_prevues: number
  points_suivis: { a_jour: number; total: number }
  capteurs: ResumeCapteurs
  rivieres: Riviere[]
  /** Période du cycle collecte → score → alertes (minutes). */
  planificateur_minutes: number
  planificateur_actif: boolean
}

/** GET /capteurs — modèle `Capteur` (jamais la clé d'API). */
export interface Capteur {
  id: string
  nom: string
  zone_id: string
  zone: string
  lat: number
  lon: number
  seuil_orange_cm: number
  seuil_rouge_cm: number
  simule: boolean
  actif: boolean
  /** Aucun signal depuis plus d'une heure. */
  muet: boolean
  dernier_signal: string | null
  niveau_cm: number | null
  mesure_le: string | null
  batterie_v: number | null
  /** Dernière mesure comparée aux seuils du capteur. */
  niveau: Niveau | null
}

/** Un score calculé (modèle `Score`). */
export interface Score {
  id: number
  niveau: Niveau
  pluie_24h_mm: number
  source: string
  unite: string
  calcule_le: string
  version_regles: string
  entrees: Record<string, unknown>
}

export interface PluieJour {
  jour: string
  mm: number
}

export interface DebitJour {
  jour: string
  debit_m3s: number
}

export interface SeuilsRiviere {
  nom: string
  seuil_orange: number | null
  seuil_rouge: number | null
}

/** GET /zones/{id}/scores — 60 derniers scores (du plus récent au plus ancien), pluie par source et débits prévus sur 45 j. */
export interface ScoresZone {
  zone_id: string
  historique: Score[]
  pluie: Record<string, PluieJour[]>
  riviere: SeuilsRiviere | null
  debits: DebitJour[]
}

export const lireTableauDeBord = (signal?: AbortSignal) => api.get<TableauDeBord>('/tableau-de-bord', { signal })

export const lireCapteurs = (signal?: AbortSignal) => api.get<Capteur[]>('/capteurs', { signal })

export const lireScoresZone = (zoneId: string, signal?: AbortSignal) =>
  api.get<ScoresZone>(`/zones/${encodeURIComponent(zoneId)}/scores`, { signal })
