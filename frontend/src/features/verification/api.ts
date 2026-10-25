import { api } from '@/lib/api'

/**
 * Vérification photos & IA. Contrat : GET /api/v1/op/verifications (modèle `FileVerification`).
 * Décisions : POST /observations/{id}/decision, /signalements/{id}/decision, /releves/{id}/decision ;
 * état des modèles : GET /ia/etat (voir API_CONSOLE.md). Seuls les champs utilisés sont typés ici ;
 * compléter depuis /api/docs au besoin.
 */
export type Classe = 'propre' | 'partiel' | 'bouche'

export interface AvisIA {
  classe: Classe | null
  confiance: number | null
  modele: string | null
  obstruction_pct: number | null
  justification: string | null
  est_caniveau: boolean | null
  personne_visible: boolean | null
  analyse_le: string | null
}

export interface ObservationAVerifier {
  id: number
  point_id: string
  zone_id: string
  demo: boolean
  recu_le: string
  photo: string | null
  avis_relais: Classe | null
  classe: Classe | null
  motif: string | null
  pseudo: string | null
  fiabilite: number | null
  ia: AvisIA
}

export interface SignalementAVerifier {
  id: number
  type: string
  libelle: string
  description: string | null
  lat: number
  lon: number
  zone: string | null
  recu_le: string
  photo: string | null
}

export interface ReleveAVerifier {
  id: number
  zone_id: string
  zone: string
  jour: string
  pluie_mm: number
  recu_le: string
}

export interface FileVerification {
  observations: ObservationAVerifier[]
  signalements: SignalementAVerifier[]
  releves: ReleveAVerifier[]
  decisions_recentes: unknown[]
  relais: unknown[]
}

export const lireFileVerification = (signal?: AbortSignal) => api.get<FileVerification>('/verifications', { signal })
