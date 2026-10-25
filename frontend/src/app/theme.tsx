import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * Thème clair / sombre. Même mécanique que le portail : attribut data-theme sur <html>,
 * choix mémorisé sous la clé « aqua-theme » (partagée avec le portail, même origine),
 * sinon réglage du système. Le script en tête d'index.html l'applique avant le premier rendu.
 */
export type Theme = 'light' | 'dark'
const CLE = 'aqua-theme'

interface ContexteTheme {
  theme: Theme
  basculer: () => void
  definir: (theme: Theme) => void
}

const Contexte = createContext<ContexteTheme | null>(null)

function themeInitial(): Theme {
  const attribut = document.documentElement.getAttribute('data-theme')
  if (attribut === 'light' || attribut === 'dark') return attribut
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(themeInitial)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#070B14' : '#EFF3F7')
  }, [theme])

  // Suit le système tant que l'opérateur n'a rien choisi explicitement.
  useEffect(() => {
    const requete = window.matchMedia('(prefers-color-scheme: dark)')
    const surChangement = (e: MediaQueryListEvent) => {
      let choisi: string | null = null
      try {
        choisi = localStorage.getItem(CLE)
      } catch {
        /* stockage indisponible */
      }
      if (choisi !== 'light' && choisi !== 'dark') setTheme(e.matches ? 'dark' : 'light')
    }
    requete.addEventListener('change', surChangement)
    return () => requete.removeEventListener('change', surChangement)
  }, [])

  const definir = useCallback((t: Theme) => {
    setTheme(t)
    try {
      localStorage.setItem(CLE, t)
    } catch {
      /* navigation privée : le choix vaut pour la session */
    }
  }, [])

  const valeur = useMemo<ContexteTheme>(
    () => ({ theme, definir, basculer: () => definir(theme === 'dark' ? 'light' : 'dark') }),
    [theme, definir],
  )

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(Contexte)
  if (!ctx) throw new Error('useTheme doit être utilisé dans <ThemeProvider>')
  return ctx
}
