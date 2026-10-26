import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formaterDateHeure } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { DecisionRecente, Relais } from './api'
import { ClasseBadge } from './ClasseBadge'
import { formaterFiabilite, libelleStatut } from './libelles'

const LIGNES_VISIBLES = 8

const TON_STATUT: Record<string, string> = {
  valide: 'border-niveau-vert/40 bg-niveau-vert-fond text-niveau-vert-encre',
  rejete: 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre',
}

/** Dernières décisions sur les photos de points (30 au plus, fournies par l'API), les plus récentes d'abord. */
export function DecisionsRecentes({ decisions }: { decisions: DecisionRecente[] }) {
  const [tout, setTout] = useState(false)
  const visibles = tout ? decisions : decisions.slice(0, LIGNES_VISIBLES)

  return (
    <section aria-labelledby="titre-decisions" className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3 pb-2">
        <h2 id="titre-decisions" className="font-semibold">
          Décisions récentes
        </h2>
        <p className="text-xs text-muted-foreground">
          Photos de points uniquement · <span className="chiffres">{decisions.length}</span> dernières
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
                <TableHead className="pl-4 text-xs font-normal text-muted-foreground">Reçue</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Point</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Relais</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Classe</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Statut</TableHead>
                <TableHead className="text-xs font-normal text-muted-foreground">Par</TableHead>
                <TableHead className="pr-4 text-xs font-normal text-muted-foreground">Motif</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="chiffres pl-4 text-muted-foreground">{formaterDateHeure(d.recu_le)}</TableCell>
                  <TableCell className="font-semibold">{d.point_id}</TableCell>
                  <TableCell>{d.pseudo ?? <span className="text-muted-foreground">—</span>}</TableCell>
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
                  <TableCell className="pr-4 text-muted-foreground" title={d.motif ?? undefined}>
                    <span className="block max-w-48 truncate">{d.motif ?? '—'}</span>
                  </TableCell>
                </TableRow>
              ))}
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
