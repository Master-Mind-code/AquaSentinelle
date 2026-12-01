import { ImageOff, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const NIVEAUX_ZOOM = [1, 1.5, 2, 3, 4] as const

export interface PhotoAgrandissableProps {
  src: string | null
  /** Texte alternatif : ce que montre la photo, d'où et de qui elle vient. */
  alt: string
  titre: string
  ouvert: boolean
  onOuvertChange: (ouvert: boolean) => void
  className?: string
}

/**
 * Photo d'un élément à vérifier. Clic (ou Entrée, ou raccourci Z) : ouverture en grand dans un dialogue,
 * avec zoom (boutons, touches + / − / 0) et déplacement par défilement ou flèches dans la zone d'image.
 */
export function PhotoAgrandissable({ src, alt, titre, ouvert, onOuvertChange, className }: PhotoAgrandissableProps) {
  // La clé remet l'état d'erreur à zéro quand la photo change (élément suivant).
  return <Photo key={src ?? 'aucune'} {...{ src, alt, titre, ouvert, onOuvertChange, className }} />
}

function Photo({ src, alt, titre, ouvert, onOuvertChange, className }: PhotoAgrandissableProps) {
  const [enErreur, setEnErreur] = useState(false)
  const [rang, setRang] = useState(0)
  const zoom = NIVEAUX_ZOOM[rang]
  const refBouton = useRef<HTMLButtonElement>(null)
  // Élément actif à l'ouverture (le bouton photo, ou celui qui avait le focus quand Z a été pressé).
  const refOrigine = useRef<HTMLElement | null>(null)

  if (!src || enErreur) {
    return (
      <div
        className={cn(
          'grid aspect-[4/3] w-full place-items-center rounded-lg border border-dashed bg-surface-2 text-center text-muted-foreground',
          className,
        )}
      >
        <div className="flex flex-col items-center gap-2 px-4">
          <ImageOff aria-hidden className="size-7" />
          <p className="text-sm">
            {src ? 'Photo introuvable sur le serveur (fichier absent ou session expirée).' : 'Aucune photo jointe.'}
          </p>
        </div>
      </div>
    )
  }

  const changerZoom = (delta: number) => setRang((r) => Math.min(NIVEAUX_ZOOM.length - 1, Math.max(0, r + delta)))

  const surTouche = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      changerZoom(1)
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault()
      changerZoom(-1)
    } else if (e.key === '0') {
      e.preventDefault()
      setRang(0)
    }
  }

  return (
    <>
      <button
        ref={refBouton}
        type="button"
        onClick={() => onOuvertChange(true)}
        aria-label={`Agrandir la photo : ${alt}`}
        aria-keyshortcuts="Z"
        className={cn(
          'group relative block w-full overflow-hidden rounded-lg border bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          className,
        )}
      >
        <img
          src={src}
          alt={alt}
          width={800}
          height={600}
          decoding="async"
          onError={() => setEnErreur(true)}
          className="aspect-[4/3] h-auto w-full object-contain"
        />
        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs font-semibold text-foreground group-hover:bg-surface-2">
          <Maximize2 aria-hidden className="size-3.5" />
          Agrandir <kbd className="font-sans text-muted-foreground">Z</kbd>
        </span>
      </button>

      <Dialog
        open={ouvert}
        onOpenChange={(o) => {
          onOuvertChange(o)
          if (!o) setRang(0)
        }}
      >
        <DialogContent
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 sm:max-w-5xl"
          onKeyDown={surTouche}
          onOpenAutoFocus={() => {
            const actif = document.activeElement
            refOrigine.current = actif instanceof HTMLElement && actif !== document.body ? actif : null
          }}
          onCloseAutoFocus={(e) => {
            // Dialogue piloté sans déclencheur Radix : le focus reviendrait sur <body>.
            e.preventDefault()
            const origine = refOrigine.current
            refOrigine.current = null
            ;(origine?.isConnected ? origine : refBouton.current)?.focus()
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-semibold">{titre}</DialogTitle>
            <DialogDescription>
              Zoom : boutons ou touches + et −, 0 pour revenir. Déplacez-vous en faisant défiler ou avec les flèches.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => changerZoom(-1)} disabled={rang === 0} aria-label="Dézoomer">
              <ZoomOut aria-hidden />
            </Button>
            <output className="chiffres min-w-14 text-center text-sm font-semibold" aria-live="polite">
              {Math.round(zoom * 100)} %
            </output>
            <Button
              variant="outline"
              size="sm"
              onClick={() => changerZoom(1)}
              disabled={rang === NIVEAUX_ZOOM.length - 1}
              aria-label="Zoomer"
            >
              <ZoomIn aria-hidden />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRang(0)} disabled={rang === 0}>
              Taille d'origine
            </Button>
          </div>
          <div
            tabIndex={0}
            role="group"
            aria-label="Zone de la photo, défilable quand elle est zoomée"
            data-defilable
            className="min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg bg-surface-2"
          >
            <img
              src={src}
              alt={alt}
              width={1600}
              height={1200}
              style={{ width: `${zoom * 100}%` }}
              className="mx-auto block h-auto max-w-none"
              onDoubleClick={() => changerZoom(rang === NIVEAUX_ZOOM.length - 1 ? -rang : 1)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
