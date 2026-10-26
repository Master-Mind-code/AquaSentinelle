import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import iconeMarqueur from 'leaflet/dist/images/marker-icon.png'
import iconeMarqueur2x from 'leaflet/dist/images/marker-icon-2x.png'
import ombreMarqueur from 'leaflet/dist/images/marker-shadow.png'
import { useEffect, type ReactNode } from 'react'
import { MapContainer, ScaleControl, TileLayer, useMap } from 'react-leaflet'
import { cn } from '@/lib/utils'
import { CENTRE_ABIDJAN } from './constantes'

// Les icônes par défaut de Leaflet sont résolues par URL relative : on les fait passer par Vite.
L.Icon.Default.mergeOptions({
  iconUrl: iconeMarqueur,
  iconRetinaUrl: iconeMarqueur2x,
  shadowUrl: ombreMarqueur,
})


export interface CarteBaseProps {
  /** Couches métier : marqueurs, zones GeoJSON, etc. (composants react-leaflet). */
  children?: ReactNode
  centre?: L.LatLngExpression
  zoom?: number
  /** Zoom minimal ; 6 laisse voir toute la Côte d'Ivoire (couverture nationale, 18 villes). */
  zoomMin?: number
  /** Restreint le déplacement à une emprise (défaut : aucune restriction). */
  emprise?: L.LatLngBoundsExpression
  /** Fond de carte ; par défaut OpenStreetMap (attribution obligatoire). */
  urlTuiles?: string
  attribution?: string
  /** Libellé accessible de la carte. */
  libelle?: string
  className?: string
  /** Contenu superposé (légende, filtres) positionné en absolu par l'appelant. */
  superposition?: ReactNode
}

/** Active le zoom à la molette seulement quand la carte a le focus (clic ou Tab). */
function MoletteAuFocus() {
  const carte = useMap()
  useEffect(() => {
    const conteneur = carte.getContainer()
    const activer = () => carte.scrollWheelZoom.enable()
    const desactiver = () => carte.scrollWheelZoom.disable()
    conteneur.addEventListener('focus', activer)
    conteneur.addEventListener('blur', desactiver)
    return () => {
      conteneur.removeEventListener('focus', activer)
      conteneur.removeEventListener('blur', desactiver)
    }
  }, [carte])
  return null
}

/**
 * Carte de base de la console, centrée sur Abidjan. Les écrans y ajoutent leurs couches en enfants.
 * Molette désactivée tant que la carte n'a pas le focus (évite de piéger le défilement de la page).
 * En thème sombre, les tuiles sont inversées par CSS (voir index.css).
 */
export function CarteBase({
  children,
  centre = CENTRE_ABIDJAN,
  zoom = 12,
  zoomMin = 6,
  emprise,
  urlTuiles = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution = '&copy; contributeurs <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  libelle = 'Carte du Grand Abidjan',
  className,
  superposition,
}: CarteBaseProps) {
  return (
    <div
      className={cn('relative isolate h-full min-h-72 overflow-hidden rounded-xl border bg-surface-2', className)}
      role="region"
      aria-label={libelle}
    >
      <MapContainer
        center={centre}
        zoom={zoom}
        minZoom={zoomMin}
        maxBounds={emprise}
        scrollWheelZoom={false}
        className="size-full"
        attributionControl
      >
        <TileLayer url={urlTuiles} attribution={attribution} maxZoom={19} />
        <ScaleControl position="bottomleft" imperial={false} />
        <MoletteAuFocus />
        {children}
      </MapContainer>
      {superposition}
    </div>
  )
}
