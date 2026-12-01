import { Waves } from 'lucide-react'
import { EtatVide } from '@/components/partages/EtatVide'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formaterJourIso, formaterNombre } from '@/lib/format'
import { GRAVITE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'
import type { Riviere } from '../api'

const REMPLISSAGE: Record<NiveauOuInconnu, string> = {
  vert: 'bg-niveau-vert',
  orange: 'bg-niveau-orange',
  rouge: 'bg-niveau-rouge',
  inconnu: 'bg-niveau-gris',
}

export interface EtatRivieresProps {
  rivieres: Riviere[]
  crues: number
  /** Ouvre le détail de la zone de la rivière (courbe des débits), si la zone est suivie. */
  onOuvrir?: (zoneId: string) => void
}

/** Pic de débit prévu sur 7 jours (GloFAS) comparé aux seuils orange et rouge de chaque rivière. */
export function EtatRivieres({ rivieres, crues, onOuvrir }: EtatRivieresProps) {
  const triees = rivieres.toSorted(
    (a, b) => GRAVITE_NIVEAU[b.niveau] - GRAVITE_NIVEAU[a.niveau] || a.nom.localeCompare(b.nom, 'fr'),
  )

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          <h2>Rivières</h2>
        </CardTitle>
        <CardDescription>Pic de débit prévu sur 7 jours, comparé aux seuils.</CardDescription>
        <CardAction className={cn('chiffres text-sm', crues > 0 ? 'font-semibold text-niveau-orange-texte' : 'text-muted-foreground')}>
          {crues} crue{crues > 1 ? 's' : ''} prévue{crues > 1 ? 's' : ''}
        </CardAction>
      </CardHeader>
      <CardContent>
        {triees.length === 0 ? (
          <EtatVide icone={Waves} titre="Aucune rivière suivie" description="Aucune station de débit n'est configurée." className="py-6" />
        ) : (
          <ul className="flex flex-col divide-y">
            {triees.map((r) => (
              <LigneRiviere key={`${r.zone_id}-${r.nom}`} riviere={r} onOuvrir={onOuvrir} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function LigneRiviere({ riviere: r, onOuvrir }: { riviere: Riviere; onOuvrir?: (zoneId: string) => void }) {
  const niveau = r.niveau
  const aSeuils = r.seuil_orange !== null
  // Échelle : 20 % au-delà du plus grand des repères, pour que le seuil rouge ne colle pas au bord.
  const max = Math.max(r.seuil_rouge ?? 0, r.seuil_orange ?? 0, r.pic_prevu ?? 0) * 1.2 || 1
  const pct = (v: number) => `${Math.min((v / max) * 100, 100).toFixed(1)}%`

  const titre = (
    <>
      <span className="font-semibold text-foreground">{r.nom}</span>
      <span className="text-muted-foreground"> · {r.ville}</span>
    </>
  )

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm">
          {onOuvrir ? (
            <button
              type="button"
              onClick={() => onOuvrir(r.zone_id)}
              className="rounded-sm text-left underline-offset-4 hover:underline"
              aria-label={`${r.nom} à ${r.ville} : voir la courbe des débits`}
            >
              {titre}
            </button>
          ) : (
            titre
          )}
        </p>
        <NiveauBadge niveau={niveau} taille="sm" libelle={niveau === 'inconnu' ? (aSeuils ? 'Sans prévision' : 'Sans seuil') : undefined} />
      </div>

      {aSeuils && r.pic_prevu !== null ? (
        <div
          role="img"
          aria-label={`Pic prévu ${formaterNombre(r.pic_prevu)} mètres cubes par seconde ; seuil orange ${formaterNombre(r.seuil_orange ?? 0)}${
            r.seuil_rouge !== null ? `, seuil rouge ${formaterNombre(r.seuil_rouge)}` : ''
          }.`}
          className="relative h-2 rounded-full bg-surface-2"
        >
          <div className={cn('absolute inset-y-0 left-0 rounded-full', REMPLISSAGE[niveau])} style={{ width: pct(r.pic_prevu) }} />
          <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-niveau-orange" style={{ left: pct(r.seuil_orange ?? 0) }} />
          {r.seuil_rouge !== null && (
            <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-niveau-rouge" style={{ left: pct(r.seuil_rouge) }} />
          )}
        </div>
      ) : null}

      <p className="chiffres flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>
          Pic prévu{' '}
          <strong className="font-semibold text-foreground">
            {r.pic_prevu !== null ? `${formaterNombre(r.pic_prevu)} m³/s` : '—'}
          </strong>
          {r.pic_prevu !== null && r.jour_pic && <> le {formaterJourIso(r.jour_pic)}</>}
        </span>
        <span>
          {aSeuils
            ? `Seuils ${formaterNombre(r.seuil_orange ?? 0)} / ${r.seuil_rouge !== null ? formaterNombre(r.seuil_rouge) : '—'} m³/s`
            : 'Seuils non définis'}
        </span>
      </p>
    </li>
  )
}
