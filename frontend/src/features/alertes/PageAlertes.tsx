import { BellOff, ListFilter, MousePointerClick, RefreshCw } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { BandeKpiSquelette } from '@/components/partages/KpiCard'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { PageHeader } from '@/components/partages/PageHeader'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useMaintenant } from '@/hooks/useMaintenant'
import { useEcranLarge } from '@/hooks/useMediaQuery'
import { useRetourFocus } from '@/hooks/useRetourFocus'
import { formaterHeure, formaterNombre } from '@/lib/format'
import type { CentreAlertes, Decision } from './api'
import { DialogueDecision, type DemandeDecision } from './composants/DialogueDecision'
import { FileUrgente } from './composants/FileUrgente'
import { FiltresAlertes } from './composants/FiltresAlertes'
import { ListeAlertes } from './composants/ListeAlertes'
import { PanneauDetail } from './composants/PanneauDetail'
import { ResumeAlertes } from './composants/ResumeAlertes'
import { useEtatEcranAlertes } from './etatEcran'
import { useCentreAlertes } from './hooks'
import { filtrer, lignesDuCentre, nbFiltresActifs, STATUTS_OUVERTS, type LigneAlerte } from './modele'

/**
 * Centre d'alertes (/alertes). Question de l'écran : « quelles rouges attendent ma décision, et depuis quand ? ».
 * 1. File des rouges à valider (DEC-10), toujours en tête et hors filtres, avec le compte à rebours d'escalade.
 * 2. Liste filtrable (niveau, statut, zone, période ; état dans l'URL) et panneau de détail
 *    (côte à côte sur grand écran, en feuille sur téléphone).
 * 3. Décision confirmée dans un dialogue (DialogueDecision) ; caches alertes + tableau de bord invalidés.
 */
export default function PageAlertes() {
  const requete = useCentreAlertes()
  const [demande, setDemande] = useState<DemandeDecision | null>(null)
  const { memoriser, restituer } = useRetourFocus()
  // Origine de la décision : le panneau de détail (repli sur son titre) ou une liste (repli sur la file urgente).
  const depuisDetail = useRef(false)
  const decider = useCallback(
    (ligne: LigneAlerte, decision: Decision) => {
      memoriser()
      depuisDetail.current = Boolean(document.activeElement?.closest('[data-detail-alerte]'))
      setDemande({ ligne, decision })
    },
    [memoriser],
  )
  const fermerDialogue = useCallback(() => setDemande(null), [])
  const restituerFocus = useCallback(
    (decidee: boolean) =>
      restituer({
        retire: decidee,
        repli: () =>
          document.getElementById(depuisDetail.current ? 'titre-detail-alerte' : 'titre-file-urgente') ??
          document.getElementById('titre-liste-alertes'),
      }),
    [restituer],
  )

  const nbAttente = requete.data?.en_attente.length ?? 0

  return (
    <>
      <PageHeader
        titre="Centre d'alertes"
        description={
          requete.data
            ? nbAttente > 0
              ? `${formaterNombre(nbAttente)} alerte${nbAttente > 1 ? 's' : ''} rouge${nbAttente > 1 ? 's' : ''} attend${nbAttente > 1 ? 'ent' : ''} une décision humaine avant toute diffusion.`
              : 'Aucune alerte rouge en attente. Orange et retour au vert partent automatiquement.'
            : 'Alertes proposées par le calcul de risque : validation humaine des rouges avant toute diffusion.'
        }
        actions={
          requete.data && (
            <Fraicheur
              majLe={requete.dataUpdatedAt}
              enCours={requete.isFetching}
              onRafraichir={() => void requete.refetch()}
            />
          )
        }
      />

      <EtatsRequete
        requete={requete}
        titreErreur="Alertes indisponibles"
        squelette={<SqueletteEcran />}
        estVide={(c) => c.en_attente.length + c.historique.length === 0}
        vide={
          <EtatVide
            icone={BellOff}
            titre="Aucune alerte pour l’instant"
            description="Les alertes proposées par le calcul de risque apparaîtront ici automatiquement (rafraîchissement toutes les 30 s)."
          />
        }
      >
        {(c) => <Contenu centre={c} onDecider={decider} />}
      </EtatsRequete>

      <DialogueDecision demande={demande} onFermer={fermerDialogue} onRestituerFocus={restituerFocus} />
    </>
  )
}

function Contenu({ centre, onDecider }: { centre: CentreAlertes; onDecider: (l: LigneAlerte, d: Decision) => void }) {
  const { filtres, changerFiltres, idChoisi, choisir } = useEtatEcranAlertes()
  const large = useEcranLarge()
  const maintenant = useMaintenant(60_000).getTime()

  const lignes = useMemo(() => lignesDuCentre(centre), [centre])
  const parId = useMemo(() => new Map(lignes.map((l) => [l.id, l])), [lignes])
  const ouvertes = useMemo(() => lignes.filter((l) => STATUTS_OUVERTS.has(l.statut)), [lignes])
  const zones = useMemo(() => {
    const m = new Map<string, string>()
    for (const l of lignes) m.set(l.zone_id, l.zone)
    return [...m].map(([id, nom]) => ({ id, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [lignes])
  const filtrees = useMemo(() => filtrer(lignes, filtres, maintenant), [lignes, filtres, maintenant])

  // Grand écran : sans choix explicite, on montre la plus urgente (ou la première de la liste).
  const idActif = idChoisi ?? (large ? (ouvertes[0]?.id ?? filtrees[0]?.id ?? null) : null)
  const ligneActive = idActif === null ? null : (parId.get(idActif) ?? null)

  // Téléphone : le détail s'ouvre dans une feuille ; à sa fermeture, le focus revient à la ligne choisie.
  const retourFeuille = useRetourFocus()
  const memoriserFeuille = retourFeuille.memoriser
  const choisirAlerte = useCallback(
    (id: number) => {
      memoriserFeuille()
      choisir(id)
    },
    [choisir, memoriserFeuille],
  )

  const detail =
    idActif === null ? null : (
      <PanneauDetail key={idActif} id={idActif} ligne={ligneActive} onDecider={onDecider} idTitre="titre-detail-alerte" />
    )

  return (
    <div className="space-y-6">
      <ResumeAlertes centre={centre} />
      <FileUrgente lignes={ouvertes} idActif={idActif} onExaminer={choisirAlerte} onDecider={onDecider} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section aria-labelledby="titre-liste-alertes" className="rounded-xl border bg-card">
          <header className="space-y-3 border-b px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="titre-liste-alertes" tabIndex={-1} className="text-base font-semibold text-foreground">
                Toutes les alertes{' '}
                <span className="chiffres text-muted-foreground">({formaterNombre(filtrees.length)})</span>
              </h2>
              <p className="text-xs text-muted-foreground">En attente et 100 dernières traitées</p>
            </div>
            <FiltresAlertes filtres={filtres} zones={zones} onChange={changerFiltres} resultat={filtrees.length} />
          </header>
          {filtrees.length === 0 ? (
            <EtatVide
              className="m-4"
              icone={ListFilter}
              titre="Aucune alerte ne correspond"
              description={
                nbFiltresActifs(filtres) > 0
                  ? 'Élargissez la période ou retirez un filtre.'
                  : 'Aucune alerte dans cette fenêtre.'
              }
              action={
                <Button
                  variant="outline"
                  onClick={() => changerFiltres({ niveau: 'tous', statut: 'tous', zone: 'toutes', periode: 'tout' })}
                >
                  Effacer les filtres
                </Button>
              }
            />
          ) : (
            <ListeAlertes
              key={`${filtres.niveau}|${filtres.statut}|${filtres.zone}|${filtres.periode}`}
              lignes={filtrees}
              idActif={idActif}
              onChoisir={choisirAlerte}
            />
          )}
        </section>

        {large ? (
          <aside
            aria-label="Détail de l’alerte"
            data-detail-alerte
            className="rounded-xl border bg-card p-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
          >
            {detail ?? (
              <EtatVide
                className="border-0"
                icone={MousePointerClick}
                titre="Choisissez une alerte"
                description="Son explication, son message et le journal de ses envois s’afficheront ici."
              />
            )}
          </aside>
        ) : (
          <Sheet open={idChoisi !== null} onOpenChange={(ouvert) => !ouvert && choisir(null)}>
            <SheetContent
              side="right"
              className="w-full overflow-y-auto p-4 pt-12 sm:max-w-lg"
              aria-describedby={undefined}
              data-detail-alerte
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                retourFeuille.restituer({ repli: () => document.getElementById('titre-liste-alertes') })
              }}
            >
              <SheetTitle className="sr-only">Détail de l’alerte</SheetTitle>
              {detail}
            </SheetContent>
          </Sheet>
        )}
      </div>
    </div>
  )
}

function Fraicheur({ majLe, enCours, onRafraichir }: { majLe: number; enCours: boolean; onRafraichir: () => void }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="chiffres">Mis à jour à {formaterHeure(new Date(majLe))}</span>
      <Button variant="outline" size="sm" onClick={onRafraichir} disabled={enCours}>
        <RefreshCw aria-hidden className={enCours ? 'animate-spin motion-reduce:animate-none' : undefined} />
        Rafraîchir
      </Button>
    </div>
  )
}

function SqueletteEcran() {
  return (
    <div className="space-y-6">
      <BandeKpiSquelette n={4} className="grid-cols-2 lg:grid-cols-4" />
      <div className="space-y-3 rounded-xl border bg-card p-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-16 w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="rounded-xl border bg-card">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-2 border-b px-4 py-3 last:border-0">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
        <div className="hidden space-y-3 rounded-xl border bg-card p-5 lg:block">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  )
}
