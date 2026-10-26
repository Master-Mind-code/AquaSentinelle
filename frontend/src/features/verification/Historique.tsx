import { Loader2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useMaintenant } from '@/hooks/useMaintenant'
import { formaterDateHeure, formaterHeure } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { DecisionRecente, Relais, TypeVerification } from './api'
import { ClasseBadge } from './ClasseBadge'
import { cleDecision, estAnnulable, formaterFiabilite, libelleStatut } from './libelles'

const LIGNES_VISIBLES = 8

const TON_STATUT: Record<string, string> = {
  valide: 'border-niveau-vert/40 bg-niveau-vert-fond text-niveau-vert-encre',
  rejete: 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre',
}

const LIBELLE_TYPE: Record<TypeVerification, string> = {
  observation: 'Photo',
  signalement: 'Signalement',
  releve: 'Relevé',
}

interface PropsDecisions {
  decisions: DecisionRecente[]
  onAnnuler: (d: DecisionRecente) => void
  /** Clé (`cleDecision`) de l'annulation en cours, s'il y en a une. */
  annulationEnCours: string | null
}

/**
 * 30 dernières décisions, photos, signalements et relevés confondus, les plus récentes d'abord.
 * Vos propres décisions restent annulables 2 min (DEC-26) : bouton « Annuler » sur la ligne.
 */
export function DecisionsRecentes({ decisions, onAnnuler, annulationEnCours }: PropsDecisions) {
  const [tout, setTout] = useState(false)
  // Rafraîchi toutes les 5 s : le bouton « Annuler » disparaît une fois le délai passé.
  const maintenant = useMaintenant(5_000).getTime()
  const visibles = tout ? decisions : decisions.slice(0, LIGNES_VISIBLES)

  return (
    <section aria-labelledby="titre-decisions" className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3 pb-2">
        <h2 id="titre-decisions" className="font-semibold">
          Décisions récentes
        </h2>
        <p className="text-xs text-muted-foreground">
          <span className="chiffres">{decisions.length}</span> dernières · vos décisions restent annulables 2 min
        </p>
      </div>
      {decisions.length === 0 ? (
        <p className="mx-4 mb-4 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
          Aucune décision enregistrée pour l'instant.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader className="[&_tr]:border-b">
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 text-xs font-normal text-muted-foreground">Décidée</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Type</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Élément</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Classe</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Statut</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Par</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Motif</TableHead>
                <TableHead className="pr-4 text-right text-xs font-normal text-muted-foreground">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((d) => {
                const cle = cleDecision(d)
                const annulable = estAnnulable(d, maintenant)
                const enCours = annulationEnCours === cle
                return (
                  <TableRow key={cle}>
                    <TableCell className="chiffres pl-4 text-muted-foreground">
                      {d.decide_le ? (
                        <time dateTime={d.decide_le}>{formaterDateHeure(d.decide_le)}</time>
                      ) : (
                        <span title={`Décision automatique ou non horodatée ; reçue le ${formaterDateHeure(d.recu_le)}`}>—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{LIBELLE_TYPE[d.type] ?? d.type}</TableCell>
                    <TableCell>
                      <span className="block font-semibold">{d.libelle}</span>
                      {d.pseudo && <span className="block text-xs text-muted-foreground">relais {d.pseudo}</span>}
                    </TableCell>
                    <TableCell>
                      {d.classe ? <ClasseBadge classe={d.classe} /> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          'inline-flex h-6 items-center rounded-sm border px-2 text-xs font-semibold whitespace-nowrap',
                          TON_STATUT[d.statut] ?? 'border-border bg-surface-2 text-foreground',
                        )}
                      >
                        {libelleStatut(d.statut)}
                      </span>
                    </TableCell>
                    <TableCell>{d.valide_par ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-muted-foreground" title={d.motif ?? undefined}>
                      <span className="block max-w-48 truncate">{d.motif ?? '—'}</span>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {annulable && d.annulable_jusqu_au && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onAnnuler(d)}
                          disabled={enCours}
                          aria-label={`Annuler la décision sur ${d.libelle}`}
                          title={`Possible jusqu’à ${formaterHeure(new Date(d.annulable_jusqu_au))}`}
                        >
                          {enCours ? (
                            <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
                          ) : (
                            <Undo2 aria-hidden />
                          )}
                          Annuler
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {decisions.length > LIGNES_VISIBLES && (
            <div className="border-t px-4 py-2">
              <Button variant="ghost" size="sm" onClick={() => setTout((t) => !t)} aria-expanded={tout}>
                {tout ? 'Afficher moins' : `Afficher les ${decisions.length}`}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** Relais : fiabilité (mise à jour par chaque décision) et bilan de leurs envois. */
export function TableauRelais({ relais }: { relais: Relais[] }) {
  return (
    <section aria-labelledby="titre-relais" className="min-w-0 rounded-xl border bg-card">
      <div className="px-4 pt-3 pb-2">
        <h2 id="titre-relais" className="font-semibold">
          Relais
        </h2>
        <p className="text-xs text-muted-foreground">
          « Bouché » n'est validé seul que pour un relais fiable (≥ 0,8) ou une 2e source sous 72 h.
        </p>
      </div>
      {relais.length === 0 ? (
        <p className="mx-4 mb-4 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
          Aucun relais inscrit.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4 text-xs font-normal text-muted-foreground">Pseudo</TableHead>
              <TableHead className="text-right text-xs font-normal text-muted-foreground">Fiabilité</TableHead>
              <TableHead className="text-right text-xs font-normal text-muted-foreground">Envois</TableHead>
              <TableHead className="text-right text-xs font-normal text-muted-foreground">Confirmés</TableHead>
              <TableHead className="pr-4 text-right text-xs font-normal text-muted-foreground">Rejetés</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {relais.map((r) => (
              <TableRow key={r.pseudo}>
                <TableCell className="pl-4 font-semibold">{r.pseudo}</TableCell>
                <TableCell className="chiffres text-right">{formaterFiabilite(r.fiabilite)}</TableCell>
                <TableCell className="chiffres text-right">{r.nb_observations}</TableCell>
                <TableCell className="chiffres text-right">{r.nb_confirmees}</TableCell>
                <TableCell className="chiffres pr-4 text-right">{r.nb_rejetees}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
