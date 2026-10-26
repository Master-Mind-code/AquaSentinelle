import type { NiveauOuInconnu } from '@/lib/niveaux'
import { formaterNombre } from '@/lib/format'
import type { Capteur, Carte, Classe, DemandeAide, PointControle, Riviere, Zone } from './api'

/* ------------------------------------------------------------------ */
/* Couches                                                             */
/* ------------------------------------------------------------------ */

export type CleCouche = 'zones' | 'points' | 'capteurs' | 'rivieres' | 'lieux' | 'signalements' | 'aide'

export interface DefinitionCouche {
  cle: CleCouche
  libelle: string
  /** Ce que montre la couche, lu sous le libellé. */
  detail: string
}

/** Ordre d'affichage du panneau : ce qui demande une action humaine d'abord. */
export const COUCHES: DefinitionCouche[] = [
  { cle: 'zones', libelle: 'Zones surveillées', detail: 'Niveau de risque par commune' },
  { cle: 'aide', libelle: "Demandes d'aide", detail: 'Ouvertes, à relayer aux secours' },
  { cle: 'signalements', libelle: 'Signalements', detail: 'Citoyens, à valider ou validés' },
  { cle: 'points', libelle: 'Points de contrôle', detail: 'Caniveaux suivis par les relais' },
  { cle: 'capteurs', libelle: 'Capteurs', detail: 'Hauteur d’eau, capteurs actifs' },
  { cle: 'rivieres', libelle: 'Stations de rivière', detail: 'Débit prévu sur 7 jours' },
  { cle: 'lieux', libelle: 'Lieux sûrs', detail: 'Sites de regroupement actifs' },
]

export type CouchesActives = Record<CleCouche, boolean>

export const TOUTES_COUCHES: CouchesActives = {
  zones: true,
  points: true,
  capteurs: true,
  rivieres: true,
  lieux: true,
  signalements: true,
  aide: true,
}

/* ------------------------------------------------------------------ */
/* États des points de contrôle                                         */
/* ------------------------------------------------------------------ */

export type EtatPoint = Classe | 'inconnu'
export const ETATS_POINT: EtatPoint[] = ['bouche', 'partiel', 'propre', 'inconnu']

export const LIBELLE_ETAT_POINT: Record<EtatPoint, string> = {
  propre: 'Propre',
  partiel: 'Partiellement bouché',
  bouche: 'Bouché',
  inconnu: 'Sans donnée récente',
}

/** Un caniveau bouché aggrave le risque : même code couleur et même forme que les niveaux. */
export const NIVEAU_ETAT_POINT: Record<EtatPoint, NiveauOuInconnu> = {
  propre: 'vert',
  partiel: 'orange',
  bouche: 'rouge',
  inconnu: 'inconnu',
}

export type EtatsPointActifs = Record<EtatPoint, boolean>
export const TOUS_ETATS_POINT: EtatsPointActifs = { propre: true, partiel: true, bouche: true, inconnu: true }

/** Comme l'ancienne carte : observation périmée ou absente = sans donnée (jamais affiché comme propre). */
export function etatPoint(p: PointControle): EtatPoint {
  return p.perime || !p.classe ? 'inconnu' : p.classe
}

/* ------------------------------------------------------------------ */
/* Niveaux dérivés (règles reprises de l'ancienne carte opérateur)      */
/* ------------------------------------------------------------------ */

export const niveauZone = (z: Zone): NiveauOuInconnu => z.niveau ?? 'inconnu'

/** Capteur muet : la dernière mesure n'est plus fiable, niveau indéterminé. */
export const niveauCapteur = (c: Capteur): NiveauOuInconnu => (c.muet || !c.niveau ? 'inconnu' : c.niveau)

/** Pic prévu sur 7 jours comparé à la crue annuelle (orange) et à la crue de 5 ans (rouge). */
export function niveauRiviere(r: Riviere): NiveauOuInconnu {
  if (r.pic_prevu === null || r.seuil_orange === null) return 'inconnu'
  if (r.seuil_rouge !== null && r.pic_prevu >= r.seuil_rouge) return 'rouge'
  return r.pic_prevu >= r.seuil_orange ? 'orange' : 'vert'
}

/** Rayon du cercle d'une zone sans contour : une commune d'Abidjan est bien plus petite qu'une ville de l'intérieur. */
export const rayonZone = (z: Zone) => (z.region === "District d'Abidjan" ? 1800 : 7000)

/** Valeur retenue par le score, avec son unité et sa nature (observée ou prévue). */
export function valeurZone(z: Zone): string | null {
  if (z.pluie_24h_mm === null) return null
  const n = formaterNombre(z.pluie_24h_mm)
  if (z.unite === 'm³/s') return `${n}\u00a0m³/s de débit prévu`
  if (z.unite === 'cm') return `${n}\u00a0cm mesurés par capteur`
  return `${n}\u00a0mm de pluie ${z.source === 'prevision_max' ? 'prévus' : 'observés'} sur 24 h`
}

/* ------------------------------------------------------------------ */
/* Sélection                                                           */
/* ------------------------------------------------------------------ */

export type Selection =
  | { type: 'zone'; id: string }
  | { type: 'point'; id: string }
  | { type: 'capteur'; id: string }
  | { type: 'riviere'; id: string }
  | { type: 'lieu'; id: number }
  | { type: 'signalement'; id: number }
  | { type: 'aide'; id: number }

export type TypeSelection = Selection['type']
export type Selectionner = (selection: Selection) => void

export const idRiviere = (r: Riviere) => `${r.zone_id}:${r.nom}`
export const cleSelection = (s: Selection) => `${s.type}:${s.id}`

/** Relit une sélection écrite dans l'URL (`?objet=point:ABO-001`) ; tout texte inattendu est ignoré. */
export function lireSelection(brut: string | null): Selection | null {
  if (!brut) return null
  const i = brut.indexOf(':')
  if (i <= 0) return null
  const type = brut.slice(0, i)
  const id = brut.slice(i + 1)
  if (!id) return null
  switch (type) {
    case 'zone':
    case 'point':
    case 'capteur':
    case 'riviere':
      return { type, id }
    case 'lieu':
    case 'signalement':
    case 'aide': {
      const n = Number(id)
      return Number.isInteger(n) && n > 0 ? { type, id: n } : null
    }
    default:
      return null
  }
}

/* ------------------------------------------------------------------ */
/* Filtre par commune                                                  */
/* ------------------------------------------------------------------ */

export type DemandeGeo = DemandeAide & { lat: number; lon: number }

export interface DonneesCarte extends Omit<Carte, 'demandes_aide'> {
  demandes_aide: DemandeGeo[]
}

const estGeolocalisee = (d: DemandeAide): d is DemandeGeo => d.lat !== null && d.lon !== null

/**
 * Restreint toutes les couches à une commune. Les objets portent tantôt l'identifiant de la zone
 * (points, capteurs, rivières, lieux), tantôt son nom seulement (signalements, demandes d'aide).
 */
export function filtrerParCommune(carte: Carte, zone: Zone | null): DonneesCarte {
  const demandes = carte.demandes_aide.filter(estGeolocalisee)
  if (!zone) return { ...carte, demandes_aide: demandes }
  const dansZone = (o: { zone_id: string | null }) => o.zone_id === zone.id
  const memeNom = (o: { zone: string | null }) => o.zone === zone.nom
  return {
    zones: carte.zones.filter((z) => z.id === zone.id),
    contours: carte.contours.filter((c) => c.zone_id === zone.id),
    points: carte.points.filter(dansZone),
    capteurs: carte.capteurs.filter(dansZone),
    rivieres: carte.rivieres.filter(dansZone),
    lieux: carte.lieux.filter(dansZone),
    signalements: carte.signalements.filter(memeNom),
    demandes_aide: demandes.filter(memeNom),
  }
}

/** Comparaison de recherche insensible à la casse et aux accents (« Attecoube » trouve « Attécoubé »). */
export function normaliser(texte: string) {
  return texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** Échappe un texte destiné au HTML d'une icône Leaflet (DivIcon). */
export function echapperHtml(texte: string) {
  return texte.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

/** Libellés lisibles des valeurs brutes de l'API. */
export const LIBELLE_STATUT_AIDE: Record<DemandeAide['statut'], string> = {
  recue: 'Reçue, à relayer',
  transmise: 'Transmise aux secours',
  traitee: 'Traitée',
  close: 'Close',
}

export const LIBELLE_STATUT_SIGNALEMENT = {
  a_valider: 'À valider',
  valide: 'Validé',
} as const

/** Repris de TYPES_LIEUX (app/routes_terrain.py) : l'API ne renvoie que la clé. */
const TYPES_LIEUX: Record<string, string> = {
  regroupement: 'Site de regroupement',
  ecole: 'École',
  mairie: 'Mairie',
  sante: 'Centre de santé',
  lieu_de_culte: 'Lieu de culte',
  autre: 'Autre',
}

export const libelleTypeLieu = (type: string) => TYPES_LIEUX[type] ?? type
