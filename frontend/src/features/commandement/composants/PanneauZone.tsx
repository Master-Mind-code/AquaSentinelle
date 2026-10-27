import { BellRing, ChartLine, CloudRain, Waves } from 'lucide-react'
import { useMemo, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EtatErreur } from '@/components/partages/EtatErreur'
import { EtatVide } from '@/components/partages/EtatVide'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { formaterDateHeure, formaterDepuis, formaterJourCourt, formaterMesure } from '@/lib/format'
import type { AlerteEnAttente, ScoresZone, Zone } from '../api'
import { useScoresZone } from '../hooks'
import { facteursScore, niveauOuInconnu } from '../outils'
import { libelleSource } from '@/lib/sources'
import { GraphiqueSerie, type SeuilGraphique, type Serie } from '@/components/graphiques/GraphiqueSerie'

/** Couleurs des séries de pluie (une par source), jetons `--chart-*`. */
const COULEURS_SERIES = ['text-chart-1', 'text-chart-2', 'text-chart-3', 'text-chart-4', 'text-chart-5']

export interface PanneauZoneProps {
  zone: Zone | null
  alerte?: AlerteEnAttente
  onFermer: () => void
}

/** Détail d'une zone dans un panneau latéral : situation, facteurs, historique des scores, débits et pluie. */
export function PanneauZone({ zone, alerte, onFermer }: PanneauZoneProps) {
  // Élément qui a ouvert le panneau (ligne du tableau, cercle de la carte…) et zone ouverte, pour le retour du focus.
  const origine = useRef<HTMLElement | null>(null)
  const zoneId = useRef<string | null>(null)

  return (
    <Sheet open={zone !== null} onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto sm:max-w-xl"
        onOpenAutoFocus={() => {
          const actif = document.activeElement
          origine.current = actif instanceof HTMLElement && actif !== document.body ? actif : null
          zoneId.current = zone?.id ?? null
        }}
        onCloseAutoFocus={(e) => {
          // Panneau piloté par l'URL (?zone=) sans déclencheur Radix : on rend le focus nous-mêmes.
          e.preventDefault()
          const avant = origine.current
          origine.current = null
          const cible =
            (avant?.isConnected ? avant : null) ??
            // Ouvert par un lien direct ou depuis un élément disparu : la zone dans le tableau, sinon son titre.
            [...document.querySelectorAll<HTMLElement>(`[data-zone-id="${CSS.escape(zoneId.current ?? '')}"]`)].find(
              (el) => el.offsetParent !== null,
            ) ??
            document.getElementById('titre-zones-suivies')
          cible?.focus()
        }}
      >
        {zone && <ContenuPanneau zone={zone} alerte={alerte} />}
      </SheetContent>
    </Sheet>
  )
}

function ContenuPanneau({ zone, alerte }: { zone: Zone; alerte?: AlerteEnAttente }) {
  const requete = useScoresZone(zone.id)
  const niveau = niveauOuInconnu(zone.niveau)
  const ecartAnnonce = zone.niveau_annonce !== null && zone.niveau_calcule !== null && zone.niveau_annonce !== zone.niveau_calcule

  return (
    <>
      <SheetHeader className="gap-2 border-b pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={niveau} variante="plein" />
          {zone.type && <span className="text-xs font-semibold text-muted-foreground">Zone {zone.type}</span>}
        </div>
        <SheetTitle className="text-xl font-bold">{zone.nom}</SheetTitle>
        <SheetDescription>{zone.region ?? 'Région non renseignée'}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 p-4">
        {alerte && (
          <div role="note" className="flex flex-col gap-3 rounded-lg border border-niveau-rouge/40 bg-niveau-rouge-fond p-3 text-niveau-rouge-encre">
            <p className="flex items-start gap-2 text-sm font-semibold">
              <BellRing aria-hidden className="mt-0.5 size-4 shrink-0" />
              Alerte {alerte.niveau} en attente de validation humaine depuis {formaterDepuis(alerte.cree_le)}
              {alerte.statut === 'escaladee' ? ' (escaladée)' : ''}.
            </p>
            <Button asChild variant="urgence" size="lg" className="w-full sm:w-fit">
              <Link to={`/alertes?alerte=${alerte.id}`}>Décider dans le Centre d'alertes</Link>
            </Button>
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Info libelle="Valeur retenue">
            <span className="chiffres font-semibold">{formaterMesure(zone.pluie_24h_mm, zone.unite)}</span>
          </Info>
          <Info libelle="Source">{libelleSource(zone.source)}</Info>
          <Info libelle="Niveau annoncé">
            {zone.niveau_annonce ? <NiveauBadge niveau={zone.niveau_annonce} taille="sm" /> : 'Aucun'}
          </Info>
          <Info libelle="Niveau calculé">
            {zone.niveau_calcule ? <NiveauBadge niveau={zone.niveau_calcule} taille="sm" /> : 'Aucun'}
          </Info>
          <Info libelle="Dernier calcul" className="col-span-2">
            {zone.calcule_le ? (
              <span className="chiffres">
                {formaterDateHeure(zone.calcule_le)} ({formaterDepuis(zone.calcule_le)})
              </span>
            ) : (
              'Jamais calculé'
            )}
          </Info>
        </dl>
        {ecartAnnonce && (
          <p className="-mt-3 text-xs text-muted-foreground">
            Le niveau calculé diffère du dernier niveau diffusé : une alerte peut être en cours de traitement.
          </p>
        )}

        {requete.isPending ? (
          <div aria-busy="true" className="flex flex-col gap-3">
            <span className="sr-only" role="status">
              Chargement de l'historique…
            </span>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : requete.isError ? (
          <EtatErreur erreur={requete.error} titre="Historique indisponible" onReessayer={() => void requete.refetch()} />
        ) : (
          <Historique donnees={requete.data} />
        )}
      </div>
    </>
  )
}

function Info({ libelle, children, className }: { libelle: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-label font-semibold text-muted-foreground">{libelle}</dt>
      <dd className="mt-0.5 text-foreground">{children}</dd>
    </div>
  )
}

function Section({ titre, icone: Icone, children }: { titre: string; icone: typeof ChartLine; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icone aria-hidden className="size-4 text-muted-foreground" />
        {titre}
      </h3>
      {children}
    </section>
  )
}

function Historique({ donnees }: { donnees: ScoresZone }) {
  const { historique, debits, pluie, riviere } = donnees

  // Les scores peuvent changer de source (pluie, débit, capteur) : on ne trace que l'unité du score le plus récent.
  const scores = useMemo(() => {
    const unite = historique[0]?.unite
    if (!unite) return null
    const memeUnite = historique.filter((s) => s.unite === unite)
    const serie: Serie = {
      id: 'scores',
      libelle: 'Valeur retenue',
      classe: 'text-chart-1',
      points: memeUnite
        .map((s) => ({ x: Date.parse(s.calcule_le), y: s.pluie_24h_mm, niveau: s.niveau }))
        .toReversed(),
    }
    return { unite, serie, ecartes: historique.length - memeUnite.length }
  }, [historique])

  const serieDebits = useMemo<Serie[]>(
    () => [
      {
        id: 'debits',
        libelle: 'Débit prévu',
        classe: 'text-chart-2',
        points: debits.map((d) => ({ x: Date.parse(d.jour), y: d.debit_m3s })),
      },
    ],
    [debits],
  )
  const seuilsDebits = useMemo<SeuilGraphique[]>(() => {
    const s: SeuilGraphique[] = []
    if (riviere?.seuil_orange != null) s.push({ libelle: 'Seuil orange', valeur: riviere.seuil_orange, niveau: 'orange' })
    if (riviere?.seuil_rouge != null) s.push({ libelle: 'Seuil rouge', valeur: riviere.seuil_rouge, niveau: 'rouge' })
    return s
  }, [riviere])

  const seriesPluie = useMemo<Serie[]>(
    () =>
      Object.entries(pluie)
        .filter(([, jours]) => jours.length > 0)
        .map(([source, jours], i) => ({
          id: source,
          libelle: libelleSource(source),
          classe: COULEURS_SERIES[i % COULEURS_SERIES.length],
          points: jours.map((j) => ({ x: Date.parse(j.jour), y: j.mm })),
        })),
    [pluie],
  )

  const facteurs = facteursScore(historique[0]?.entrees)

  return (
    <>
      {facteurs.length > 0 && (
        <Section titre="Facteurs du dernier score" icone={ChartLine}>
          <ul className="flex flex-wrap gap-1.5">
            {facteurs.map((f) => (
              <li key={f} className="rounded-sm border bg-surface-2 px-2 py-0.5 text-xs text-foreground">
                {f}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Règles {historique[0].version_regles}.</p>
        </Section>
      )}

      <Section titre="Historique des scores" icone={ChartLine}>
        {scores ? (
          <>
            <GraphiqueSerie
              titre={`Historique des ${scores.serie.points.length} derniers scores de la zone, en ${scores.unite}`}
              series={[scores.serie]}
              unite={scores.unite}
              formaterX={formaterDateHeure}
            />
            {scores.ecartes > 0 && (
              <p className="text-xs text-muted-foreground">
                {scores.ecartes > 1
                  ? `${scores.ecartes} scores calculés dans une autre unité (autre source) ne sont pas tracés.`
                  : 'Un score calculé dans une autre unité (autre source) n’est pas tracé.'}
              </p>
            )}
          </>
        ) : (
          <EtatVide titre="Aucun score calculé" description="Le premier cycle de calcul remplira cet historique." className="py-6" />
        )}
      </Section>

      {(debits.length > 0 || riviere) && (
        <Section titre={riviere ? `Débits prévus · ${riviere.nom}` : 'Débits prévus'} icone={Waves}>
          {debits.length > 0 ? (
            <GraphiqueSerie
              titre="Débits prévus par jour sur 45 jours, en mètres cubes par seconde, comparés aux seuils de la rivière"
              series={serieDebits}
              seuils={seuilsDebits}
              unite="m³/s"
              formaterX={formaterJourCourt}
              hauteur={180}
            />
          ) : (
            <EtatVide titre="Aucune prévision de débit" description="Aucun débit prévu sur les 45 derniers jours." className="py-6" />
          )}
          {riviere && seuilsDebits.length === 0 && (
            <p className="text-xs text-muted-foreground">Seuils orange et rouge non définis pour cette rivière.</p>
          )}
        </Section>
      )}

      <Section titre="Pluie journalière (45 jours)" icone={CloudRain}>
        {seriesPluie.length > 0 ? (
          <GraphiqueSerie
            titre="Pluie journalière par source sur 45 jours, en millimètres"
            series={seriesPluie}
            unite="mm"
            formaterX={formaterJourCourt}
            hauteur={180}
          />
        ) : (
          <EtatVide titre="Aucune mesure de pluie" description="Aucune mesure de pluie enregistrée sur 45 jours." className="py-6" />
        )}
      </Section>
    </>
  )
}
