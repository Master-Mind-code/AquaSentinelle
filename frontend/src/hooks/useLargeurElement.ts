import { useEffect, useRef, useState } from 'react'

/** Largeur observée d'un élément (ResizeObserver) : les graphiques SVG se redessinent sans déformer le texte. */
export function useLargeurElement<T extends HTMLElement>(largeurInitiale = 480) {
  const ref = useRef<T>(null)
  const [largeur, setLargeur] = useState(largeurInitiale)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observateur = new ResizeObserver(([entree]) => {
      const l = Math.round(entree.contentRect.width)
      // Arrondi : évite les rendus en cascade pour des variations sous-pixel.
      setLargeur((precedente) => (Math.abs(precedente - l) >= 1 ? l : precedente))
    })
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [])

  return [ref, largeur] as const
}
