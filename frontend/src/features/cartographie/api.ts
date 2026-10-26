import type { MultiPolygon, Polygon } from 'geojson'
import type { Riviere, Zone } from '@/features/commandement/api'
import { api } from '@/lib/api'
import type { Niveau } from '@/lib/niveaux'

/**
 * Cartographie du risque. Contrat : GET /api/v1/op/carte (modèle `Carte` de app/routes_api_op.py),
 * toutes les couches en un appel. Types recopiés des modèles Pydantic : les tenir alignés.
 * Dates : chaînes ISO 8601 (UTC). Coordonnées : WGS 84, degrés.
 */
export type { Riviere, Zone }

/** État d'un caniveau, tel que relevé par les relais puis validé. */
export type Classe = 'propre' | 'partiel' | 'bouche'

export interface PointControle {
  point_id: string
  zone_id: string
  lat: number
  lon: number
  description: string | null
  classe: Classe | null
  recu_le: string | null
  /** Dernière observation validée trop ancienne (plus de 30 jours). */
  perime: boolean
  demo: boolean
  /** URL de la dernière photo validée (session opérateur requise). */
  photo: string | null
}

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

export interface LieuSur {
  id: number
  nom: string
  type: string
  zone_id: string | null
  zone: string | null
  lat: number
  lon: number
  capacite: number | null
  description: string | null
  actif: boolean
  demo: boolean
}

export interface SignalementCarte {
  id: number
  type: string
  libelle: string
  description: string | null
  lat: number
  lon: number
  statut: 'a_valider' | 'valide'
  zone: string | null
  recu_le: string
  expire_le: string
  photo: string | null
}

export interface DemandeAide {
  id: number
  situation: string
  libelle: string
  statut: 'recue' | 'transmise' | 'traitee' | 'close'
  nb_personnes: number | null
  description: string | null
  lieu_texte: string | null
  lat: number | null
  lon: number | null
  precision_m: number | null
  zone: string | null
  recu_le: string
  maj_le: string
  traite_par: string | null
  note: string | null
}

/** Contour d'une zone : `geojson` est un MultiPolygon GeoJSON (vide tant que zone.contour n'est pas renseigné). */
export interface ContourZone {
  zone_id: string
  geojson: MultiPolygon | Polygon
}

export interface Carte {
  zones: Zone[]
  contours: ContourZone[]
  points: PointControle[]
  /** Capteurs actifs seulement. */
  capteurs: Capteur[]
  rivieres: Riviere[]
  /** Lieux sûrs actifs seulement. */
  lieux: LieuSur[]
  /** Signalements non expirés, à valider ou validés. */
  signalements: SignalementCarte[]
  /** Demandes ouvertes (reçues ou transmises) géolocalisées. */
  demandes_aide: DemandeAide[]
  /** Inondations documentées, par identifiant de zone ; seules les zones qui ont un historique y figurent. */
  historique: Record<string, HistoriqueInondations>
}

export interface EvenementInondation {
  /** Jour (AAAA-MM-JJ). */
  date: string
  note: string
}

export interface HistoriqueInondations {
  nombre: number
  /** Jour de la dernière inondation documentée (AAAA-MM-JJ). */
  derniere: string
  /** 5 dernières inondations documentées, de la plus ancienne à la plus récente. */
  liste: EvenementInondation[]
}

export const lireCarte = (signal?: AbortSignal) => api.get<Carte>('/carte', { signal })

/** Conservé pour compatibilité : liste simple des zones. */
export const lireZones = (signal?: AbortSignal) => api.get<Zone[]>('/zones', { signal })
