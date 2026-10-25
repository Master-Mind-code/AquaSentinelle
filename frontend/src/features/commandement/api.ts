import { api } from '@/lib/api'
import type { Niveau } from '@/lib/niveaux'

/**
 * GET /api/v1/op/tableau-de-bord — modèle `TableauDeBord` (app/routes_api_op.py).
 * Alimente l'écran Centre de commandement ET la coquille (bandeau de vigilance, état capteurs,
 * notifications) : même clé de cache, donc une seule requête.
 * Dates : chaînes ISO 8601.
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
  pluie_24h_mm: number | null
  /** Explicabilité du score (seuils, lectures, facteurs). */
  entrees: Record<string, unknown> | null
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
  en_crue: boolean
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
  capteurs: { total: number; actifs: number; muets: number; en_alerte: number }
  rivieres: Riviere[]
}

export const lireTableauDeBord = (signal?: AbortSignal) => api.get<TableauDeBord>('/tableau-de-bord', { signal })
