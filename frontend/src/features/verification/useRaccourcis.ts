import { useEffect, useRef } from 'react'

/** Touche (KeyboardEvent.key, en minuscules pour les lettres) → action. */
export type Raccourcis = Partial<Record<string, () => void>>

const CHAMPS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

function doitIgnorer(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return true
  const cible = e.target as HTMLElement | null
  if (cible) {
    if (CHAMPS.has(cible.tagName) || cible.isContentEditable) return true
    // Les flèches gardent leur rôle natif dans les onglets, groupes radio et zones défilables.
    if (e.key.startsWith('Arrow') && cible.closest('[role="tablist"], [role="radiogroup"], [data-defilable]')) return true
  }
  // Un dialogue, un menu ou une liste déroulante ouverts ont la main sur le clavier.
  return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'))
}

/**
 * Raccourcis clavier de l'écran. Un seul écouteur, enregistré une fois ; les actions sont lues dans une ref
 * (toujours les plus récentes, sans réabonnement à chaque rendu).
 */
export function useRaccourcis(raccourcis: Raccourcis, actif = true) {
  const ref = useRef(raccourcis)
  useEffect(() => {
    ref.current = raccourcis
  })

  useEffect(() => {
    if (!actif) return
    const surTouche = (e: KeyboardEvent) => {
      if (doitIgnorer(e)) return
      const cle = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const action = ref.current[cle]
      if (!action) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [actif])
}
