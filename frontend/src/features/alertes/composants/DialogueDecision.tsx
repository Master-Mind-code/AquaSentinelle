import { Ban, Loader2, Megaphone, Send, TriangleAlert, Users } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useRef } from 'react'
import { toast } from 'sonner'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Button } from '@/components/ui/button'
import { ApiError, messageErreur } from '@/lib/api'
import { formaterNombre } from '@/lib/format'
import type { Decision, ResultatAlerte, StatAbonnes } from '../api'
import { useDecisionAlerte, useStatsAbonnes } from '../hooks'
import { libelleCanal, type LigneAlerte } from '../modele'
import { BadgeStatut } from './BadgeStatut'
import { CompteAReboursEscalade } from './CompteAReboursEscalade'

export interface DemandeDecision {
  ligne: LigneAlerte
  decision: Decision
}

interface Props {
  demande: DemandeDecision | null
  onFermer: () => void
  /** Fermeture terminée : rendre le focus (`decidee` : l'alerte a quitté la file, viser sa voisine). */
  onRestituerFocus?: (decidee: boolean) => void
}

/**
 * Confirmation explicite d'une décision sur une alerte rouge (DEC-10).
 * - Valider diffuse IMMÉDIATEMENT (SMS, Telegram), dans la requête : on bloque la fermeture
 *   et les boutons tant que la réponse n'est pas revenue.
 * - 409 : un autre opérateur a déjà décidé ; 404 : alerte inconnue ; délai dépassé : état incertain.
 * Le focus initial est sur « Annuler » (comportement par défaut d'AlertDialog) : pas de diffusion par réflexe.
 */
export function DialogueDecision({ demande, onFermer, onRestituerFocus }: Props) {
  const mutation = useDecisionAlerte()
  const enCours = mutation.isPending
  // Issue de la dernière ouverture : sert à choisir où rendre le focus à la fermeture.
  const decidee = useRef(false)

  const fermer = () => {
    if (enCours) return
    decidee.current = false
    mutation.reset()
    onFermer()
  }
  const fermerApresDecision = () => {
    decidee.current = true
    mutation.reset()
    onFermer()
  }

  const confirmer = () => {
    if (!demande || enCours) return
    const { ligne, decision } = demande
    mutation.mutate(
      { id: ligne.id, decision },
      {
        onSuccess: (r) => {
          annoncerResultat(r, ligne)
          fermerApresDecision()
        },
        onError: (e) => {
          if (e instanceof ApiError && e.status === 409) {
            toast.info('Alerte déjà traitée par un autre opérateur', {
              description: `${ligne.zone} : ${e.message}. La liste a été rechargée.`,
            })
            fermerApresDecision()
          } else if (e instanceof ApiError && e.status === 404) {
            toast.error('Alerte introuvable', { description: 'Elle a peut-être été supprimée. La liste a été rechargée.' })
            fermerApresDecision()
          }
          // autres erreurs : affichées dans le dialogue, l'opérateur peut réessayer
        },
      },
    )
  }

  const erreur = mutation.error
  const erreurAffichee =
    erreur && !(erreur instanceof ApiError && (erreur.status === 409 || erreur.status === 404)) ? erreur : null
  const delaiDepasse = erreurAffichee instanceof ApiError && erreurAffichee.estHorsLigne

  return (
    <AlertDialog open={demande !== null} onOpenChange={(ouvert) => !ouvert && fermer()}>
        <AlertDialogContent
          onEscapeKeyDown={(e) => enCours && e.preventDefault()}
          onCloseAutoFocus={(e) => {
            // Pas de déclencheur Radix (dialogue piloté) : sans cela, le focus retomberait sur <body>.
            if (!onRestituerFocus) return
            e.preventDefault()
            onRestituerFocus(decidee.current)
          }}
          aria-busy={enCours}
          overlayClassName="bg-black/40"
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 text-sm shadow-niveau-3 data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-lg motion-reduce:animate-none"
        >
          {demande && (
            <Contenu
              demande={demande}
              enCours={enCours}
              erreur={erreurAffichee}
              delaiDepasse={delaiDepasse}
              onConfirmer={confirmer}
            />
          )}
        </AlertDialogContent>
    </AlertDialog>
  )
}

function Contenu({
  demande: { ligne, decision },
  enCours,
  erreur,
  delaiDepasse,
  onConfirmer,
}: {
  demande: DemandeDecision
  enCours: boolean
  erreur: Error | null
  delaiDepasse: boolean
  onConfirmer: () => void
}) {
  const valider = decision === 'valider'
  const ouverte = ligne.statut === 'en_attente' || ligne.statut === 'escaladee'

  return (
    <>
      <div className="min-w-0 space-y-1 pr-2">
          <AlertDialogTitle className="text-lg leading-tight font-bold text-foreground">
            {valider ? `Diffuser l’alerte rouge à ${ligne.zone} ?` : `Rejeter l’alerte rouge de ${ligne.zone} ?`}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm text-wrap text-muted-foreground md:text-wrap">
            {valider
              ? 'Le message ci-dessous part immédiatement par SMS et Telegram aux abonnés de la zone. Une diffusion ne peut pas être annulée.'
              : 'Aucun message ne sera envoyé aux abonnés. La décision est enregistrée à votre nom dans le journal.'}
          </AlertDialogDescription>
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-lg border bg-surface-2 p-3">
        <dt className="text-xs font-medium text-muted-foreground">Zone</dt>
        <dd className="font-semibold text-foreground">{ligne.zone}</dd>
        <dt className="text-xs font-medium text-muted-foreground">Niveau</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <NiveauBadge niveau={ligne.niveau} variante="plein" taille="sm" />
          <BadgeStatut statut={ligne.statut} />
        </dd>
        {valider && (
          <>
            <dt className="self-start text-xs font-medium text-muted-foreground">Destinataires</dt>
            <dd>
              <Audience zoneId={ligne.zone_id} />
            </dd>
          </>
        )}
      </dl>

      {ouverte && <CompteAReboursEscalade creeLe={ligne.cree_le} statut={ligne.statut} escaladeeLe={ligne.escaladee_le} escaladePrevueLe={ligne.escalade_prevue_le} />}

      <figure className="space-y-1">
        <figcaption className="text-xs font-medium text-muted-foreground">
          {valider ? 'Message diffusé' : 'Message qui ne sera pas diffusé'}
        </figcaption>
        <blockquote className="rounded-md border-l-4 border-niveau-rouge bg-card p-3 text-sm leading-relaxed text-foreground">
          {ligne.texte}
        </blockquote>
      </figure>

      {enCours && valider && (
        <p role="status" className="flex items-center gap-2 rounded-md bg-primary-soft p-3 text-sm text-primary-soft-foreground">
          <Loader2 aria-hidden className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          Diffusion en cours (SMS, Telegram)… Cela peut prendre plusieurs secondes : ne fermez pas la page.
        </p>
      )}

      {erreur && (
        <div role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-niveau-rouge-fond p-3 text-sm text-niveau-rouge-encre">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">{delaiDepasse ? 'Aucune réponse du serveur' : 'La décision n’a pas abouti'}</p>
            <p>
              {delaiDepasse && valider
                ? 'La diffusion a pu commencer malgré tout. L’état de l’alerte est rechargé : vérifiez-le avant de réessayer. Le serveur refuse toute seconde décision, il n’y aura pas de double envoi.'
                : messageErreur(erreur)}
            </p>
          </div>
        </div>
      )}

      <AlertDialogFooter className="-mx-5 -mb-5">
        <AlertDialogCancel size="lg" disabled={enCours}>
          Annuler
        </AlertDialogCancel>
        {/* Pas d'AlertDialogAction : il fermerait le dialogue avant la fin de la requête. */}
        <Button
          variant={valider ? 'urgence' : 'secondary'}
          size="lg"
          onClick={onConfirmer}
          disabled={enCours}
          aria-disabled={enCours}
        >
          {enCours ? (
            <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
          ) : valider ? (
            <Send aria-hidden />
          ) : (
            <Ban aria-hidden />
          )}
          {enCours
            ? valider
              ? 'Diffusion en cours…'
              : 'Rejet en cours…'
            : erreur
              ? 'Réessayer'
              : valider
                ? 'Valider et diffuser'
                : 'Rejeter l’alerte'}
        </Button>
      </AlertDialogFooter>
    </>
  )
}

/**
 * Audience estimée : abonnés actifs de la zone par canal (GET /abonnes, jointure par zone_id) et
 * canal Telegram public de la zone. Seules les zones ayant au moins un abonné figurent dans la réponse :
 * sans ligne, on ne sait pas si un canal public est configuré.
 */
function Audience({ zoneId }: { zoneId: string }) {
  const requete = useStatsAbonnes()
  if (requete.isPending) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" /> Comptage des abonnés…
      </span>
    )
  }
  if (requete.isError) return <span className="text-muted-foreground">Nombre d’abonnés indisponible.</span>
  const zone: StatAbonnes[] = requete.data.filter((s) => s.zone_id === zoneId)
  const lignes = zone.filter((s) => s.actifs > 0)
  const total = lignes.reduce((n, s) => n + s.actifs, 0)
  const canalPublic = zone.length > 0 ? zone.some((s) => s.canal_telegram_zone) : null
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-center gap-x-1.5 font-semibold text-foreground">
        <Users aria-hidden className="size-4 text-muted-foreground" />
        <span className="chiffres">{formaterNombre(total)}</span> abonné{total > 1 ? 's' : ''} actif{total > 1 ? 's' : ''}
        {lignes.length > 0 && (
          <span className="font-normal text-muted-foreground">
            ({lignes.map((s) => `${libelleCanal(s.canal)} ${formaterNombre(s.actifs)}`).join(', ')})
          </span>
        )}
      </p>
      <p className="flex items-center gap-1.5 text-foreground">
        <Megaphone aria-hidden className="size-4 text-muted-foreground" />
        {canalPublic === null
          ? 'Canal Telegram public de la zone : non renseigné ici (aucun abonné).'
          : canalPublic
            ? 'Publiée aussi sur le canal Telegram public de la zone.'
            : 'Pas de canal Telegram public pour cette zone.'}
      </p>
      <p className="text-xs text-muted-foreground">Envois limités par l’anti-doublon et le plafond journalier.</p>
    </div>
  )
}

function annoncerResultat(r: ResultatAlerte, ligne: LigneAlerte) {
  if (r.alerte.statut === 'rejetee' || !r.diffusion) {
    toast.success(`Alerte de ${ligne.zone} rejetée`, { description: 'Aucun message envoyé. Décision journalisée.' })
    return
  }
  const { ok, echec, bloque_doublon, bloque_plafond } = r.diffusion
  const bloques = bloque_doublon + bloque_plafond
  const parties = [`${formaterNombre(ok)} livré${ok > 1 ? 's' : ''}`]
  if (echec) parties.push(`${formaterNombre(echec)} échec${echec > 1 ? 's' : ''}`)
  if (bloque_doublon) parties.push(`${formaterNombre(bloque_doublon)} ${bloque_doublon > 1 ? 'bloqués' : 'bloqué'} (doublon)`)
  if (bloque_plafond) parties.push(`${formaterNombre(bloque_plafond)} ${bloque_plafond > 1 ? 'bloqués' : 'bloqué'} (plafond du jour)`)
  const description = parties.join(' · ')
  if (ok + echec + bloques === 0) {
    toast.warning(`Alerte de ${ligne.zone} validée, aucun destinataire`, {
      description: 'Aucun abonné actif ni canal public : rien n’a été envoyé hors console.',
    })
  } else if (echec > 0) {
    toast.warning(`Alerte de ${ligne.zone} diffusée avec des échecs`, { description })
  } else {
    toast.success(`Alerte de ${ligne.zone} diffusée`, { description })
  }
}
