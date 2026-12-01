import type { ReactNode } from 'react'
import { CircleMarker, Tooltip } from 'react-leaflet'
import { GRAVITE_NIVEAU, LIBELLE_NIVEAU, type Niveau, type NiveauOuInconnu } from '@/lib/niveaux'
import { CONTOUR_MARQUEUR, COULEUR_NIVEAU, RAYON_ZONE } from './constantes'

export interface ZoneCarte {
  id: string
  nom: string
  lat: number
  lon: number
  niveau: Niveau | null
}

export interface MarqueursZonesProps<Z extends ZoneCarte> {
  zones: Z[]
  /** Clic sur une pastille (ex. ouvrir le détail de la zone). */
  onClick?: (zone: Z) => void
  /** Complément affiché dans l'infobulle après « Nom : Niveau ». */
  detail?: (zone: Z) => ReactNode
  rayon?: Record<NiveauOuInconnu, number>
}

const niveauDe = (z: ZoneCarte): NiveauOuInconnu => z.niveau ?? 'inconnu'

/**
 * Une pastille par zone, à la couleur de son niveau ; nom et niveau en infobulle.
 * Les plus graves sont dessinées en dernier : jamais masquées par une pastille verte voisine.
 * Les pastilles Leaflet ne sont pas focalisables : l'appelant doit offrir un autre accès clavier au détail.
 */
export function MarqueursZones<Z extends ZoneCarte>({ zones, onClick, detail, rayon = RAYON_ZONE }: MarqueursZonesProps<Z>) {
  return (
    <>
      {zones
        .toSorted((a, b) => GRAVITE_NIVEAU[niveauDe(a)] - GRAVITE_NIVEAU[niveauDe(b)])
        .map((z) => {
          const niveau = niveauDe(z)
          return (
            <CircleMarker
              key={z.id}
              center={[z.lat, z.lon]}
              radius={rayon[niveau]}
              // Leaflet écrit ces couleurs en attributs SVG : constantes partagées de la carte (var() non fiable).
              pathOptions={{ color: CONTOUR_MARQUEUR, weight: 1.5, fillColor: COULEUR_NIVEAU[niveau], fillOpacity: 0.9 }}
              eventHandlers={onClick ? { click: () => onClick(z) } : undefined}
            >
              <Tooltip>
                <strong>{z.nom}</strong> : {LIBELLE_NIVEAU[niveau]}
                {detail?.(z)}
              </Tooltip>
            </CircleMarker>
          )
        })}
    </>
  )
}
