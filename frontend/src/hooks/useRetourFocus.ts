import { useCallback, useRef } from 'react'

const FOCALISABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'

interface Memo {
  el: HTMLElement
  /** Liste (marquée `data-retour-focus`) et rang de la ligne qui contenait l'élément déclencheur. */
  liste: Element | null
  rang: number
}

export interface OptionsRestitution {
  /** L'élément d'origine quitte la liste (décision prise) : aller directement à la ligne voisine. */
  retire?: boolean
  /** Dernier recours (titre de liste ou de panneau, `tabIndex={-1}`) quand ni l'origine ni une voisine n'existent. */
  repli?: () => HTMLElement | null | undefined
}

/**
 * Restitution du focus à la fermeture d'un dialogue ou d'un panneau (WCAG 2.4.3).
 * `memoriser()` à l'ouverture (élément actif), `restituer()` à la fermeture (dans `onCloseAutoFocus`, après
 * `preventDefault()`). Si l'élément d'origine a quitté le DOM, ou si `retire` est demandé, le focus va au premier
 * élément focalisable de la ligne suivante (sinon précédente) de la même liste, puis au repli.
 */
export function useRetourFocus() {
  const memo = useRef<Memo | null>(null)

  const memoriser = useCallback((el?: Element | null) => {
    const cible = el ?? document.activeElement
    if (!(cible instanceof HTMLElement) || cible === document.body) {
      memo.current = null
      return
    }
    const liste = cible.closest('[data-retour-focus]')
    const ligne = liste ? [...liste.children].find((c) => c.contains(cible)) : undefined
    memo.current = { el: cible, liste: liste ?? null, rang: ligne && liste ? [...liste.children].indexOf(ligne) : -1 }
  }, [])

  const restituer = useCallback(({ retire = false, repli }: OptionsRestitution = {}) => {
    const m = memo.current
    memo.current = null
    let cible: HTMLElement | null = null
    if (m && !retire && m.el.isConnected) cible = m.el
    if (!cible && m?.liste?.isConnected && m.rang >= 0) {
      const lignes = [...m.liste.children]
      // L'origine encore affichée (retrait pas encore appliqué) est sautée : suivante, sinon précédente.
      const origineLa = lignes[m.rang]?.contains(m.el) ?? false
      const ordre = origineLa ? [m.rang + 1, m.rang - 1] : [m.rang, m.rang - 1]
      for (const i of ordre) {
        const el = lignes[i]?.querySelector<HTMLElement>(FOCALISABLE)
        if (el) {
          cible = el
          break
        }
      }
    }
    cible ??= repli?.() ?? null
    if (!cible && m?.el.isConnected) cible = m.el
    cible?.focus()
  }, [])

  return { memoriser, restituer }
}
