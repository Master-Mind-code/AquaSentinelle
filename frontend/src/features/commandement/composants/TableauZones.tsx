import { ArrowDown, ArrowUp, BellRing } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EtatVide } from '@/components/partages/EtatVide'
import { NiveauBadge } from '@/components/partages/NiveauBadge'
import { SelectNatif } from '@/components/partages/SelectNatif'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formaterDepuis, formaterNombre } from '@/lib/format'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'
import type { Zone } from '../api'
import { TRI_DEFAUT, niveauOuInconnu, trierZones, type CleTri, type Tri } from '../outils'
import { libelleSource } from '@/lib/sources'

export interface TableauZonesProps {
  zones: Zone[]
  /** Zones ayant une alerte en attente de validation humaine. */
  zonesEnAttente: ReadonlySet<string>
  onOuvrir: (zone: Zone) => void
}

type Filtre = 'toutes' | NiveauOuInconnu
const FILTRES: Filtre[] = ['toutes', 'rouge', 'orange', 'vert', 'inconnu']

const COLONNES: { cle: CleTri; libelle: string; numerique?: boolean }[] = [
  { cle: 'nom', libelle: 'Zone' },
  { cle: 'niveau', libelle: 'Niveau' },
  { cle: 'valeur', libelle: 'Valeur retenue', numerique: true },
  { cle: 'calcule_le', libelle: 'Dernier calcul', numerique: true },
]

/**
 * Zones suivies, triables (niveau, nom, valeur, date) et filtrables par niveau.
 * Le nom de chaque zone est un bouton qui ouvre son détail. Sous 640 px, le tableau devient une liste.
 */
export function TableauZones({ zones, zonesEnAttente, onOuvrir }: TableauZonesProps) {
  const [tri, setTri] = useState<Tri>(TRI_DEFAUT)
  const [filtre, setFiltre] = useState<Filtre>('toutes')

  const comptes = useMemo(() => {
    const c: Record<Filtre, number> = { toutes: zones.length, rouge: 0, orange: 0, vert: 0, inconnu: 0 }
    for (const z of zones) c[niveauOuInconnu(z.niveau)] += 1
    return c
  }, [zones])

  const visibles = useMemo(() => {
    const filtrees = filtre === 'toutes' ? zones : zones.filter((z) => niveauOuInconnu(z.niveau) === filtre)
    return trierZones(filtrees, tri)
  }, [zones, filtre, tri])

  function basculerTri(cle: CleTri) {
    setTri((t) =>
      t.cle === cle
        ? { cle, sens: t.sens === 'asc' ? 'desc' : 'asc' }
        : // Niveau et dates : du plus grave / récent au moins ; noms : alphabétique.
          { cle, sens: cle === 'nom' ? 'asc' : 'desc' },
    )
  }

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          <h2 id="titre-zones-suivies" tabIndex={-1}>
            Zones suivies
          </h2>
        </CardTitle>
        <CardDescription>
          Niveau annoncé, à défaut calculé. Cliquez sur une zone pour son historique.
        </CardDescription>
        <CardAction className="chiffres text-sm text-muted-foreground">
          {visibles.length} / {zones.length}
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 px-0">
        <div role="group" aria-label="Filtrer par niveau" className="flex flex-wrap gap-1.5 px-4">
          {FILTRES.map((f) => {
            const actif = filtre === f
            const vide = f !== 'toutes' && comptes[f] === 0
            return (
              <button
                key={f}
                type="button"
                aria-pressed={actif}
                disabled={vide && !actif}
                onClick={() => setFiltre(f)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-[0.8125rem] font-medium transition-colors',
                  'hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60',
                  actif ? 'border-foreground/40 bg-surface-2 text-foreground' : 'bg-card text-muted-foreground',
                )}
              >
                {f === 'toutes' ? 'Toutes' : LIBELLE_NIVEAU[f]}
                <span className="chiffres text-muted-foreground">{comptes[f]}</span>
              </button>
            )
          })}
        </div>

        {visibles.length === 0 ? (
          <div className="px-4">
            <EtatVide titre="Aucune zone à ce niveau" description="Choisissez un autre niveau ou « Toutes »." className="py-6" />
          </div>
        ) : (
          <>
            {/* ≥ 640 px : tableau */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Zones suivies, triées par {COLONNES.find((c) => c.cle === tri.cle)?.libelle.toLowerCase()} (
                  {tri.sens === 'asc' ? 'ordre croissant' : 'ordre décroissant'})
                </caption>
                <thead>
                  <tr className="border-b">
                    {COLONNES.map((c) => {
                      const actif = tri.cle === c.cle
                      return (
                        <th
                          key={c.cle}
                          scope="col"
                          aria-sort={actif ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className={cn('h-10 px-2 font-normal first:pl-4 last:pr-4', c.numerique ? 'text-right' : 'text-left')}
                        >
                          <button
                            type="button"
                            onClick={() => basculerTri(c.cle)}
                            className={cn(
                              'inline-flex min-h-9 items-center gap-1 rounded-sm text-xs hover:text-foreground',
                              actif ? 'font-semibold text-foreground' : 'text-muted-foreground',
                            )}
                          >
                            {c.libelle}
                            {actif &&
                              (tri.sens === 'asc' ? (
                                <ArrowUp aria-hidden className="size-3.5" />
                              ) : (
                                <ArrowDown aria-hidden className="size-3.5" />
                              ))}
                          </button>
                        </th>
                      )
                    })}
                    <th scope="col" className="h-10 px-2 pr-4 text-left text-xs font-normal text-muted-foreground">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((z) => {
                    const niveau = niveauOuInconnu(z.niveau)
                    return (
                      <tr key={z.id} className="border-b transition-colors last:border-0 hover:bg-surface-2/60">
                        <td className="py-2 pr-2 pl-4">
                          <button
                            type="button"
                            data-zone-id={z.id}
                            onClick={() => onOuvrir(z)}
                            className="rounded-sm text-left font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                          >
                            {z.nom}
                          </button>
                          <p className="text-xs text-muted-foreground">{z.region ?? '—'}</p>
                        </td>
                        <td className="px-2 py-2">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <NiveauBadge niveau={niveau} taille="sm" />
                            {zonesEnAttente.has(z.id) && <PastilleAttente />}
                          </span>
                        </td>
                        <td className="chiffres px-2 py-2 text-right whitespace-nowrap">
                          <Valeur zone={z} />
                        </td>
                        <td className="chiffres px-2 py-2 text-right whitespace-nowrap text-muted-foreground">
                          {z.calcule_le ? formaterDepuis(z.calcule_le) : '—'}
                        </td>
                        <td className="px-2 py-2 pr-4 text-muted-foreground">{libelleSource(z.source)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* < 640 px : liste à deux lignes */}
            <div className="flex flex-col gap-2 px-4 sm:hidden">
              <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                Trier par
                <SelectNatif
                  className="h-10 w-auto"
                  value={`${tri.cle}:${tri.sens}`}
                  onChange={(e) => {
                    const [cle, sens] = e.target.value.split(':') as [CleTri, Tri['sens']]
                    setTri({ cle, sens })
                  }}
                >
                  <option value="niveau:desc">Niveau (plus grave d'abord)</option>
                  <option value="nom:asc">Nom (A → Z)</option>
                  <option value="valeur:desc">Valeur (plus forte d'abord)</option>
                  <option value="calcule_le:desc">Calcul le plus récent</option>
                </SelectNatif>
              </label>
              <ul className="divide-y rounded-lg border">
                {visibles.map((z) => (
                  <li key={z.id}>
                    <button
                      type="button"
                      data-zone-id={z.id}
                      onClick={() => onOuvrir(z)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface-2/60"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-foreground">{z.nom}</span>
                        <span className="chiffres block truncate text-xs text-muted-foreground">
                          <Valeur zone={z} /> · {z.calcule_le ? formaterDepuis(z.calcule_le) : 'jamais calculé'}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <NiveauBadge niveau={niveauOuInconnu(z.niveau)} taille="sm" />
                        {zonesEnAttente.has(z.id) && <PastilleAttente />}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function Valeur({ zone }: { zone: Zone }) {
  if (zone.pluie_24h_mm === null) return <span className="text-muted-foreground">—</span>
  return (
    <>
      <span className="font-semibold text-foreground">{formaterNombre(zone.pluie_24h_mm)}</span>
      <span className="ml-1 text-xs text-muted-foreground">{zone.unite}</span>
    </>
  )
}

function PastilleAttente() {
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-sm border border-niveau-rouge/40 bg-niveau-rouge-fond px-1.5 text-xs font-semibold whitespace-nowrap text-niveau-rouge-encre">
      <BellRing aria-hidden className="size-3" />à valider
    </span>
  )
}

