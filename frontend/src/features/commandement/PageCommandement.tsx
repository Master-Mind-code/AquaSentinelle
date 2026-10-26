import { BellRing, FileDown, LayoutDashboard, RefreshCw } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { KpiCard, KpiCardSquelette } from '@/components/partages/KpiCard'
import { PageHeader } from '@/components/partages/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDateHeure, formaterDepuis } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TableauDeBord, Zone } from './api'
import { ADecider } from './composants/ADecider'
import { CarteZones } from './composants/CarteZones'
import { EtatCapteursReseau } from './composants/EtatCapteursReseau'
import { EtatRivieres } from './composants/EtatRivieres'
import { PanneauZone } from './composants/PanneauZone'
import { SitRep } from './composants/SitRep'
import { TableauZones } from './composants/TableauZones'
import { ZonesACurer } from './composants/ZonesACurer'
import { RAFRAICHISSEMENT_MS, useTableauDeBord } from './hooks'
import { fraicheurCollecte, type EtatFraicheur } from '@/lib/fraicheur'

/**
 * Centre de commandement. Question de l'écran : « quelles zones sont en danger maintenant, et qu'est-ce qui
 * attend ma décision ? ». Tout vient de GET /tableau-de-bord (même cache que la coquille, rafraîchi chaque
 * minute), plus GET /capteurs (liste détaillée) et GET /zones/{id}/scores (à l'ouverture d'une zone).
 */
export default function PageCommandement() {
  const requete = useTableauDeBord()
  // Zone ouverte reflétée dans l'URL (?zone=abobo) : lien partageable, bouton Précédent cohérent.
  const [parametres, setParametres] = useSearchParams()
  const zoneOuverte = parametres.get('zone')
  const setZoneOuverte = useCallback(
    (id: string | null) =>
      setParametres(
        (p) => {
          const suivant = new URLSearchParams(p)
          if (id) suivant.set('zone', id)
          else suivant.delete('zone')
          return suivant
        },
        { replace: id === null },
      ),
    [setParametres],
  )
  const [genereLe, setGenereLe] = useState(() => new Date())

  const imprimer = useCallback(() => {
    // L'heure du rapport est celle de l'impression : on la fixe avant d'ouvrir la boîte de dialogue.
    flushSync(() => setGenereLe(new Date()))
    window.print()
  }, [])

  return (
    <>
      <PageHeader
        contexte="Grand Abidjan · Poste de commandement hydrométéorologique"
        titre="Centre de commandement"
        description={requete.data ? <Constat donnees={requete.data} /> : 'Situation des zones, des rivières et des capteurs.'}
        actions={
          <>
            <Fraicheur
              majLe={requete.dataUpdatedAt}
              enCours={requete.isFetching}
              enErreur={requete.isError && requete.data !== undefined}
              onRafraichir={() => void requete.refetch()}
            />
            <Button variant="outline" onClick={imprimer} disabled={!requete.data} className="h-10">
              <FileDown aria-hidden />
              Exporter le SitRep
            </Button>
            <Button asChild className="h-10">
              <Link to="/alertes">
                <BellRing aria-hidden />
                Centre d'alertes
              </Link>
            </Button>
          </>
        }
      />

      <EtatsRequete
        requete={requete}
        titreErreur="Tableau de bord indisponible"
        estVide={(t) => t.zones.length === 0}
        vide={
          <EtatVide
            icone={LayoutDashboard}
            titre="Aucune zone suivie"
            description="Le tableau de bord se remplira dès qu'une zone de surveillance sera configurée et calculée."
          />
        }
        squelette={<Squelette />}
      >
        {(t) => (
          <>
            <Contenu donnees={t} zoneOuverte={zoneOuverte} onOuvrirZone={setZoneOuverte} />
            <SitRep donnees={t} genereLe={genereLe} />
          </>
        )}
      </EtatsRequete>
    </>
  )
}

/* ---------------------------------------------------------------- */
/* Constat : la ligne sous le titre dit ce qui compte le plus         */
/* ---------------------------------------------------------------- */

function Constat({ donnees: t }: { donnees: TableauDeBord }) {
  const rouges = t.alertes_en_attente.filter((a) => a.niveau === 'rouge')
  if (rouges.length > 0) {
    const plusAncienne = rouges.reduce((a, b) => (Date.parse(a.cree_le) <= Date.parse(b.cree_le) ? a : b))
    return (
      <>
        <strong className="font-semibold text-niveau-rouge-texte">
          {rouges.length === 1 ? `Alerte rouge à valider : ${plusAncienne.zone}` : `${rouges.length} alertes rouges à valider`}
        </strong>
        {`, en attente ${formaterDepuis(plusAncienne.cree_le).replace(/^il y a/, 'depuis')}. Aucune diffusion sans votre décision.`}
      </>
    )
  }
  const enRouge = t.zones.filter((z) => z.niveau === 'rouge').map((z) => z.nom)
  if (enRouge.length > 0) return <>{`En rouge : ${enRouge.join(', ')}. Aucune alerte n'attend de validation.`}</>
  const enOrange = t.zones.filter((z) => z.niveau === 'orange').map((z) => z.nom)
  if (enOrange.length > 0) return <>{`Vigilance orange : ${enOrange.join(', ')}. Aucune alerte n'attend de validation.`}</>
  if (t.repartition.vert > 0) return <>Toutes les zones calculées sont au vert.</>
  return <>Aucun niveau calculé pour l'instant.</>
}

/* ---------------------------------------------------------------- */
/* Fraîcheur des données de l'écran                                  */
/* ---------------------------------------------------------------- */

function Fraicheur({
  majLe,
  enCours,
  enErreur,
  onRafraichir,
}: {
  majLe: number
  enCours: boolean
  enErreur: boolean
  onRafraichir: () => void
}) {
  const maintenant = useMaintenant(15_000)
  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      <p className="chiffres">
        {enErreur ? (
          <span role="alert" className="text-niveau-rouge-texte">Échec de l'actualisation · données de {formaterDateHeure(new Date(majLe))}</span>
        ) : majLe > 0 ? (
          <>Actualisé {formaterDepuis(new Date(majLe), maintenant)}</>
        ) : (
          'Chargement…'
        )}
        <span className="sr-only">. Actualisation automatique toutes les {RAFRAICHISSEMENT_MS / 60_000} minute.</span>
      </p>
      <Button variant="ghost" size="icon" onClick={onRafraichir} disabled={enCours} aria-label="Actualiser maintenant" className="size-10">
        <RefreshCw aria-hidden className={cn(enCours && 'animate-spin')} />
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------------- */
/* Contenu                                                           */
/* ---------------------------------------------------------------- */

const ACCENT_FRAICHEUR: Record<EtatFraicheur, 'neutre' | 'orange' | 'rouge'> = { ok: 'neutre', retard: 'orange', panne: 'rouge' }

function Contenu({
  donnees: t,
  zoneOuverte,
  onOuvrirZone,
}: {
  donnees: TableauDeBord
  zoneOuverte: string | null
  onOuvrirZone: (id: string | null) => void
}) {
  const maintenant = useMaintenant(30_000)

  const zonesParId = useMemo(() => new Map(t.zones.map((z) => [z.id, z])), [t.zones])
  const zonesEnAttente = useMemo(() => new Set(t.alertes_en_attente.map((a) => a.zone_id)), [t.alertes_en_attente])
  const ouvrir = useCallback((z: Zone) => onOuvrirZone(z.id), [onOuvrirZone])
  const ouvrirRiviere = useCallback((zoneId: string) => zonesParId.has(zoneId) && onOuvrirZone(zoneId), [zonesParId, onOuvrirZone])

  const zone = zoneOuverte ? (zonesParId.get(zoneOuverte) ?? null) : null
  const alerteZone = zone ? t.alertes_en_attente.find((a) => a.zone_id === zone.id) : undefined

  const sansDonnee = t.zones.length - t.repartition.rouge - t.repartition.orange - t.repartition.vert
  const enService = Math.max(t.capteurs.actifs - t.capteurs.muets, 0)
  const fraicheur = fraicheurCollecte(t.derniere_collecte, maintenant, t.planificateur_minutes)
  const plusAncienne = t.alertes_en_attente.reduce<string | null>(
    (min, a) => (min === null || Date.parse(a.cree_le) < Date.parse(min) ? a.cree_le : min),
    null,
  )

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          libelle="Zones en rouge"
          valeur={t.repartition.rouge}
          accent={t.repartition.rouge > 0 ? 'rouge' : 'neutre'}
          detail={`sur ${t.zones.length} zones suivies`}
        />
        <KpiCard
          libelle="Zones en orange"
          valeur={t.repartition.orange}
          accent={t.repartition.orange > 0 ? 'orange' : 'neutre'}
          detail={`${t.repartition.vert} en vert${sansDonnee > 0 ? ` · ${sansDonnee} sans donnée` : ''}`}
        />
        <KpiCard
          libelle="Alertes à valider"
          valeur={t.compteurs.alertes}
          accent={t.compteurs.alertes > 0 ? 'rouge' : 'neutre'}
          detail={plusAncienne ? `la plus ancienne ${formaterDepuis(plusAncienne, maintenant)}` : 'aucune en attente'}
          pied={
            <Link to="/alertes" className="font-semibold text-primary underline-offset-4 hover:underline">
              Ouvrir le Centre d'alertes
            </Link>
          }
        />
        <KpiCard
          libelle="Capteurs en service"
          valeur={enService}
          unite={`/ ${t.capteurs.total}`}
          accent={t.capteurs.total > 0 && t.capteurs.muets > 0 ? 'orange' : 'neutre'}
          detail={`${t.capteurs.muets} muet${t.capteurs.muets > 1 ? 's' : ''} · ${t.capteurs.en_alerte} en alerte`}
        />
        <KpiCard
          libelle="Dernière collecte"
          valeur={t.derniere_collecte ? formaterDepuis(t.derniere_collecte, maintenant) : 'Jamais'}
          accent={ACCENT_FRAICHEUR[fraicheur]}
          taille="texte"
          detail={`${
            t.derniere_collecte
              ? `${formaterDateHeure(t.derniere_collecte)}${fraicheur === 'ok' ? '' : fraicheur === 'retard' ? ' · en retard' : ' · hors délai'}`
              : 'aucune collecte enregistrée'
          }${t.planificateur_actif ? ` · cycle de ${t.planificateur_minutes} min` : ' · planificateur arrêté'}`}
        />
        <KpiCard
          libelle="Points de contrôle à jour"
          valeur={t.points_suivis.a_jour}
          unite={`/ ${t.points_suivis.total}`}
          detail="statut récent d'un caniveau"
        />
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <TableauZones zones={t.zones} zonesEnAttente={zonesEnAttente} onOuvrir={ouvrir} />
        </div>
        <div className="flex flex-col gap-4 xl:col-span-2">
          <ADecider alertes={t.alertes_en_attente} compteurs={t.compteurs} />
          {t.a_curer.length > 0 && <ZonesACurer zones={t.a_curer} />}
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-5">
        <section aria-labelledby="titre-carte" className="flex flex-col gap-2 xl:col-span-3">
          <h2 id="titre-carte" className="text-base font-semibold text-foreground">
            Carte de situation
          </h2>
          <CarteZones zones={t.zones} onOuvrir={ouvrir} className="h-[22rem] md:h-[26rem]" />
          <p className="text-xs text-muted-foreground">
            Cercles centrés sur chaque zone (contours non renseignés). Cliquez un cercle pour le détail.
          </p>
        </section>
        <div className="xl:col-span-2">
          <EtatRivieres rivieres={t.rivieres} crues={t.crues_prevues} onOuvrir={ouvrirRiviere} />
        </div>
      </div>

      <EtatCapteursReseau resume={t.capteurs} />

      <PanneauZone zone={zone} alerte={alerteZone} onFermer={() => onOuvrirZone(null)} />
    </div>
  )
}

function Squelette() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <KpiCardSquelette key={i} />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-[26rem] rounded-xl xl:col-span-3" />
        <Skeleton className="h-[26rem] rounded-xl xl:col-span-2" />
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-[26rem] rounded-xl xl:col-span-3" />
        <Skeleton className="h-[26rem] rounded-xl xl:col-span-2" />
      </div>
    </div>
  )
}
