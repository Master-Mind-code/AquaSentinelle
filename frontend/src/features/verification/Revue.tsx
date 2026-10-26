import { Check, ChevronLeft, ChevronRight, CircleCheckBig, ExternalLink, MapPin, X, type LucideIcon } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { INSECABLE, formaterDateHeure, formaterJourIso, formaterNombre } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Classe, ObservationAVerifier, ReleveAVerifier, SignalementAVerifier } from './api'
import { AvisIAPanneau } from './AvisIAPanneau'
import { ClasseBadge } from './ClasseBadge'
import { CLASSES, formaterFiabilite, lienCarte, ORDRE_CLASSES } from './libelles'
import { PhotoAgrandissable } from './PhotoAgrandissable'

/* ------------------------------------------------------------------ */
/* Briques communes                                                    */
/* ------------------------------------------------------------------ */

const oui = (v: boolean | null) => (v == null ? '—' : v ? 'oui' : 'non')

function relais(pseudo: string | null, fiabilite: number | null) {
  const f = formaterFiabilite(fiabilite)
  return (
    <>
      {pseudo ?? 'anonyme'}
      {f && <span className="chiffres text-muted-foreground"> · fiabilité {f}</span>}
    </>
  )
}

/** Fiche clé / valeur : libellé gris à gauche, valeur en encre. */
function Fiche({ lignes }: { lignes: [string, ReactNode][] }) {
  return (
    <dl className="divide-y rounded-xl border bg-card px-4 text-sm">
      {lignes.map(([cle, valeur]) => (
        <div key={cle} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="shrink-0 text-muted-foreground">{cle}</dt>
          <dd className="min-w-0 text-right font-medium text-foreground">{valeur}</dd>
        </div>
      ))}
    </dl>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-1 hidden rounded-sm border border-current/30 px-1 font-sans text-xs leading-4 opacity-80 sm:inline">
      {children}
    </kbd>
  )
}

export interface ActionDecision {
  cle: string
  libelle: string
  raccourci: string
  icone: LucideIcon
  variante: 'default' | 'destructive' | 'outline'
  onClick: () => void
}

interface EnTeteRevueProps {
  titre: string
  sousTitre: ReactNode
  position: { index: number; total: number }
  onPrecedent: () => void
  onSuivant: () => void
  actions: ActionDecision[]
  refTitre: RefObject<HTMLHeadingElement | null>
  enCours: boolean
}

/** Titre de l'élément, navigation précédent / suivant et barre de décision (toujours visible en haut). */
function EnTeteRevue({ titre, sousTitre, position, onPrecedent, onSuivant, actions, refTitre, enCours }: EnTeteRevueProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titre-revue" ref={refTitre} tabIndex={-1} className="text-xl font-semibold text-foreground outline-none">
            {titre}
          </h2>
          <p className="text-sm text-muted-foreground">{sousTitre}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onPrecedent}
            disabled={position.index <= 0}
            aria-label="Élément précédent"
            aria-keyshortcuts="K ArrowUp"
          >
            <ChevronLeft aria-hidden />
          </Button>
          <span className="chiffres min-w-14 text-center text-sm text-muted-foreground" aria-live="polite">
            {position.index + 1} / {position.total}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={onSuivant}
            disabled={position.index >= position.total - 1}
            aria-label="Élément suivant"
            aria-keyshortcuts="J ArrowDown"
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
      <div role="group" aria-label="Décision" className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a.cle}
            variant={a.variante}
            className="h-10 min-w-28"
            onClick={a.onClick}
            disabled={enCours}
            aria-keyshortcuts={a.raccourci.toUpperCase()}
          >
            <a.icone aria-hidden />
            {a.libelle}
            <Kbd>{a.raccourci.toUpperCase()}</Kbd>
          </Button>
        ))}
      </div>
    </div>
  )
}

interface NavigationRevue {
  position: { index: number; total: number }
  onPrecedent: () => void
  onSuivant: () => void
  refTitre: RefObject<HTMLHeadingElement | null>
  enCours: boolean
  photoOuverte: boolean
  onPhotoOuverteChange: (o: boolean) => void
}

/* ------------------------------------------------------------------ */
/* Photo d'un point de contrôle                                        */
/* ------------------------------------------------------------------ */

export interface RevueObservationProps extends NavigationRevue {
  observation: ObservationAVerifier
  /** Requalification choisie par l'opérateur (null : garder la classe retenue). */
  correction: Classe | null
  onCorrection: (c: Classe | null) => void
  onDecider: (decision: 'valide' | 'rejete') => void
}

export function RevueObservation({ observation: o, correction, onCorrection, onDecider, ...nav }: RevueObservationProps) {
  const alt = `Photo du caniveau au point ${o.point_id} (${o.zone_id}), envoyée par ${o.pseudo ?? 'un relais anonyme'} le ${formaterDateHeure(o.recu_le)}`
  const libelleValider = correction ? `Valider en « ${CLASSES[correction]} »` : 'Valider'
  return (
    <article aria-labelledby="titre-revue" className="space-y-4">
      <EnTeteRevue
        {...nav}
        titre={`Point ${o.point_id}`}
        sousTitre={
          <>
            {o.zone_id} · reçue le {formaterDateHeure(o.recu_le)}
            {o.demo && <span className="ml-2 rounded-sm border px-1.5 text-xs font-semibold">Démo</span>}
          </>
        }
        actions={[
          { cle: 'v', libelle: libelleValider, raccourci: 'v', icone: Check, variante: 'default', onClick: () => onDecider('valide') },
          { cle: 'r', libelle: 'Rejeter', raccourci: 'r', icone: X, variante: 'destructive', onClick: () => onDecider('rejete') },
        ]}
      />

      <ChoixClasse retenue={o.classe} correction={correction} onCorrection={onCorrection} />

      {o.motif && (
        <p className="rounded-lg border bg-surface-2 px-3 py-2 text-sm">
          <span className="font-semibold">Pourquoi cette photo vous est soumise : </span>
          {o.motif}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <PhotoAgrandissable
            src={o.photo}
            alt={alt}
            titre={`Point ${o.point_id} · ${o.zone_id}`}
            ouvert={nav.photoOuverte}
            onOuvertChange={nav.onPhotoOuverteChange}
          />
          <Fiche
            lignes={[
              ['Point de contrôle', `${o.point_id} (${o.zone_id})`],
              ['Description du point', o.description ?? <span className="text-muted-foreground">Non renseignée</span>],
              [
                'Position',
                <a
                  href={lienCarte(o.lat, o.lon)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chiffres inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                >
                  <MapPin aria-hidden className="size-3.5" />
                  {o.lat.toFixed(5)}, {o.lon.toFixed(5)}
                  <ExternalLink aria-hidden className="size-3" />
                  <span className="sr-only">(OpenStreetMap, nouvel onglet)</span>
                </a>,
              ],
              ['Reçue le', <span className="chiffres">{formaterDateHeure(o.recu_le)}</span>],
              ['Relais', relais(o.pseudo, o.fiabilite)],
              ['Eau stagnante', oui(o.eau_stagnante)],
              ['Déchets visibles', oui(o.dechets_visibles)],
              ['Classe retenue à ce stade', <ClasseBadge classe={o.classe} vide="Aucune" />],
            ]}
          />
        </div>
        <AvisIAPanneau observation={o} />
      </div>
    </article>
  )
}

/** Garder la classe retenue ou la corriger (champ `classe` de la décision). Raccourcis 0, 1, 2, 3. */
function ChoixClasse({
  retenue,
  correction,
  onCorrection,
}: {
  retenue: Classe | null
  correction: Classe | null
  onCorrection: (c: Classe | null) => void
}) {
  const options: { valeur: Classe | null; libelle: string; touche: string }[] = [
    { valeur: null, libelle: `Garder : ${retenue ? CLASSES[retenue] : 'sans classe'}`, touche: '0' },
    ...ORDRE_CLASSES.filter((c) => c !== retenue).map((c) => ({
      valeur: c,
      libelle: `Corriger : ${CLASSES[c]}`,
      touche: String(ORDRE_CLASSES.indexOf(c) + 1),
    })),
  ]
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Classe enregistrée avec la décision</legend>
      <div role="radiogroup" aria-label="Classe enregistrée" className="flex flex-wrap gap-2">
        {options.map((o) => {
          const choisi = o.valeur === correction
          return (
            <label
              key={o.touche}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                choisi ? 'border-primary bg-primary-soft font-semibold text-primary-soft-foreground' : 'hover:bg-surface-2',
              )}
            >
              <input
                type="radio"
                name="classe-decision"
                className="sr-only"
                checked={choisi}
                onChange={() => onCorrection(o.valeur)}
                aria-keyshortcuts={o.touche}
              />
              {o.libelle}
              <kbd className="hidden font-sans text-xs text-muted-foreground sm:inline">{o.touche}</kbd>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/* ------------------------------------------------------------------ */
/* Signalement libre géolocalisé                                       */
/* ------------------------------------------------------------------ */

export interface RevueSignalementProps extends NavigationRevue {
  signalement: SignalementAVerifier
  onDecider: (decision: 'valide' | 'rejete' | 'resolu') => void
}

export function RevueSignalement({ signalement: s, onDecider, ...nav }: RevueSignalementProps) {
  const lieu = s.zone ?? 'zone inconnue'
  return (
    <article aria-labelledby="titre-revue" className="space-y-4">
      <EnTeteRevue
        {...nav}
        titre={`${s.libelle} · ${lieu}`}
        sousTitre={`Reçu le ${formaterDateHeure(s.recu_le)} · expire le ${formaterDateHeure(s.expire_le)}`}
        actions={[
          { cle: 'v', libelle: 'Valider et afficher', raccourci: 'v', icone: Check, variante: 'default', onClick: () => onDecider('valide') },
          { cle: 'r', libelle: 'Rejeter', raccourci: 'r', icone: X, variante: 'destructive', onClick: () => onDecider('rejete') },
          { cle: 'm', libelle: 'Marquer résolu', raccourci: 'm', icone: CircleCheckBig, variante: 'outline', onClick: () => onDecider('resolu') },
        ]}
      />
      {s.motif && (
        <p className="rounded-lg border bg-surface-2 px-3 py-2 text-sm">
          <span className="font-semibold">Pourquoi ce signalement vous est soumis : </span>
          {s.motif}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <PhotoAgrandissable
          src={s.photo}
          alt={`Photo du signalement « ${s.libelle} » à ${lieu}, envoyée par ${s.pseudo ?? 'un habitant anonyme'}`}
          titre={`${s.libelle} · ${lieu}`}
          ouvert={nav.photoOuverte}
          onOuvertChange={nav.onPhotoOuverteChange}
        />
        <div className="space-y-4">
          {s.description ? (
            <blockquote className="rounded-xl border bg-card px-4 py-3 text-sm">« {s.description} »</blockquote>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">Aucune description.</p>
          )}
          <Fiche
            lignes={[
              ['Type', s.libelle],
              ['Zone', lieu],
              [
                'Position',
                <a
                  href={lienCarte(s.lat, s.lon)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chiffres inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                >
                  <MapPin aria-hidden className="size-3.5" />
                  {s.lat.toFixed(5)}, {s.lon.toFixed(5)}
                  {s.precision_m != null && ` (±${INSECABLE}${Math.round(s.precision_m)}${INSECABLE}m)`}
                  <ExternalLink aria-hidden className="size-3" />
                  <span className="sr-only">(OpenStreetMap, nouvel onglet)</span>
                </a>,
              ],
              ['Signalé par', relais(s.pseudo, s.fiabilite)],
              ['Reçu le', <span className="chiffres">{formaterDateHeure(s.recu_le)}</span>],
              ['Expire le', <span className="chiffres">{formaterDateHeure(s.expire_le)}</span>],
            ]}
          />
          <p className="text-xs text-muted-foreground">
            Validé automatiquement si un 2e habitant signale la même chose à moins de 300 m, ou si le relais est fiable
            (≥ 0,8). Validé, il apparaît sur la carte publique : une fausse inondation ferait fuir des habitants pour rien.
          </p>
        </div>
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Relevé de pluviomètre                                               */
/* ------------------------------------------------------------------ */

export interface RevueReleveProps extends Omit<NavigationRevue, 'photoOuverte' | 'onPhotoOuverteChange'> {
  releve: ReleveAVerifier
  onDecider: (decision: 'valide' | 'rejete') => void
}

export function RevueReleve({ releve: v, onDecider, ...nav }: RevueReleveProps) {
  return (
    <article aria-labelledby="titre-revue" className="space-y-4">
      <EnTeteRevue
        {...nav}
        titre={`${v.zone} · ${formaterJourIso(v.jour)}`}
        sousTitre={`Relevé reçu le ${formaterDateHeure(v.recu_le)}`}
        actions={[
          { cle: 'v', libelle: 'Valider', raccourci: 'v', icone: Check, variante: 'default', onClick: () => onDecider('valide') },
          { cle: 'r', libelle: 'Rejeter', raccourci: 'r', icone: X, variante: 'destructive', onClick: () => onDecider('rejete') },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-card px-4 py-4">
          <p className="text-sm text-muted-foreground">Pluie relevée sur 24 h</p>
          <p className="chiffres text-metric font-bold text-foreground">
            {formaterNombre(v.pluie_mm)}
            <span className="ml-1 text-sm font-semibold text-muted-foreground">mm</span>
          </p>
          {v.motif && <p className="mt-2 text-sm">{v.motif}</p>}
        </div>
        <Fiche
          lignes={[
            ['Zone', v.zone],
            ['Jour du relevé', <span className="chiffres">{formaterJourIso(v.jour)}</span>],
            ['Relais', relais(v.pseudo, v.fiabilite)],
            ['Reçu le', <span className="chiffres">{formaterDateHeure(v.recu_le)}</span>],
          ]}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Au-dessus de 35 mm, un relevé n'entre dans le score que s'il vient d'un relais fiable, s'il concorde avec un 2e
        relevé du jour ou si vous le validez.
      </p>
    </article>
  )
}
