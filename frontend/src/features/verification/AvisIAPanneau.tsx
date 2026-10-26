import { ArrowRightLeft, BrainCircuit, Equal, Hourglass, ImageOff, TriangleAlert, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { formaterDateHeure } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ObservationAVerifier } from './api'
import { ClasseBadge } from './ClasseBadge'
import { CLASSES, concordance, formaterPourcent, type Concordance } from './libelles'

/** Barre de mesure accessible (role="meter") : confiance, obstruction. */
function Jauge({ libelle, valeur, texte, ton }: { libelle: string; valeur: number; texte: string; ton: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-muted-foreground">{libelle}</span>
        <span className="chiffres font-semibold text-foreground">{texte}</span>
      </div>
      <div
        role="meter"
        aria-label={libelle}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(valeur * 100)}
        aria-valuetext={texte}
        className="h-2 overflow-hidden rounded-full bg-surface-3"
      >
        <div className={cn('h-full rounded-full', ton)} style={{ width: `${Math.min(100, Math.max(0, valeur * 100))}%` }} />
      </div>
    </div>
  )
}

const libelleConfiance = (c: number) => (c >= 0.8 ? 'élevée' : c >= 0.6 ? 'moyenne' : 'faible')

function BlocConcordance({ c }: { c: Concordance }) {
  let ton = 'border-border bg-surface-2 text-foreground'
  let Icone = Equal
  let titre: string
  let texte: ReactNode

  switch (c.type) {
    case 'accord':
      ton = 'border-niveau-vert/40 bg-niveau-vert-fond text-niveau-vert-encre'
      titre = "Le relais et l'IA concordent"
      texte = `Tous deux voient « ${CLASSES[c.classe]} ».`
      break
    case 'ecart':
      ton = 'border-niveau-orange/45 bg-niveau-orange-fond text-niveau-orange-encre'
      Icone = ArrowRightLeft
      titre = 'Léger écart'
      texte = `Relais : « ${CLASSES[c.relais]} » · IA : « ${CLASSES[c.ia]} ». Un cran d'écart : regardez la grille et l'écoulement.`
      break
    case 'desaccord':
      ton = 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre'
      Icone = TriangleAlert
      titre = 'Désaccord net'
      texte = `Relais : « ${CLASSES[c.relais]} » · IA : « ${CLASSES[c.ia]} ». C'est pour cela que la photo vous est soumise.`
      break
    case 'hors_sujet':
      ton = 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre'
      Icone = ImageOff
      titre = 'Photo hors sujet selon l’IA'
      texte = "L'IA ne reconnaît pas de caniveau sur cette photo (document, personne, paysage ?)."
      break
    case 'sans_declaration':
      Icone = ArrowRightLeft
      titre = 'Le relais n’a pas déclaré de classe'
      texte = `L'IA propose « ${CLASSES[c.ia]} » : à confirmer ou à corriger.`
      break
    case 'indetermine':
      Icone = Hourglass
      titre = 'IA indécise'
      texte = "L'IA a analysé la photo sans pouvoir trancher : jugez à l'œil."
      break
    case 'en_attente':
      Icone = Hourglass
      titre = 'Pas de comparaison possible'
      texte = "L'IA n'a pas encore donné d'avis sur cette photo."
      break
  }

  return (
    <div className={cn('flex items-start gap-2.5 rounded-lg border px-3 py-2.5', ton)}>
      <Icone aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{titre}</p>
        <p>{texte}</p>
      </div>
    </div>
  )
}

/**
 * Avis de l'IA sur une photo de point : une aide, jamais une décision.
 * Compare la déclaration humaine (relais) et la classe proposée, met en évidence la concordance ou le désaccord.
 */
export function AvisIAPanneau({ observation: o }: { observation: ObservationAVerifier }) {
  const { ia } = o
  const c = concordance(o)
  const analysee = Boolean(ia.analyse_le || ia.classe)

  return (
    <section aria-labelledby="titre-avis-ia" className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="titre-avis-ia" className="flex items-center gap-2 font-semibold">
            <BrainCircuit aria-hidden className="size-4 text-primary" />
            Avis de l'IA
          </h3>
          <p className="text-xs text-muted-foreground">
            {analysee
              ? `${ia.modele ?? 'Modèle non précisé'}${ia.analyse_le ? ` · analysée le ${formaterDateHeure(ia.analyse_le)}` : ''}`
              : o.photo
                ? 'Avis IA en attente : aucun modèle n’a encore vu cette photo.'
                : 'Pas de photo à analyser.'}
          </p>
        </div>
        <span className="rounded-sm border border-primary/30 bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-soft-foreground">
          Aide à la décision
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="space-y-1">
          <dt className="text-xs font-semibold text-muted-foreground">Déclaration du relais</dt>
          <dd>
            <ClasseBadge classe={o.avis_relais} />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs font-semibold text-muted-foreground">Proposition de l'IA</dt>
          <dd>
            {ia.est_caniveau === false ? (
              <span className="text-sm font-semibold text-niveau-rouge-texte">Pas un caniveau</span>
            ) : (
              <ClasseBadge classe={ia.classe} vide={analysee ? 'Indéterminé' : 'En attente'} />
            )}
          </dd>
        </div>
      </dl>

      <BlocConcordance c={c} />

      {(ia.confiance != null || ia.obstruction_pct != null) && (
        <div className="space-y-3">
          {ia.confiance != null && (
            <Jauge
              libelle="Confiance de l'IA (indicative)"
              valeur={ia.confiance}
              texte={`${formaterPourcent(ia.confiance)} · ${libelleConfiance(ia.confiance)}`}
              ton="bg-primary"
            />
          )}
          {ia.obstruction_pct != null && (
            <Jauge
              libelle="Obstruction estimée"
              valeur={ia.obstruction_pct / 100}
              texte={`environ ${formaterPourcent(ia.obstruction_pct / 100)}`}
              ton="bg-hydro-vif"
            />
          )}
        </div>
      )}

      {ia.justification && (
        <blockquote className="border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground italic">
          « {ia.justification} »
        </blockquote>
      )}

      {ia.personne_visible && (
        <p className="flex items-start gap-2 rounded-lg border border-niveau-orange/45 bg-niveau-orange-fond px-3 py-2 text-sm text-niveau-orange-encre">
          <Users aria-hidden className="mt-0.5 size-4 shrink-0" />
          Personne visible : vérifier le floutage avant toute diffusion.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        L'IA ne valide jamais seule : elle peut se tromper avec assurance. Votre décision fait foi et met à jour la
        fiabilité du relais.
      </p>
    </section>
  )
}
