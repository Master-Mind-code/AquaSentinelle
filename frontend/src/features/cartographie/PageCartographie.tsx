import L from 'leaflet'
import { Layers, MapPinOff, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMap } from 'react-leaflet'
import { useSearchParams } from 'react-router'
import { CarteBase } from '@/components/carte/CarteBase'
import { EtatErreur } from '@/components/partages/EtatErreur'
import { EtatVide } from '@/components/partages/EtatVide'
import { PageHeader } from '@/components/partages/PageHeader'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useEcranLarge, useMouvementReduit } from '@/hooks/useMediaQuery'
import { messageErreur } from '@/lib/api'
import { formaterHeure } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Carte } from './api'
import {
  CoucheAide,
  CoucheCapteurs,
  CoucheLieux,
  CouchePoints,
  CoucheRivieres,
  CoucheSignalements,
  CoucheZones,
  Surlignage,
} from './CouchesCarte'
import { useCarte } from './hooks'
import {
  ETATS_POINT,
  TOUS_ETATS_POINT,
  TOUTES_COUCHES,
  cleSelection,
  etatPoint,
  filtrerParCommune,
  idRiviere,
  lireSelection,
  niveauZone,
  rayonZone,
  type CleCouche,
  type CouchesActives,
  type DonneesCarte,
  type EtatPoint,
  type EtatsPointActifs,
  type Selection,
} from './modele'
import { PanneauControle } from './PanneauControle'
import { PanneauDetail } from './PanneauDetail'

/* Hauteur de travail : la carte occupe l'écran sous l'en-tête et le bandeau de vigilance. */
const HAUTEUR = 'h-[max(28rem,calc(100dvh-var(--hauteur-entete)-11rem))]'

/* ------------------------------------------------------------------ */
/* Cadrage                                                             */
/* ------------------------------------------------------------------ */

/** Emprise des objets affichés ; une commune seule est cadrée sur son cercle. */
function calculerEmprise(d: DonneesCarte): L.LatLngBounds | null {
  const emprise = L.latLngBounds([])
  for (const z of d.zones) emprise.extend(L.latLng(z.lat, z.lon).toBounds(rayonZone(z) * 2))
  for (const o of [...d.points, ...d.capteurs, ...d.rivieres, ...d.lieux, ...d.signalements, ...d.demandes_aide]) {
    emprise.extend([o.lat, o.lon])
  }
  return emprise.isValid() ? emprise : null
}

/**
 * Cadre la carte au premier affichage, puis à chaque changement de commune ou demande de recentrage,
 * jamais à un simple rafraîchissement (l'opérateur garderait sinon un zoom qui saute toutes les minutes).
 */
function Cadrage({ cle, emprise }: { cle: string; emprise: L.LatLngBounds | null }) {
  const carte = useMap()
  const mouvementReduit = useMouvementReduit()
  const dernier = useRef<string | null>(null)
  useEffect(() => {
    if (!emprise || dernier.current === cle) return
    const premier = dernier.current === null
    dernier.current = cle
    // La carte est montée avant que la mise en page n'ait fixé sa hauteur : sans recalcul de la taille,
    // le premier cadrage se fait sur un conteneur trop petit et laisse des zones hors champ.
    carte.invalidateSize()
    carte.fitBounds(emprise, { padding: [48, 48], maxZoom: 14, animate: !premier && !mouvementReduit })
  }, [carte, cle, emprise, mouvementReduit])
  return null
}

/* ------------------------------------------------------------------ */
/* Constat et compteurs                                                */
/* ------------------------------------------------------------------ */

const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`

/** Le fait qui demande l'attention, lu sous le titre ; calculé des données, jamais écrit à la main. */
function constat(carte: Carte): string {
  const rouges = carte.zones.filter((z) => niveauZone(z) === 'rouge').length
  const oranges = carte.zones.filter((z) => niveauZone(z) === 'orange').length
  const aide = carte.demandes_aide.length
  const aValider = carte.signalements.filter((s) => s.statut === 'a_valider').length
  const bouches = carte.points.filter((p) => etatPoint(p) === 'bouche').length
  const morceaux = [
    rouges + oranges === 0
      ? `${pluriel(carte.zones.length, 'zone')}, aucune en vigilance`
      : `${pluriel(rouges, 'zone')} en rouge, ${oranges} en orange`,
    `${pluriel(aide, "demande d'aide ouverte", "demandes d'aide ouvertes")}`,
    `${pluriel(aValider, 'signalement')} à valider`,
    `${pluriel(bouches, 'caniveau bouché', 'caniveaux bouchés')}`,
  ]
  return morceaux.join(' · ')
}

/* ------------------------------------------------------------------ */
/* Écran                                                               */
/* ------------------------------------------------------------------ */

export default function PageCartographie() {
  const requete = useCarte()
  const carte = requete.data

  return (
    <>
      <PageHeader
        titre="Cartographie du risque"
        description={carte ? constat(carte) : 'Zones exposées, capteurs, caniveaux et signalements géolocalisés.'}
        actions={
          <Fraicheur
            majLe={requete.dataUpdatedAt}
            enCours={requete.isFetching}
            enErreur={requete.isError && !!carte}
            onActualiser={() => void requete.refetch()}
          />
        }
      />
      {requete.isPending ? (
        <SqueletteCarte />
      ) : !carte ? (
        <EtatErreur
          titre="Carte indisponible"
          erreur={requete.error}
          onReessayer={() => void requete.refetch()}
          className={HAUTEUR}
        />
      ) : estVide(carte) ? (
        <EtatVide
          icone={MapPinOff}
          titre="Aucune donnée géographique"
          description="Aucune zone, aucun point de contrôle ni capteur n'est encore configuré. Ajoutez des zones depuis Paramètres & seuils."
          className={HAUTEUR}
        />
      ) : (
        <EcranCarte carte={carte} erreurRafraichissement={requete.isError ? messageErreur(requete.error) : null} />
      )}
    </>
  )
}

const estVide = (c: Carte) =>
  c.zones.length + c.points.length + c.capteurs.length + c.rivieres.length + c.lieux.length + c.signalements.length + c.demandes_aide.length === 0

function Fraicheur({
  majLe,
  enCours,
  enErreur,
  onActualiser,
}: {
  majLe: number
  enCours: boolean
  enErreur: boolean
  onActualiser: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {enCours ? 'Actualisation…' : majLe ? `Mise à jour à ${formaterHeure(new Date(majLe))}` : null}
        {enErreur && !enCours && <span className="text-niveau-rouge-texte"> · échec du dernier rafraîchissement</span>}
      </p>
      <Button variant="outline" size="icon" onClick={onActualiser} disabled={enCours} aria-label="Actualiser la carte">
        <RefreshCw aria-hidden className={cn(enCours && 'motion-safe:animate-spin')} />
      </Button>
    </div>
  )
}

function SqueletteCarte() {
  return (
    <div className="grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]" aria-hidden>
      <div className={cn('hidden flex-col gap-3 rounded-xl border bg-card p-4 lg:flex', HAUTEUR)}>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
      <Skeleton className={cn('rounded-xl', HAUTEUR)} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Carte et panneaux                                                   */
/* ------------------------------------------------------------------ */

function EcranCarte({ carte, erreurRafraichissement }: { carte: Carte; erreurRafraichissement: string | null }) {
  const large = useEcranLarge()
  const [params, setParams] = useSearchParams()
  const [couches, setCouches] = useState<CouchesActives>(TOUTES_COUCHES)
  const [etatsPoint, setEtatsPoint] = useState<EtatsPointActifs>(TOUS_ETATS_POINT)
  const [tiroirOuvert, setTiroirOuvert] = useState(false)
  const [recentrage, setRecentrage] = useState(0)
  const declencheur = useRef<HTMLElement | null>(null)

  // Commune dans l'URL (?zone=abobo) : lien partageable, comme le filtre du Centre d'alertes.
  const idCommune = params.get('zone')
  const commune = useMemo(() => carte.zones.find((z) => z.id === idCommune) ?? null, [carte.zones, idCommune])
  // Objet ouvert dans l'URL aussi (?objet=point:ABO-001) : le détail survit au rechargement et se partage.
  const brutSelection = params.get('objet')
  const selection = useMemo(() => lireSelection(brutSelection), [brutSelection])

  const donnees = useMemo(() => filtrerParCommune(carte, commune), [carte, commune])
  const pointsVisibles = useMemo(() => donnees.points.filter((p) => etatsPoint[etatPoint(p)]), [donnees.points, etatsPoint])
  const emprise = useMemo(() => calculerEmprise(donnees), [donnees])

  const compteurs = useMemo<Record<CleCouche, number>>(
    () => ({
      zones: donnees.zones.length,
      points: pointsVisibles.length,
      capteurs: donnees.capteurs.length,
      rivieres: donnees.rivieres.length,
      lieux: donnees.lieux.length,
      signalements: donnees.signalements.length,
      aide: donnees.demandes_aide.length,
    }),
    [donnees, pointsVisibles.length],
  )
  const compteursEtats = useMemo(() => {
    const n = Object.fromEntries(ETATS_POINT.map((e) => [e, 0])) as Record<EtatPoint, number>
    for (const p of donnees.points) n[etatPoint(p)] += 1
    return n
  }, [donnees.points])

  const rienAffiche = (Object.keys(compteurs) as CleCouche[]).every((c) => !couches[c] || compteurs[c] === 0)

  /* Rappels stables : les couches mémoïsées ne se redessinent pas quand l'écran change d'état. */
  const ecrireParams = useCallback(
    (modifier: (n: URLSearchParams) => void) =>
      setParams(
        (p) => {
          const n = new URLSearchParams(p)
          modifier(n)
          return n
        },
        { replace: true },
      ),
    [setParams],
  )
  const selectionner = useCallback(
    (s: Selection) => {
      if (document.activeElement instanceof HTMLElement) declencheur.current = document.activeElement
      ecrireParams((n) => n.set('objet', cleSelection(s)))
    },
    [ecrireParams],
  )
  const fermer = useCallback(() => {
    ecrireParams((n) => n.delete('objet'))
    const retour = declencheur.current
    declencheur.current = null
    // Repli quand l'élément d'origine a disparu (tiroir refermé, lien direct) : la carte elle-même.
    const cible =
      retour?.isConnected && retour.offsetParent !== null
        ? retour
        : document.querySelector<HTMLElement>('.leaflet-container') ?? document.getElementById('apres-carte')
    cible?.focus({ preventScroll: true })
  }, [ecrireParams])
  const basculerCouche = useCallback((cle: CleCouche) => setCouches((c) => ({ ...c, [cle]: !c[cle] })), [])
  const basculerEtat = useCallback((e: EtatPoint) => setEtatsPoint((c) => ({ ...c, [e]: !c[e] })), [])
  const choisirCommune = useCallback(
    (id: string | null) => {
      // La commune ouvre aussi son détail : « Fermer le détail » rendra le focus au bouton de la commune.
      if (id && document.activeElement instanceof HTMLElement) declencheur.current = document.activeElement
      ecrireParams((n) => {
        if (id) {
          n.set('zone', id)
          n.set('objet', cleSelection({ type: 'zone', id }))
        } else {
          n.delete('zone')
          n.delete('objet')
        }
      })
      setTiroirOuvert(false)
    },
    [ecrireParams],
  )

  const position = useMemo(() => (selection ? positionSelection(selection, carte) : null), [selection, carte])

  const panneau = (
    <PanneauControle
      zones={carte.zones}
      communeId={commune?.id ?? null}
      onCommune={choisirCommune}
      couches={couches}
      compteurs={compteurs}
      onBasculer={basculerCouche}
      etatsPoint={etatsPoint}
      compteursEtats={compteursEtats}
      onBasculerEtat={basculerEtat}
    />
  )

  return (
    <div className="grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
      {large && (
        <aside aria-label="Filtres et couches de la carte" className={cn('overflow-y-auto rounded-xl border bg-card p-4', HAUTEUR)}>
          {panneau}
        </aside>
      )}

      <div className="flex min-w-0 flex-col gap-2">
        {erreurRafraichissement && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <TriangleAlert aria-hidden className="size-4 shrink-0 text-niveau-rouge-texte" />
            Données affichées non actualisées ({erreurRafraichissement}). Réessayez avec le bouton Actualiser.
          </p>
        )}
        <a
          href="#apres-carte"
          className="sr-only rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:self-start"
        >
          Passer la carte
        </a>
        <CarteBase
          className={HAUTEUR}
          libelle={commune ? `Carte du risque d'inondation, commune de ${commune.nom}` : "Carte du risque d'inondation"}
          superposition={
            <>
              <div className="absolute top-3 right-3 z-[1000] flex gap-2">
                {!large && (
                  <Button variant="outline" className="h-10 bg-card shadow-niveau-2" onClick={() => setTiroirOuvert(true)}>
                    <Layers aria-hidden />
                    Couches
                    {commune && <span className="max-w-28 truncate text-muted-foreground">· {commune.nom}</span>}
                  </Button>
                )}
                {large && !selection && (
                  <Button variant="outline" className="h-10 bg-card shadow-niveau-2" onClick={() => setRecentrage((n) => n + 1)}>
                    Recentrer la carte
                  </Button>
                )}
              </div>
              {rienAffiche && (
                <p
                  role="status"
                  className="absolute top-3 left-1/2 z-[1000] max-w-[min(24rem,calc(100%-10rem))] -translate-x-1/2 rounded-md border bg-card px-3 py-2 text-center text-sm text-muted-foreground shadow-niveau-2"
                >
                  {commune ? `Rien à afficher à ${commune.nom} pour les couches choisies.` : 'Aucune couche affichée.'}
                </p>
              )}
              {selection && (
                <PanneauDetail
                  selection={selection}
                  carte={carte}
                  onFermer={fermer}
                  className="absolute inset-x-2 bottom-2 z-[1000] max-h-[60%] sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:max-h-[calc(100%-3rem)] sm:w-[22rem]"
                />
              )}
            </>
          }
        >
          <Cadrage cle={`${commune?.id ?? 'tout'}:${recentrage}`} emprise={emprise} />
          {couches.zones && <CoucheZones zones={donnees.zones} contours={donnees.contours} onSelection={selectionner} />}
          {couches.lieux && <CoucheLieux lieux={donnees.lieux} onSelection={selectionner} />}
          {couches.rivieres && <CoucheRivieres rivieres={donnees.rivieres} onSelection={selectionner} />}
          {couches.capteurs && <CoucheCapteurs capteurs={donnees.capteurs} onSelection={selectionner} />}
          {couches.points && <CouchePoints points={pointsVisibles} onSelection={selectionner} />}
          {couches.signalements && <CoucheSignalements signalements={donnees.signalements} onSelection={selectionner} />}
          {couches.aide && <CoucheAide demandes={donnees.demandes_aide} onSelection={selectionner} />}
          {position && <Surlignage lat={position[0]} lon={position[1]} />}
        </CarteBase>
        <span id="apres-carte" tabIndex={-1} className="sr-only">
          Fin de la carte
        </span>
      </div>

      {!large && (
        <Sheet open={tiroirOuvert} onOpenChange={setTiroirOuvert}>
          <SheetContent side="right" className="w-[min(22rem,92vw)] gap-0 overflow-y-auto p-0">
            <SheetHeader className="border-b">
              <SheetTitle>Couches et filtres</SheetTitle>
              <SheetDescription>Choisissez une commune et les objets à afficher.</SheetDescription>
            </SheetHeader>
            <div className="p-4">{panneau}</div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

/** Coordonnées de l'objet sélectionné, pour l'anneau de surlignage. */
function positionSelection(s: Selection, carte: Carte): [number, number] | null {
  const trouver = <T extends { lat: number | null; lon: number | null }>(o: T | undefined): [number, number] | null =>
    o && o.lat !== null && o.lon !== null ? [o.lat, o.lon] : null
  switch (s.type) {
    case 'zone':
      return trouver(carte.zones.find((o) => o.id === s.id))
    case 'point':
      return trouver(carte.points.find((o) => o.point_id === s.id))
    case 'capteur':
      return trouver(carte.capteurs.find((o) => o.id === s.id))
    case 'riviere':
      return trouver(carte.rivieres.find((o) => idRiviere(o) === s.id))
    case 'lieu':
      return trouver(carte.lieux.find((o) => o.id === s.id))
    case 'signalement':
      return trouver(carte.signalements.find((o) => o.id === s.id))
    case 'aide':
      return trouver(carte.demandes_aide.find((o) => o.id === s.id))
  }
}
