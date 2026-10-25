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
