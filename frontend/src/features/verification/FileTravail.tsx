import { CloudRain, ImageOff } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { formaterDepuis } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LigneFile } from './file'

export interface FileTravailProps {
  libelle: string
  lignes: LigneFile[]
  indexCourant: number
  onChoisir: (index: number, id: number) => void
}

/**
 * File de travail d'un onglet : lignes à deux niveaux, plus ancien en premier (ordre du serveur).
 * La ligne ouverte prend le fond « actif » et un liseré interne, distinct du survol et du focus.
 */
export function FileTravail({ libelle, lignes, indexCourant, onChoisir }: FileTravailProps) {
  const refCourante = useRef<HTMLButtonElement>(null)
  const refListe = useRef<HTMLUListElement>(null)

  // Garder la ligne ouverte visible dans la liste défilante (navigation J / K). On ne fait défiler que la liste :
  // ni la page, ni le focus ne bougent (le lien d'évitement et l'ordre de tabulation restent intacts).
  useEffect(() => {
    const liste = refListe.current
    const ligne = refCourante.current
    if (!liste || !ligne) return
    const l = ligne.getBoundingClientRect()
    const c = liste.getBoundingClientRect()
    if (l.top < c.top) liste.scrollTop -= c.top - l.top
    else if (l.bottom > c.bottom) liste.scrollTop += l.bottom - c.bottom
  }, [indexCourant])

  return (
    <nav aria-label={libelle} className="min-w-0 rounded-xl border bg-card">
      <p className="border-b px-3 py-2 text-xs text-muted-foreground">
        <span className="chiffres font-semibold text-foreground">{lignes.length}</span> à traiter · plus ancien en premier
      </p>
      <ul
        ref={refListe}
        className="max-h-80 overflow-y-auto overscroll-contain rounded-b-xl p-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:max-h-[calc(100dvh-16rem)]"
      >
        {lignes.map((l, i) => {
          const courant = i === indexCourant
          return (
            <li key={l.id} className="[contain-intrinsic-size:auto_4rem] [content-visibility:auto]">
              <button
                ref={courant ? refCourante : undefined}
                type="button"
                aria-current={courant ? 'true' : undefined}
                onClick={() => onChoisir(i, l.id)}
                className={cn(
                  'relative flex w-full touch-manipulation items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                  'hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
                  courant && 'bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft',
                )}
              >
                {courant && <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" />}
                <Vignette ligne={l} />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{l.titre}</span>
                    <span className="chiffres shrink-0 text-xs text-muted-foreground">{formaterDepuis(l.recu_le)}</span>
                  </span>
                  <span className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
                    <span className="truncate text-xs text-muted-foreground">{l.detail}</span>
                    {l.marque && (
                      <span
                        className={cn(
                          'shrink-0 rounded-sm border px-1.5 text-xs leading-5 font-semibold whitespace-nowrap',
                          l.marque.ton === 'rouge'
                            ? 'border-niveau-rouge/40 bg-niveau-rouge-fond text-niveau-rouge-encre'
                            : 'border-border bg-surface-2 text-muted-foreground',
                        )}
                      >
                        {l.marque.texte}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Vignette 48 px : la photo elle-même, ou un repère neutre (relevé, pas de photo). */
function Vignette({ ligne }: { ligne: LigneFile }) {
  if (ligne.photo) {
    return (
      <img
        src={ligne.photo}
        alt=""
        loading="lazy"
        decoding="async"
        width={48}
        height={48}
        className="size-12 shrink-0 rounded-md bg-surface-2 object-cover"
      />
    )
  }
  const Icone = ligne.releve ? CloudRain : ImageOff
  return (
    <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-md border border-dashed text-muted-foreground">
      <Icone className="size-4" />
    </span>
  )
}
