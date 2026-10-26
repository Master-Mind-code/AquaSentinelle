import { Circle, HelpCircle, Octagon, Triangle, type LucideIcon } from 'lucide-react'
import { memo } from 'react'
import { CircleMarker, Tooltip } from 'react-leaflet'
import { CarteBase } from '@/components/carte/CarteBase'
import { COULEUR_NIVEAU } from '@/components/carte/constantes'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import type { Zone } from '../api'
import { formaterValeur, niveauOuInconnu } from '../outils'

const FORME: Record<NiveauOuInconnu, LucideIcon> = { rouge: Octagon, orange: Triangle, vert: Circle, inconnu: HelpCircle }
const ENCRE: Record<NiveauOuInconnu, string> = {
  rouge: 'text-niveau-rouge',
  orange: 'text-niveau-orange',
  vert: 'text-niveau-vert',
  inconnu: 'text-niveau-gris',
}
const ORDRE: NiveauOuInconnu[] = ['rouge', 'orange', 'vert', 'inconnu']

export interface CarteZonesProps {
  zones: Zone[]
  onOuvrir: (zone: Zone) => void
  className?: string
}

/**
 * Mini-carte de situation : un cercle par zone au centre déclaré (les contours ne sont pas encore
 * renseignés en base), coloré par niveau, plus grand en rouge. Clic : détail de la zone.
 * L'accès clavier au détail passe par le tableau des zones (les marqueurs Leaflet ne sont pas focalisables).
 */
export const CarteZones = memo(function CarteZones({ zones, onOuvrir, className }: CarteZonesProps) {
  const comptes = new Map<NiveauOuInconnu, number>()
  for (const z of zones) {
    const n = niveauOuInconnu(z.niveau)
    comptes.set(n, (comptes.get(n) ?? 0) + 1)
  }

  return (
    <CarteBase
      className={className}
      zoom={10}
      libelle="Carte de situation des zones suivies. Le détail de chaque zone est aussi accessible depuis le tableau des zones."
      superposition={
        <ul
          aria-label="Légende des niveaux"
          className="verre absolute right-2 bottom-6 z-[400] flex flex-col gap-1 rounded-md border px-2.5 py-2 text-xs"
        >
          {ORDRE.filter((n) => comptes.has(n)).map((n) => {
            const Forme = FORME[n]
            return (
              <li key={n} className="flex items-center gap-1.5 text-foreground">
                <Forme aria-hidden className={`size-3 ${ENCRE[n]} ${n === 'inconnu' ? '' : 'fill-current'}`} strokeWidth={n === 'inconnu' ? 2.5 : 0} />
                {LIBELLE_NIVEAU[n]}
                <span className="chiffres ml-auto pl-2 text-muted-foreground">{comptes.get(n)}</span>
              </li>
            )
          })}
        </ul>
      }
    >
      {/* Les plus graves dessinés en dernier : jamais masqués par un cercle vert voisin. */}
      {zones
        .toSorted((a, b) => ORDRE.indexOf(niveauOuInconnu(b.niveau)) - ORDRE.indexOf(niveauOuInconnu(a.niveau)))
        .map((z) => {
          const niveau = niveauOuInconnu(z.niveau)
          return (
            <CircleMarker
              key={z.id}
              center={[z.lat, z.lon]}
              radius={niveau === 'rouge' ? 12 : niveau === 'orange' ? 10 : 8}
              // Leaflet écrit ces couleurs en attributs SVG : constantes partagées de la carte (var() non fiable).
              pathOptions={{ color: '#0b1120', weight: 1.5, fillColor: COULEUR_NIVEAU[niveau], fillOpacity: 0.9 }}
              eventHandlers={{ click: () => onOuvrir(z) }}
            >
              <Tooltip>
                <strong>{z.nom}</strong> : {LIBELLE_NIVEAU[niveau]}
                {z.pluie_24h_mm !== null && ` · ${formaterValeur(z.pluie_24h_mm, z.unite)}`}
              </Tooltip>
            </CircleMarker>
          )
        })}
    </CarteBase>
  )
})
