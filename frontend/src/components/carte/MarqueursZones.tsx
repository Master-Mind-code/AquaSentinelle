import { CircleMarker, Tooltip } from 'react-leaflet'
import { LIBELLE_NIVEAU, type Niveau, type NiveauOuInconnu } from '@/lib/niveaux'
import { COULEUR_NIVEAU } from './constantes'

export interface ZoneCarte {
  id: string
  nom: string
  lat: number
  lon: number
  niveau: Niveau | null
}

/** Une pastille par zone, à la couleur de son niveau ; nom et niveau en infobulle. */
export function MarqueursZones({ zones }: { zones: ZoneCarte[] }) {
  return (
    <>
      {zones.map((z) => {
        const niveau: NiveauOuInconnu = z.niveau ?? 'inconnu'
        return (
          <CircleMarker
            key={z.id}
            center={[z.lat, z.lon]}
            radius={niveau === 'rouge' ? 11 : 9}
            pathOptions={{ color: '#0b1120', weight: 1.5, fillColor: COULEUR_NIVEAU[niveau], fillOpacity: 0.9 }}
          >
            <Tooltip>
              {z.nom} : {LIBELLE_NIVEAU[niveau]}
            </Tooltip>
          </CircleMarker>
        )
      })}
    </>
  )
}
