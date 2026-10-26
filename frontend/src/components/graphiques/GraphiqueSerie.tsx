import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useLargeurElement } from '@/hooks/useLargeurElement'
import { formaterNombre } from '@/lib/format'
import { LIBELLE_NIVEAU, type NiveauOuInconnu } from '@/lib/niveaux'
import { cn } from '@/lib/utils'

/**
 * Graphique de séries temporelles en SVG maison (aucune dépendance) :
 * - lignes colorées par les jetons `--chart-*` (classe `text-chart-N` sur la série) ;
 * - seuils orange / rouge en tirets, libellés ;
 * - points de niveau (rond, triangle, octogone) : le niveau ne repose jamais sur la seule couleur ;
 * - lecture au clavier (flèches, Début, Fin) et à la souris, annoncée aux lecteurs d'écran ;
 * - tableau des valeurs dépliable (alternative textuelle complète).
 */
export interface PointSerie {
  /** Horodatage en millisecondes. */
  x: number
  y: number
  niveau?: NiveauOuInconnu
}

export interface Serie {
  id: string
  libelle: string
  points: PointSerie[]
  /** Classe de couleur du trait (ex. `text-chart-1`). */
  classe: string
}

export interface SeuilGraphique {
  libelle: string
  valeur: number
  niveau: 'orange' | 'rouge'
}

export interface GraphiqueSerieProps {
  titre: string
  series: Serie[]
  seuils?: SeuilGraphique[]
  unite: string
  formaterX: (x: number) => string
  hauteur?: number
  className?: string
}

const MARGE = { haut: 12, droite: 14, bas: 26, gauche: 52 }

const POINT_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: 'fill-niveau-vert',
  orange: 'fill-niveau-orange',
  rouge: 'fill-niveau-rouge',
  inconnu: 'fill-niveau-gris',
}
const TRAIT_SEUIL = { orange: 'stroke-niveau-orange', rouge: 'stroke-niveau-rouge' } as const
const TEXTE_SEUIL = { orange: 'fill-niveau-orange-texte', rouge: 'fill-niveau-rouge-texte' } as const

/** Pas « rond » (1, 2, 2,5, 5 × 10ⁿ) pour environ `n` graduations. */
function pasRond(etendue: number, n = 4): number {
  if (etendue <= 0) return 1
  const brut = etendue / n
  const puissance = 10 ** Math.floor(Math.log10(brut))
  const r = brut / puissance
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * puissance
}

/** Forme du point selon le niveau (même vocabulaire que NiveauBadge). */
function MarqueNiveau({ niveau, cx, cy, actif }: { niveau: NiveauOuInconnu; cx: number; cy: number; actif: boolean }) {
  const r = actif ? 5.5 : 4
  const classe = cn(POINT_NIVEAU[niveau], 'stroke-card')
  if (niveau === 'orange') {
    const h = r * 1.15
    return <polygon className={classe} strokeWidth={1.5} points={`${cx},${cy - h} ${cx + h},${cy + h * 0.8} ${cx - h},${cy + h * 0.8}`} />
  }
  if (niveau === 'rouge') {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4
      return `${(cx + r * 1.1 * Math.cos(a)).toFixed(1)},${(cy + r * 1.1 * Math.sin(a)).toFixed(1)}`
    }).join(' ')
    return <polygon className={classe} strokeWidth={1.5} points={pts} />
  }
  return <circle className={classe} strokeWidth={1.5} cx={cx} cy={cy} r={r} />
}

export function GraphiqueSerie({ titre, series, seuils = [], unite, formaterX, hauteur = 200, className }: GraphiqueSerieProps) {
  const [refConteneur, largeur] = useLargeurElement<HTMLDivElement>()
  const [actif, setActif] = useState<number | null>(null)
  const idLecture = useId()

  const geometrie = useMemo(() => {
    const xs = [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b)
    let yMax = 0
    for (const s of series) for (const p of s.points) if (p.y > yMax) yMax = p.y
    for (const s of seuils) if (s.valeur > yMax) yMax = s.valeur
    const pas = pasRond(yMax * 1.08 || 1)
    const yHaut = Math.ceil((yMax * 1.08 || 1) / pas) * pas
    const graduationsY = Array.from({ length: Math.round(yHaut / pas) + 1 }, (_, i) => i * pas)

    let xMin = xs[0] ?? 0
    let xMax = xs[xs.length - 1] ?? 1
    if (xMin === xMax) {
      xMin -= 43_200_000 // ± 12 h autour d'un point unique
      xMax += 43_200_000
    }
    const l = Math.max(largeur, 200)
    const largeurUtile = l - MARGE.gauche - MARGE.droite
    const hauteurUtile = hauteur - MARGE.haut - MARGE.bas
    const px = (x: number) => MARGE.gauche + ((x - xMin) / (xMax - xMin)) * largeurUtile
    const py = (y: number) => MARGE.haut + hauteurUtile - (y / yHaut) * hauteurUtile
    const nbGradX = Math.max(2, Math.min(5, Math.floor(largeurUtile / 110)))
    const graduationsX = Array.from({ length: nbGradX }, (_, i) => xMin + ((xMax - xMin) * i) / (nbGradX - 1))
    return { xs, px, py, graduationsY, graduationsX, largeur: l }
  }, [series, seuils, largeur, hauteur])

  const { xs, px, py } = geometrie
  const xActif = actif !== null ? xs[actif] : undefined

  function surClavier(e: KeyboardEvent<HTMLDivElement>) {
    if (xs.length === 0) return
    const dernier = xs.length - 1
    const suivant: Record<string, number> = {
      ArrowRight: Math.min((actif ?? -1) + 1, dernier),
      ArrowLeft: Math.max((actif ?? xs.length) - 1, 0),
      Home: 0,
      End: dernier,
    }
    if (e.key in suivant) {
      e.preventDefault()
      setActif(suivant[e.key])
    } else if (e.key === 'Escape') {
      setActif(null)
    }
  }

  function surPointeur(e: PointerEvent<SVGSVGElement>) {
    if (xs.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    let meilleur = 0
    let ecart = Infinity
    xs.forEach((v, i) => {
      const d = Math.abs(px(v) - x)
      if (d < ecart) {
        ecart = d
        meilleur = i
      }
    })
    setActif(meilleur)
  }

  const lecture =
    xActif !== undefined
      ? `${formaterX(xActif)} · ${series
          .map((s) => {
            const p = s.points.find((q) => q.x === xActif)
            if (!p) return null
            const niveau = p.niveau ? ` (${LIBELLE_NIVEAU[p.niveau]})` : ''
            return `${series.length > 1 ? `${s.libelle} : ` : ''}${formaterNombre(p.y)} ${unite}${niveau}`
          })
          .filter(Boolean)
          .join(' · ')}`
      : 'Survolez le graphique ou utilisez les flèches du clavier pour lire les valeurs.'

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <figcaption className="sr-only">{titre}</figcaption>

      {(series.length > 1 || seuils.length > 0) && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Légende">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span aria-hidden className={cn('h-0.5 w-4 rounded-full bg-current', s.classe)} />
              {s.libelle}
            </li>
          ))}
          {seuils.map((s) => (
            <li key={s.libelle} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn('w-4 border-t-2 border-dashed', s.niveau === 'rouge' ? 'border-niveau-rouge' : 'border-niveau-orange')}
              />
              {s.libelle} : {formaterNombre(s.valeur)} {unite}
            </li>
          ))}
        </ul>
      )}

      <div
        ref={refConteneur}
        role="group"
        tabIndex={0}
        aria-label={`${titre}. Flèches gauche et droite pour parcourir les valeurs.`}
        aria-describedby={idLecture}
        onKeyDown={surClavier}
        onBlur={() => setActif(null)}
        className="rounded-md outline-offset-2"
      >
        <svg
          aria-hidden
          width={geometrie.largeur}
          height={hauteur}
          className="block max-w-full touch-pan-y select-none"
          onPointerMove={surPointeur}
          onPointerDown={surPointeur}
          onPointerLeave={() => setActif(null)}
        >
          {/* Grille et axe Y */}
          {geometrie.graduationsY.map((g) => (
            <g key={g}>
              <line
                x1={MARGE.gauche}
                x2={geometrie.largeur - MARGE.droite}
                y1={py(g)}
                y2={py(g)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text x={MARGE.gauche - 6} y={py(g)} dy="0.32em" textAnchor="end" className="chiffres fill-muted-foreground text-[11px]">
                {formaterNombre(g)}
              </text>
            </g>
          ))}
          <text x={4} y={MARGE.haut - 2} className="fill-muted-foreground text-[11px]">
            {unite}
          </text>

          {/* Axe X */}
          {geometrie.graduationsX.map((g, i, tout) => (
            <text
              key={g}
              x={px(g)}
              y={hauteur - 6}
              textAnchor={i === 0 ? 'start' : i === tout.length - 1 ? 'end' : 'middle'}
              className="chiffres fill-muted-foreground text-[11px]"
            >
              {formaterX(g)}
            </text>
          ))}

          {/* Seuils */}
          {seuils.map((s) => (
            <g key={s.libelle}>
              <line
                x1={MARGE.gauche}
                x2={geometrie.largeur - MARGE.droite}
                y1={py(s.valeur)}
                y2={py(s.valeur)}
                className={TRAIT_SEUIL[s.niveau]}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={geometrie.largeur - MARGE.droite}
                y={py(s.valeur) - 4}
                textAnchor="end"
                className={cn('text-[11px] font-semibold', TEXTE_SEUIL[s.niveau])}
              >
                {s.libelle}
              </text>
            </g>
          ))}

          {/* Curseur de lecture */}
          {xActif !== undefined && (
            <line
              x1={px(xActif)}
              x2={px(xActif)}
              y1={MARGE.haut}
              y2={hauteur - MARGE.bas}
              className="stroke-muted-foreground"
              strokeWidth={1}
              strokeDasharray="2 3"
            />
          )}

          {/* Séries */}
          {series.map((s) => (
            <g key={s.id} className={s.classe}>
              {s.points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={s.points.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')}
                />
              )}
              {s.points.map((p) =>
                p.niveau ? (
                  <MarqueNiveau key={p.x} niveau={p.niveau} cx={px(p.x)} cy={py(p.y)} actif={p.x === xActif} />
                ) : (
                  (p.x === xActif || s.points.length === 1) && (
                    <circle key={p.x} cx={px(p.x)} cy={py(p.y)} r={4} fill="currentColor" className="stroke-card" strokeWidth={1.5} />
                  )
                ),
              )}
            </g>
          ))}
        </svg>
      </div>

      <p id={idLecture} aria-live="polite" className="chiffres min-h-5 text-xs text-muted-foreground">
        {lecture}
      </p>

      <details className="text-xs">
        <summary className="w-fit cursor-pointer rounded-sm font-semibold text-primary">Afficher les valeurs</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-md border">
          <table className="w-full text-left">
            <caption className="sr-only">{titre}</caption>
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th scope="col" className="px-2 py-1.5 font-semibold">
                  Date
                </th>
                {series.map((s) => (
                  <th key={s.id} scope="col" className="px-2 py-1.5 font-semibold">
                    {s.libelle} ({unite})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="chiffres">
              {xs.toReversed().map((x) => (
                <tr key={x} className="border-t">
                  <th scope="row" className="px-2 py-1 font-normal text-muted-foreground">
                    {formaterX(x)}
                  </th>
                  {series.map((s) => {
                    const p = s.points.find((q) => q.x === x)
                    return (
                      <td key={s.id} className="px-2 py-1">
                        {p ? formaterNombre(p.y) : '—'}
                        {p?.niveau && <span className="text-muted-foreground"> · {LIBELLE_NIVEAU[p.niveau]}</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
