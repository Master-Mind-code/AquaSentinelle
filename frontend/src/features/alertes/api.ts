import type { AlerteEnAttente } from '@/features/commandement/api'
import { api } from '@/lib/api'
import type { Niveau } from '@/lib/niveaux'

/**
 * Centre d'alertes. Types recopiés des modèles Pydantic de app/routes_api_op.py (ils font foi) :
 * - GET  /alertes                  → `CentreAlertes`
 * - GET  /alertes/{id}             → `DetailAlerte` (alerte + envois)
 * - POST /alertes/{id}/decision    → `ResultatAlerte` (404 inconnue, 409 déjà traitée)
 * - GET  /abonnes                  → `StatAbonnes[]` (effectifs par zone et canal, aucun contact)
 * Dates : chaînes ISO 8601 (UTC).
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
  /** Envois réussis (statut « ok »). */
  nb_destinataires: number | null
  /** Du calcul du score à la fin de la diffusion. */
  latence_ms: number | null
  echecs: number
  bloques: number
}

export interface CentreAlertes {
  /** Rouges en attente de validation humaine (DEC-10), les plus anciennes d'abord. */
  en_attente: AlerteEnAttente[]
  /** 100 dernières alertes traitées. */
  historique: Alerte[]
  /** Alertes automatiques seulement (sans validation humaine). */
  latence: { moyenne_ms: number | null; max_ms: number | null; n: number }
}

export type StatutEnvoi = 'ok' | 'echec' | 'bloque_doublon' | 'bloque_plafond'

export interface Envoi {
  id: number
  /** null pour le canal public de la zone (« telegram_canal »). */
  abonne_id: number | null
  canal: string
  statut: StatutEnvoi
  detail: string | null
  le: string
}

export interface DetailAlerte {
  alerte: Alerte
  envois: Envoi[]
}

export type Decision = 'valider' | 'rejeter'

export interface Diffusion {
  ok: number
  echec: number
  bloque_doublon: number
  bloque_plafond: number
}

export interface ResultatAlerte {
  alerte: Alerte
  /** Bilan des envois, seulement après une validation. */
  diffusion: Diffusion | null
}

export interface StatAbonnes {
  /** Nom de la zone (pas l'identifiant). */
  zone: string
  canal: string
  actifs: number
  desabonnes: number
}

export const lireCentreAlertes = (signal?: AbortSignal) => api.get<CentreAlertes>('/alertes', { signal })

export const lireDetailAlerte = (id: number, signal?: AbortSignal) =>
  api.get<DetailAlerte>(`/alertes/${id}`, { signal })

/**
 * Valider diffuse les SMS de façon synchrone dans la requête : elle peut dépasser le délai par défaut (20 s).
 * 90 s laissent la diffusion aboutir sans laisser l'opérateur dans l'incertitude indéfiniment.
 */
const DELAI_DECISION_MS = 90_000

export const deciderAlerte = (id: number, decision: Decision) =>
  api.post<ResultatAlerte>(`/alertes/${id}/decision`, { decision }, { delaiMs: DELAI_DECISION_MS })

export const lireStatsAbonnes = (signal?: AbortSignal) => api.get<StatAbonnes[]>('/abonnes', { signal })
