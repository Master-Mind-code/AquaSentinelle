import type { LeafletKeyboardEvent, PathOptions } from 'leaflet'
import { memo, useMemo } from 'react'
import { Circle, CircleMarker, GeoJSON, Marker } from 'react-leaflet'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import type { ContourZone, Capteur, LieuSur, PointControle, Riviere, SignalementCarte, Zone } from './api'
import {
  LIBELLE_ETAT_POINT,
  LIBELLE_STATUT_SIGNALEMENT,
  NIVEAU_ETAT_POINT,
  etatPoint,
  idRiviere,
  niveauCapteur,
  niveauRiviere,
  niveauZone,
  rayonZone,
  type DemandeGeo,
  type Selection,
  type Selectionner,
} from './modele'
import { htmlRepereZone, htmlTuile, iconeObjet } from './symboles'

/*
 * Couches de la carte. Chaque couche et chaque objet sont mémoïsés : un rafraîchissement qui ne change
 * qu'une zone ne redessine que cette zone (le partage structurel de TanStack Query garde les autres
 * références), et un clic (sélection) ne redessine aucune couche. La sélection est surlignée à part.
 */

/* ------------------------------------------------------------------ */
/* Objet générique                                                     */
/* ------------------------------------------------------------------ */

interface PropsObjet {
  lat: number
  lon: number
  html: string
  libelle: string
  selection: Selection
  onSelection: Selectionner
}

/**
 * Repère focalisable : Leaflet lui donne role="button" et tabindex=0 ; Entrée ou Espace l'ouvre.
 * `selection` est reconstruit à chaque rendu du parent : on compare donc sa clé, pas sa référence.
 */
const MarqueurObjet = memo(
  function MarqueurObjet({ lat, lon, html, libelle, selection, onSelection }: PropsObjet) {
    const icone = useMemo(() => iconeObjet(html, libelle), [html, libelle])
    const position = useMemo<[number, number]>(() => [lat, lon], [lat, lon])
    const { type, id } = selection
    const gestionnaires = useMemo(() => {
      const choisir = () => onSelection({ type, id } as Selection)
      return {
        click: choisir,
        keydown: (e: LeafletKeyboardEvent) => {
          const touche = e.originalEvent.key
          if (touche === 'Enter' || touche === ' ') {
            e.originalEvent.preventDefault()
            choisir()
          }
        },
      }
    }, [type, id, onSelection])
    return <Marker position={position} icon={icone} title={libelle} keyboard riseOnHover eventHandlers={gestionnaires} />
  },
  (a, b) =>
    a.lat === b.lat &&
    a.lon === b.lon &&
    a.html === b.html &&
    a.libelle === b.libelle &&
    a.onSelection === b.onSelection &&
    a.selection.type === b.selection.type &&
    a.selection.id === b.selection.id,
)

/* ------------------------------------------------------------------ */
/* Zones                                                               */
/* ------------------------------------------------------------------ */

/* Les classes de jetons remplacent les attributs fill/stroke que Leaflet écrit sur le tracé SVG. */
const TRACE_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: 'fill-niveau-vert stroke-niveau-vert',
  orange: 'fill-niveau-orange stroke-niveau-orange',
  rouge: 'fill-niveau-rouge stroke-niveau-rouge',
  inconnu: 'fill-niveau-gris stroke-niveau-gris',
}

function styleZone(niveau: NiveauOuInconnu): PathOptions {
  return {
    className: TRACE_NIVEAU[niveau],
    weight: niveau === 'rouge' ? 3 : 2,
    fillOpacity: niveau === 'rouge' ? 0.22 : 0.14,
    // Indéterminé : tracé pointillé, jamais confondu avec un niveau calculé.
    dashArray: niveau === 'inconnu' ? '6 6' : undefined,
  }
}

interface PropsZone {
  zone: Zone
  contour: ContourZone | undefined
  onSelection: Selectionner
}

const FormeZone = memo(function FormeZone({ zone, contour, onSelection }: PropsZone) {
  const niveau = niveauZone(zone)
  const style = useMemo(() => styleZone(niveau), [niveau])
  const gestionnaires = useMemo(() => ({ click: () => onSelection({ type: 'zone', id: zone.id }) }), [zone.id, onSelection])
  const centre = useMemo<[number, number]>(() => [zone.lat, zone.lon], [zone.lat, zone.lon])
  const libelle = `Zone ${zone.nom}, niveau ${LIBELLE_NIVEAU[niveau]}`
  const selection = useMemo<Selection>(() => ({ type: 'zone', id: zone.id }), [zone.id])

  return (
    <>
      {contour ? (
        // GeoJSON ne relit pas `data` après le montage : la clé force un nouveau tracé si le niveau change.
        <GeoJSON key={`${zone.id}-${niveau}`} data={contour.geojson} style={style} eventHandlers={gestionnaires} />
      ) : (
        // Leaflet n'applique `className` qu'à la création du tracé : la clé le recrée quand le niveau change.
        <Circle key={niveau} center={centre} radius={rayonZone(zone)} pathOptions={style} eventHandlers={gestionnaires} />
      )}
      <MarqueurObjet
        lat={zone.lat}
        lon={zone.lon}
        html={htmlRepereZone(niveau)}
        libelle={libelle}
        selection={selection}
        onSelection={onSelection}
      />
    </>
  )
})

export const CoucheZones = memo(function CoucheZones({
  zones,
  contours,
  onSelection,
}: {
  zones: Zone[]
  contours: ContourZone[]
  onSelection: Selectionner
}) {
  const contourParZone = useMemo(() => new Map(contours.map((c) => [c.zone_id, c])), [contours])
  return zones.map((z) => <FormeZone key={z.id} zone={z} contour={contourParZone.get(z.id)} onSelection={onSelection} />)
})

/* ------------------------------------------------------------------ */
/* Objets ponctuels                                                    */
/* ------------------------------------------------------------------ */

export const CouchePoints = memo(function CouchePoints({ points, onSelection }: { points: PointControle[]; onSelection: Selectionner }) {
  return points.map((p) => {
    const etat = etatPoint(p)
    return (
      <MarqueurObjet
        key={p.point_id}
        lat={p.lat}
        lon={p.lon}
        html={htmlTuile({ categorie: 'points', niveau: NIVEAU_ETAT_POINT[etat] })}
        libelle={`Point de contrôle ${p.point_id}, ${LIBELLE_ETAT_POINT[etat].toLowerCase()}`}
        selection={{ type: 'point', id: p.point_id }}
        onSelection={onSelection}
      />
    )
  })
})

export const CoucheCapteurs = memo(function CoucheCapteurs({ capteurs, onSelection }: { capteurs: Capteur[]; onSelection: Selectionner }) {
  return capteurs.map((c) => {
    const niveau = niveauCapteur(c)
    return (
      <MarqueurObjet
        key={c.id}
        lat={c.lat}
        lon={c.lon}
        html={htmlTuile({ categorie: 'capteurs', niveau })}
        libelle={`Capteur ${c.nom}, ${c.muet ? 'muet' : `niveau ${LIBELLE_NIVEAU[niveau]}`}`}
        selection={{ type: 'capteur', id: c.id }}
        onSelection={onSelection}
      />
    )
  })
})

export const CoucheRivieres = memo(function CoucheRivieres({ rivieres, onSelection }: { rivieres: Riviere[]; onSelection: Selectionner }) {
  return rivieres.map((r) => {
    const niveau = niveauRiviere(r)
    const id = idRiviere(r)
    return (
      <MarqueurObjet
        key={id}
        lat={r.lat}
        lon={r.lon}
        html={htmlTuile({ categorie: 'rivieres', niveau })}
        libelle={`Station ${r.nom} à ${r.ville}, ${r.en_crue ? 'crue prévue' : `niveau ${LIBELLE_NIVEAU[niveau]}`}`}
        selection={{ type: 'riviere', id }}
        onSelection={onSelection}
      />
    )
  })
})

export const CoucheLieux = memo(function CoucheLieux({ lieux, onSelection }: { lieux: LieuSur[]; onSelection: Selectionner }) {
  return lieux.map((l) => (
    <MarqueurObjet
      key={l.id}
      lat={l.lat}
      lon={l.lon}
      html={htmlTuile({ categorie: 'lieux', habillage: 'abri' })}
      libelle={`Lieu sûr : ${l.nom}`}
      selection={{ type: 'lieu', id: l.id }}
      onSelection={onSelection}
    />
  ))
})

export const CoucheSignalements = memo(function CoucheSignalements({
  signalements,
  onSelection,
}: {
  signalements: SignalementCarte[]
  onSelection: Selectionner
}) {
  return signalements.map((s) => (
    <MarqueurObjet
      key={s.id}
      lat={s.lat}
      lon={s.lon}
      html={htmlTuile({ categorie: 'signalements', habillage: s.statut === 'a_valider' ? 'attente' : 'neutre' })}
      libelle={`Signalement : ${s.libelle}, ${LIBELLE_STATUT_SIGNALEMENT[s.statut].toLowerCase()}`}
      selection={{ type: 'signalement', id: s.id }}
      onSelection={onSelection}
    />
  ))
})

export const CoucheAide = memo(function CoucheAide({ demandes, onSelection }: { demandes: DemandeGeo[]; onSelection: Selectionner }) {
  return demandes.map((d) => (
    <MarqueurObjet
      key={d.id}
      lat={d.lat}
      lon={d.lon}
      html={htmlTuile({ categorie: 'aide', habillage: 'urgence' })}
      libelle={`Demande d'aide : ${d.libelle}`}
      selection={{ type: 'aide', id: d.id }}
      onSelection={onSelection}
    />
  ))
})

/* ------------------------------------------------------------------ */
/* Surlignage de la sélection                                          */
/* ------------------------------------------------------------------ */

const STYLE_SURLIGNAGE: PathOptions = {
  className: 'stroke-primary',
  fill: false,
  weight: 3,
  interactive: false,
}

/** Anneau autour de l'objet sélectionné : une seule couche redessinée au clic, pas toute la carte. */
export function Surlignage({ lat, lon }: { lat: number; lon: number }) {
  const centre = useMemo<[number, number]>(() => [lat, lon], [lat, lon])
  return <CircleMarker center={centre} radius={24} pathOptions={STYLE_SURLIGNAGE} />
}
