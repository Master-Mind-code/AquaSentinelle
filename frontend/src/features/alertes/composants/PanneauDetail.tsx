import { Ban, Send } from 'lucide-react'
import type { ReactNode } from 'react'
import { EtatErreur } from '@/components/partages/EtatErreur'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formaterDateHeure } from '@/lib/format'
import type { Alerte, Decision } from '../api'
import { useDetailAlerte } from '../hooks'
import { STATUTS_OUVERTS, type LigneAlerte } from '../modele'
import { BadgeStatut } from './BadgeStatut'
import { CompteAReboursEscalade } from './CompteAReboursEscalade'
import { ExplicationDeclenchement } from './ExplicationDeclenchement'
import { HistoriqueEnvois } from './HistoriqueEnvois'

interface Props {
  id: number
  /** Ligne déjà connue par la liste (affichage immédiat avant le détail). */
  ligne: LigneAlerte | null
  onDecider: (ligne: LigneAlerte, decision: Decision) => void
  /** Identifiant du titre, pour aria-labelledby du conteneur (panneau ou feuille). */
  idTitre: string
}

/** Détail d'une alerte : décision, explication du déclenchement, message, chronologie, envois. */
export function PanneauDetail({ id, ligne, onDecider, idTitre }: Props) {
  const detail = useDetailAlerte(id)
  const alerte: Alerte | null = detail.data?.alerte ?? ligne?.traitee ?? null

  // Ligne de travail : celle de la liste, sinon reconstruite depuis le détail (lien direct ?alerte=…).
  const courante: LigneAlerte | null =
    ligne ??
    (alerte && {
      id: alerte.id,
      zone_id: alerte.zone_id,
      zone: alerte.zone,
      niveau: alerte.niveau,
      statut: alerte.statut,
      texte: alerte.texte,
      cree_le: alerte.cree_le,
      escaladee_le: alerte.escaladee_le,
      escalade_prevue_le: null,
      pluie_24h_mm: null,
      entrees: null,
      traitee: alerte,
    })

  if (!courante) {
    if (detail.isError) {
      const introuvable = detail.error instanceof ApiError && detail.error.status === 404
      return (
        <EtatErreur
          titre={introuvable ? 'Alerte introuvable' : 'Détail indisponible'}
          erreur={detail.error}
          onReessayer={introuvable ? undefined : () => void detail.refetch()}
        />
      )
    }
    return <SqueletteDetail />
  }

  // Le statut le plus frais l'emporte (le détail est relu après chaque décision).
  const statut = alerte?.statut ?? courante.statut
  const ouverte = STATUTS_OUVERTS.has(statut)
  const ligneAJour = { ...courante, statut }
  // La liste ne porte l'explication que pour une alerte en attente ; le détail la fournit dans tous les cas.
  const entrees = detail.data?.entrees ?? courante.entrees

  return (
    <article aria-labelledby={idTitre} className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={courante.niveau} variante="plein" />
          <BadgeStatut statut={statut} />
          <span className="chiffres text-xs text-muted-foreground">Alerte n° {courante.id}</span>
        </div>
        <h2 id={idTitre} tabIndex={-1} className="text-xl font-bold text-foreground">
          {courante.zone}
        </h2>
        <p className="text-sm text-muted-foreground">
          Proposée le <time dateTime={courante.cree_le}>{formaterDateHeure(courante.cree_le)}</time>
        </p>
      </header>

      {ouverte && (
        <div className="space-y-3 rounded-lg border border-niveau-rouge/40 bg-niveau-rouge-fond/40 p-4">
          <CompteAReboursEscalade creeLe={courante.cree_le} statut={statut} escaladeeLe={courante.escaladee_le} escaladePrevueLe={courante.escalade_prevue_le} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" size="lg" onClick={() => onDecider(ligneAJour, 'rejeter')}>
              <Ban aria-hidden />
              Rejeter…
            </Button>
            <Button variant="urgence" size="lg" onClick={() => onDecider(ligneAJour, 'valider')}>
              <Send aria-hidden />
              Valider et diffuser…
            </Button>
          </div>
        </div>
      )}

      <Section titre="Pourquoi cette alerte">
        {entrees === null && detail.isPending ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          <ExplicationDeclenchement entrees={entrees} valeurRepli={courante.pluie_24h_mm} />
        )}
      </Section>

      <Section titre={statut === 'envoyee' ? 'Message diffusé' : 'Message proposé'}>
        <blockquote className="rounded-md border-l-4 border-niveau-rouge bg-surface-2 p-3 text-sm leading-relaxed text-foreground">
          {courante.texte}
        </blockquote>
      </Section>

      <Section titre="Chronologie">
        {alerte || courante.traitee ? (
          <Chronologie alerte={(alerte ?? courante.traitee) as Alerte} />
        ) : detail.isError ? (
          <ErreurBloc onReessayer={() => void detail.refetch()} />
        ) : (
          <Skeleton className="h-20 w-full" />
        )}
      </Section>

      <Section titre="Envois">
        {detail.isPending ? (
          <div className="space-y-2" aria-hidden>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : detail.isError ? (
          <ErreurBloc onReessayer={() => void detail.refetch()} />
        ) : (
          <HistoriqueEnvois alerte={detail.data.alerte} envois={detail.data.envois} />
        )}
      </Section>
    </article>
  )
}

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">{titre}</h3>
      {children}
    </section>
  )
}

function ErreurBloc({ onReessayer }: { onReessayer: () => void }) {
  return (
    <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      Le journal de cette alerte n’a pas pu être chargé.
      <Button variant="link" className="h-auto p-0" onClick={onReessayer}>
        Réessayer
      </Button>
    </p>
  )
}

/** Étapes réellement horodatées par le système, dans l'ordre. */
function Chronologie({ alerte: a }: { alerte: Alerte }) {
  const etapes: { cle: string; libelle: string; le: string | null }[] = [
    { cle: 'cree', libelle: 'Proposée par le calcul de risque', le: a.cree_le },
  ]
  if (a.escaladee_le) etapes.push({ cle: 'escalade', libelle: 'Escaladée : administrateurs relancés', le: a.escaladee_le })
  if (a.validee_le) {
    etapes.push({
      cle: 'decision',
      libelle: `${a.statut === 'rejetee' ? 'Rejetée' : 'Validée'} par ${a.validee_par ?? 'un opérateur'}`,
      le: a.validee_le,
    })
  }
  if (a.envoyee_le) {
    etapes.push({
      cle: 'envoi',
      libelle: a.validee_par ? 'Diffusée' : 'Diffusée automatiquement (orange ou retour au vert)',
      le: a.envoyee_le,
    })
  }
  if (a.statut === 'annulee') etapes.push({ cle: 'annule', libelle: 'Annulée : le niveau est redescendu avant validation', le: null })

  return (
    <ol className="space-y-2 border-l pl-4">
      {etapes.map((e) => (
        <li key={e.cle} className="relative text-sm">
          <span aria-hidden className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-muted-foreground" />
          <span className="text-foreground">{e.libelle}</span>
          {e.le && (
            <time dateTime={e.le} className="chiffres ml-2 text-xs text-muted-foreground">
              {formaterDateHeure(e.le)}
            </time>
          )}
        </li>
      ))}
    </ol>
  )
}

function SqueletteDetail() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}
