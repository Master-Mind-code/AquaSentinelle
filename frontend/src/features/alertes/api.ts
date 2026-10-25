import type { AlerteEnAttente } from '@/features/commandement/api'
import { api } from '@/lib/api'
import type { Niveau } from '@/lib/niveaux'

/**
 * Centre d'alertes. Contrat : GET /api/v1/op/alertes (modèle `CentreAlertes`).
 * Actions disponibles pour l'écran : GET /alertes/{id} (détail + envois),
 * POST /alertes/{id}/decision { decision: 'valider' | 'rejeter' } (voir API_CONSOLE.md).
 */
export type { AlerteEnAttente }

export type StatutAlerte = 'en_attente' | 'escaladee' | 'envoyee' | 'rejetee' | 'annulee'

export interface Alerte {
  id: number
  zone_id: string
  zone: string
  niveau: Niveau
  statut: StatutAlerte
  texte: string
  cree_le: string
  validee_par: string | null
  validee_le: string | null
  escaladee_le: string | null
  envoyee_le: string | null
  nb_destinataires: number | null
  latence_ms: number | null
  echecs: number
  bloques: number
}

export interface CentreAlertes {
  en_attente: AlerteEnAttente[]
  historique: Alerte[]
  latence: { moyenne_ms: number | null; max_ms: number | null; n: number }
}

export const lireCentreAlertes = (signal?: AbortSignal) => api.get<CentreAlertes>('/alertes', { signal })
