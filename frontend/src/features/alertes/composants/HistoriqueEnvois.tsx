import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formaterHeure, formaterNombre } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Alerte, Envoi, StatutEnvoi } from '../api'
import { LIBELLE_STATUT_ENVOI, formaterLatence, libelleCanal } from '../modele'

const LIGNES_INITIALES = 20

const PASTILLE: Record<StatutEnvoi, string> = {
  ok: 'bg-niveau-vert-fond text-niveau-vert-encre',
  echec: 'bg-niveau-rouge-fond text-niveau-rouge-encre',
  bloque_doublon: 'bg-niveau-gris-fond text-niveau-gris-encre',
  bloque_plafond: 'bg-niveau-orange-fond text-niveau-orange-encre',
}
const ORDRE: StatutEnvoi[] = ['ok', 'echec', 'bloque_doublon', 'bloque_plafond']

interface Props {
  alerte: Alerte
  envois: Envoi[]
}

/**
 * Journal des envois : un par abonné et par canal (+ le canal public de la zone).
 * L'API ne mesure pas la durée de chaque envoi : on affiche l'heure et le délai depuis la validation
 * (ou depuis la création pour une alerte automatique), plus la latence globale de l'alerte.
 */
export function HistoriqueEnvois({ alerte, envois }: Props) {
  const [tout, setTout] = useState(false)
  const origine = new Date(alerte.validee_le ?? alerte.cree_le).getTime()
  const libelleOrigine = alerte.validee_le ? 'depuis la validation' : 'depuis la création'

  if (envois.length === 0) {
    return (
      <p className="rounded-md border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
        {alerte.statut === 'envoyee'
          ? 'Aucun envoi enregistré : la zone n’avait ni abonné actif ni canal public au moment de la diffusion.'
          : 'Aucun envoi : cette alerte n’a pas été diffusée.'}
      </p>
    )
  }

  const compte = new Map<StatutEnvoi, number>()
  for (const e of envois) compte.set(e.statut, (compte.get(e.statut) ?? 0) + 1)
  const visibles = tout ? envois : envois.slice(0, LIGNES_INITIALES)

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Bilan des envois">
        {ORDRE.filter((s) => compte.has(s)).map((s) => (
          <li key={s} className="flex items-baseline gap-1.5">
            <span className="chiffres font-semibold text-foreground">{formaterNombre(compte.get(s) ?? 0)}</span>
            <span className="text-muted-foreground">{LIBELLE_STATUT_ENVOI[s].toLowerCase()}</span>
          </li>
        ))}
        <li className="flex items-baseline gap-1.5">
          <span className="chiffres font-semibold text-foreground">{formaterLatence(alerte.latence_ms)}</span>
          <span className="text-muted-foreground">du calcul à la fin de la diffusion</span>
        </li>
      </ul>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <caption className="sr-only">Envois de l’alerte, du plus ancien au plus récent</caption>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs font-normal text-muted-foreground">Destinataire</TableHead>
              <TableHead className="text-xs font-normal text-muted-foreground">Statut</TableHead>
              <TableHead className="text-right text-xs font-normal text-muted-foreground">Heure</TableHead>
              <TableHead className="text-right text-xs font-normal text-muted-foreground">
                Délai <span className="sr-only">{libelleOrigine}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="align-top">
                  <span className="block font-medium text-foreground">{libelleCanal(e.canal)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {e.abonne_id === null ? 'Diffusion publique' : `Abonné n° ${e.abonne_id}`}
                  </span>
                  {e.detail && (
                    <span className="block max-w-xs text-xs break-words whitespace-normal text-niveau-rouge-texte">
                      {e.detail}
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <span
                    className={cn(
                      'inline-flex h-5 flex-none items-center rounded-sm px-1.5 text-xs font-medium whitespace-nowrap',
                      PASTILLE[e.statut],
                    )}
                  >
                    {LIBELLE_STATUT_ENVOI[e.statut]}
                  </span>
                </TableCell>
                <TableCell className="chiffres text-right align-top">{formaterHeure(new Date(e.le))}</TableCell>
                <TableCell className="chiffres text-right align-top text-muted-foreground">
                  +{formaterLatence(Math.max(0, new Date(e.le).getTime() - origine))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">Délai mesuré {libelleOrigine}.</p>

      {envois.length > LIGNES_INITIALES && (
        <Button variant="outline" size="sm" onClick={() => setTout((v) => !v)} aria-expanded={tout}>
          {tout ? 'Réduire' : `Afficher les ${formaterNombre(envois.length)} envois`}
        </Button>
      )}
    </div>
  )
}
