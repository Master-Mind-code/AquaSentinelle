import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet'
import type { NiveauOuInconnu } from '@/lib/niveaux'

/** Centre du District autonome d'Abidjan (Plateau / lagune Ébrié). */
export const CENTRE_ABIDJAN: LatLngTuple = [5.345, -4.024]
/** Emprise utile du Grand Abidjan (Anyama au nord, Port-Bouët au sud, Songon à l'ouest, Bingerville à l'est). */
export const EMPRISE_GRAND_ABIDJAN: LatLngBoundsExpression = [
  [5.18, -4.25],
  [5.58, -3.78],
]

/**
 * Couleurs des champs pleins (--niveau-*), identiques dans les deux thèmes.
 * En dur car Leaflet les écrit en attributs SVG, où var() n'est pas fiable.
 */
export const COULEUR_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: '#22c55e',
  orange: '#f77f00',
  rouge: '#c62828',
  inconnu: '#64748b',
}

/** Contour des pastilles de zone (encre du thème clair) : détache la pastille du fond de carte dans les deux thèmes. */
export const CONTOUR_MARQUEUR = '#0b1120'

/** Rayon des pastilles de zone (px) : plus le niveau est grave, plus la pastille est grande. */
export const RAYON_ZONE: Record<NiveauOuInconnu, number> = { rouge: 12, orange: 10, vert: 8, inconnu: 8 }
