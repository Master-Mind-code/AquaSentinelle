import { CircleCheck, SearchX } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router'
import { EtatVide } from '@/components/partages/EtatVide'
import { EtatsRequete } from '@/components/partages/EtatsRequete'
import { PageHeader } from '@/components/partages/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AideRaccourcis } from './AideRaccourcis'
import type { Classe, Decision, FileVerification } from './api'
import { BandeauIA } from './BandeauIA'
import { FileTravail } from './FileTravail'
import { LIBELLE_ONGLET, lignes, ONGLETS, resoudreSelection, type Onglet, type Selection } from './file'
import { DecisionsRecentes, TableauRelais } from './Historique'
import { useAnnulation, useDecision, useFileVerification, type CibleAnnulation, type DerniereDecision } from './hooks'
import { cleDecision, estAlerteIA, estAnnulable, ORDRE_CLASSES } from './libelles'
import { RevueObservation, RevueReleve, RevueSignalement } from './Revue'
import { useRaccourcis } from './useRaccourcis'

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`

const VIDE: Record<Onglet, { titre: string; description: string }> = {
  observations: {
    titre: 'Aucune photo de caniveau à vérifier',
    description: 'Les photos des relais qui demandent un regard humain (désaccord avec l’IA, classe à confirmer) arriveront ici.',
  },
  signalements: {
    titre: 'Aucun signalement en attente',
    description: 'Les signalements isolés (route inondée, danger…) non confirmés par un 2e habitant arriveront ici.',
  },
  releves: {
    titre: 'Aucun relevé de pluviomètre en attente',
    description: 'Les relevés forts (au-dessus de 35 mm) non confirmés arriveront ici.',
  },
}

const SELECTION_INITIALE: Record<Onglet, Selection> = {
  observations: { id: null, index: 0 },
  signalements: { id: null, index: 0 },
  releves: { id: null, index: 0 },
}

const compte = (f: FileVerification, o: Onglet) => f[o].length

/** Délai minimal entre deux décisions : une double frappe ne traite pas deux éléments d'un coup. */
const DELAI_ENTRE_DECISIONS_MS = 300
/** Touches de navigation : la répétition du clavier (touche maintenue) y reste permise. */
const TOUCHES_REPETABLES = ['j', 'k', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'] as const

function constat(f: FileVerification): string {
  const total = f.observations.length + f.signalements.length + f.releves.length
  if (total === 0) return 'Rien n’attend de décision : toutes les photos, signalements et relevés reçus ont été traités.'
  const parts = [
    pluriel(f.observations.length, 'photo', 'photos'),
    pluriel(f.signalements.length, 'signalement', 'signalements'),
    pluriel(f.releves.length, 'relevé', 'relevés'),
  ].join(', ')
  const desaccords = f.observations.filter(estAlerteIA).length
  const suite = desaccords > 0 ? ` Dont ${pluriel(desaccords, 'désaccord net', 'désaccords nets')} entre relais et IA.` : ''
  return `${parts} attendent votre décision.${suite} L’IA aide, la décision reste la vôtre.`
}

/**
 * Vérification photos & IA (/verification). File de travail à onglets (photos de caniveaux, signalements libres,
 * relevés de pluviomètre), revue d'un élément avec l'avis de l'IA, décision optimiste et passage automatique
 * à l'élément suivant, raccourcis clavier, décisions récentes et relais.
 */
export default function PageVerification() {
  const requete = useFileVerification()
  const annulation = useAnnulation()
  const annuler = annulation.mutate
  // Dernière décision prise dans cette session (raccourci U), en plus de la colonne « Décisions récentes ».
  const [derniere, setDerniere] = useState<DerniereDecision | null>(null)
  const decision = useDecision({ annuler: (c) => annuler(c), surEnregistree: setDerniere })
  const f = requete.data

  // Onglet dans l'URL (?onglet=signalements) : lien direct, retour arrière, rechargement.
  // Liens profonds (depuis la cartographie) : ?point=<point_id> ouvre la photo à vérifier de ce point,
  // ?signalement=<id> ouvre ce signalement. Ils valent tant que l'opérateur n'a pas navigué dans l'onglet.
  const [params, setParams] = useSearchParams()
  const brut = params.get('onglet')
  const lienPoint = params.get('point')
  const lienSignalement = Number(params.get('signalement'))
  const ongletLien: Onglet | null =
    Number.isInteger(lienSignalement) && lienSignalement > 0 ? 'signalements' : lienPoint ? 'observations' : null
  const ongletChoisi = ONGLETS.find((o) => o === brut) ?? ongletLien
  const setOngletChoisi = (o: Onglet) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.set('onglet', o)
        return n
      },
      { replace: true },
    )
  const [selections, setSelections] = useState(SELECTION_INITIALE)
  const [correction, setCorrection] = useState<{ id: number; classe: Classe | null } | null>(null)
  const [photoOuverte, setPhotoOuverte] = useState<string | null>(null)
  const [aide, setAide] = useState(false)
  const refTitre = useRef<HTMLHeadingElement>(null)

  // Tant que l'opérateur n'a pas choisi, on ouvre le premier onglet qui a du travail.
  const onglet: Onglet = ongletChoisi ?? (f ? (ONGLETS.find((o) => compte(f, o) > 0) ?? 'observations') : 'observations')
  const liste = useMemo(() => (f ? lignes(f, onglet) : []), [f, onglet])
  const lienActif = onglet === ongletLien && selections[onglet] === SELECTION_INITIALE[onglet]
  const idLien = !lienActif
    ? null
    : onglet === 'signalements'
      ? lienSignalement
      : (f?.observations.find((o) => o.point_id === lienPoint)?.id ?? null)
  // Lien vers un élément déjà traité ou inconnu : on le dit, au lieu d'ouvrir silencieusement un autre élément.
  const lienIntrouvable = lienActif && f !== undefined && (idLien === null || !liste.some((e) => e.id === idLien))
  const libelleLien = onglet === 'signalements' ? `Signalement n° ${lienSignalement}` : `Photo du point ${lienPoint ?? ''}`
  const oublierLien = () =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('point')
        n.delete('signalement')
        n.set('onglet', onglet)
        return n
      },
      { replace: true },
    )
  const index = lienIntrouvable
    ? -1
    : resoudreSelection(liste, idLien === null ? selections[onglet] : { id: idLien, index: 0 })
  const courant = index >= 0 ? liste[index] : null
  const cleCourante = courant ? `${onglet}-${courant.id}` : null

  const observation = onglet === 'observations' && courant ? f?.observations.find((o) => o.id === courant.id) : undefined
  const signalement = onglet === 'signalements' && courant ? f?.signalements.find((s) => s.id === courant.id) : undefined
  const releve = onglet === 'releves' && courant ? f?.releves.find((v) => v.id === courant.id) : undefined
  const classeCorrigee = correction && observation && correction.id === observation.id ? correction.classe : null

  const choisir = (i: number) => {
    const cible = liste[i]
    if (!cible) return
    setSelections((s) => ({ ...s, [onglet]: { id: cible.id, index: i } }))
  }
  const suivant = () => choisir(Math.min(index + 1, liste.length - 1))
  const precedent = () => choisir(Math.max(index - 1, 0))

  // Verrou de décision : pas de nouvelle décision tant que la précédente n'a pas reçu la réponse du serveur,
  // ni moins de 300 ms après elle (double frappe). Le rythme normal (une décision, un regard, la suivante) est intact.
  const verrou = useRef({ enVol: false, depuis: 0 })
  const decider = (choix: 'valide' | 'rejete' | 'resolu') => {
    if (!courant) return
    const maintenant = Date.now()
    if (verrou.current.enVol) {
      toast.info('Décision précédente en cours d’enregistrement…', {
        id: 'decision-en-vol',
        description: 'Réessayez dans un instant.',
      })
      return
    }
    if (maintenant - verrou.current.depuis < DELAI_ENTRE_DECISIONS_MS) return
    let d: Decision
    if (onglet === 'observations') {
      if (choix === 'resolu') return
      d = { type: 'observation', id: courant.id, decision: choix, classe: classeCorrigee }
    } else if (onglet === 'signalements') {
      d = { type: 'signalement', id: courant.id, decision: choix }
    } else {
      if (choix === 'resolu') return
      d = { type: 'releve', id: courant.id, decision: choix }
    }
    // L'élément quitte la file (mise à jour optimiste) : on reste au même rang, donc sur le suivant.
    setSelections((s) => ({ ...s, [onglet]: { id: liste[index + 1]?.id ?? null, index } }))
    setPhotoOuverte(null)
    verrou.current = { enVol: true, depuis: maintenant }
    decision.mutate(
      { ...d, libelle: courant.titre },
      {
        onSettled: () => {
          verrou.current.enVol = false
        },
      },
    )
  }

  /** U : annule la dernière décision encore annulable (celle de la session, sinon la plus récente de la liste). */
  const annulerDerniere = () => {
    const maintenant = Date.now()
    let cible: CibleAnnulation | null = derniere && derniere.jusqu > maintenant ? derniere : null
    if (!cible) {
      const recente = f?.decisions_recentes.find((d) => estAnnulable(d, maintenant))
      if (recente) cible = { type: recente.type, id: recente.id, libelle: recente.libelle }
    }
    if (!cible) {
      toast.info('Aucune décision à annuler', { description: 'Seules vos décisions des 2 dernières minutes peuvent l’être.' })
      return
    }
    if (annulation.isPending) return
    setDerniere(null)
    annuler(cible)
  }

  const corriger = (classe: Classe | null) => {
    if (observation) setCorrection({ id: observation.id, classe: classe === observation.classe ? null : classe })
  }

  useRaccourcis(
    {
      v: () => decider('valide'),
      r: () => decider('rejete'),
      m: onglet === 'signalements' ? () => decider('resolu') : undefined,
      j: suivant,
      ArrowDown: suivant,
      ArrowRight: suivant,
      k: precedent,
      ArrowUp: precedent,
      ArrowLeft: precedent,
      z: () => {
        if (courant?.photo && cleCourante) setPhotoOuverte(cleCourante)
      },
      '0': () => corriger(null),
      '1': () => corriger(ORDRE_CLASSES[0]),
      '2': () => corriger(ORDRE_CLASSES[1]),
      '3': () => corriger(ORDRE_CLASSES[2]),
      u: annulerDerniere,
      '?': () => setAide(true),
    },
    Boolean(f),
    TOUCHES_REPETABLES,
  )

  const navigation = {
    position: { index, total: liste.length },
    onPrecedent: precedent,
    onSuivant: suivant,
    refTitre,
    enCours: false,
    photoOuverte: photoOuverte !== null && photoOuverte === cleCourante,
    onPhotoOuverteChange: (o: boolean) => setPhotoOuverte(o ? cleCourante : null),
  }

  return (
    <div className="space-y-5">
      <PageHeader
        titre="Vérification photos & IA"
        description={
          f
            ? constat(f)
            : 'Photos des relais, signalements des habitants et relevés de pluviomètre. L’IA aide, la décision reste la vôtre.'
        }
        actions={<AideRaccourcis ouvert={aide} onOuvertChange={setAide} />}
      />

      <BandeauIA />

      <EtatsRequete requete={requete} titreErreur="File de vérification indisponible" squelette={<Squelette />}>
        {(donnees) => (
          <div className="space-y-5">
            <Tabs value={onglet} onValueChange={(v) => setOngletChoisi(v as Onglet)} className="gap-4">
              <div className="overflow-x-auto border-b">
                <TabsList variant="line" aria-label="Files de vérification" className="h-11! gap-4 p-0">
                  {ONGLETS.map((o) => (
                    <TabsTrigger key={o} value={o} className="h-full flex-none px-1 text-sm">
                      {LIBELLE_ONGLET[o]}
                      <span className="chiffres ml-1 rounded-sm bg-surface-2 px-1.5 text-xs leading-5 font-semibold text-foreground">
                        {compte(donnees, o)}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              {ONGLETS.map((o) => (
                <TabsContent key={o} value={o} className="space-y-4">
                  {o === onglet && lienIntrouvable && (
                    <div
                      role="status"
                      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-surface-2 px-4 py-3 text-sm"
                    >
                      <p className="flex min-w-0 items-start gap-2">
                        <SearchX aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>
                          <span className="font-semibold">{libelleLien} : élément déjà traité ou introuvable.</span>{' '}
                          <span className="text-muted-foreground">
                            Il n’est plus dans la file de vérification. Choisissez un autre élément dans la liste.
                          </span>
                        </span>
                      </p>
                      <Button variant="ghost" size="sm" onClick={oublierLien}>
                        Fermer le message
                      </Button>
                    </div>
                  )}
                  {o !== onglet ? null : liste.length === 0 ? (
                    <EtatVide icone={CircleCheck} titre={VIDE[o].titre} description={VIDE[o].description} />
                  ) : (
                    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
                      <FileTravail
                        libelle={`File : ${LIBELLE_ONGLET[o]}`}
                        lignes={liste}
                        indexCourant={index}
                        onChoisir={(i) => {
                          choisir(i)
                          // Sur petit écran, la revue est sous la liste : on y amène le lecteur.
                          if (window.matchMedia('(max-width: 63.98rem)').matches) {
                            requestAnimationFrame(() => refTitre.current?.focus())
                          }
                        }}
                      />
                      <div className="min-w-0">
                        {observation ? (
                          <RevueObservation
                            {...navigation}
                            observation={observation}
                            correction={classeCorrigee}
                            onCorrection={corriger}
                            onDecider={decider}
                          />
                        ) : signalement ? (
                          <RevueSignalement {...navigation} signalement={signalement} onDecider={decider} />
                        ) : releve ? (
                          <RevueReleve {...navigation} releve={releve} onDecider={decider} />
                        ) : (
                          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                            Aucun élément ouvert. Choisissez-en un dans la file (ou touche J).
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </TabsContent>
              ))}
            </Tabs>

            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <DecisionsRecentes
                decisions={donnees.decisions_recentes}
                onAnnuler={(d) => annuler({ type: d.type, id: d.id, libelle: d.libelle })}
                annulationEnCours={annulation.isPending && annulation.variables ? cleDecision(annulation.variables) : null}
              />
              <TableauRelais relais={donnees.relais} />
            </div>
          </div>
        )}
      </EtatsRequete>
    </div>
  )
}

/** Chargement : la forme finale (onglets, file, revue), sans scintillement. */
function Squelette() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="flex gap-6 border-b pb-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-36" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-1 rounded-xl border bg-card p-1">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-2.5 py-2">
              <Skeleton className="size-12 rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="h-7 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <Skeleton className="aspect-[4/3] w-full rounded-lg" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  )
}
