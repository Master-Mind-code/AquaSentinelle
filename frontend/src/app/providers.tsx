import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { configurerNonAutorise } from '@/lib/api'
import { queryClient } from './query-client'
import { router } from './router'
import { ThemeProvider } from './theme'

/**
 * Session expirée en cours d'utilisation (401 sur une requête) : on vide le cache,
 * on prévient l'opérateur et on renvoie vers /connexion en gardant la page courante.
 */
function GestionSessionExpiree() {
  useEffect(() => {
    let dejaSignale = false
    configurerNonAutorise(() => {
      if (dejaSignale) return
      dejaSignale = true
      queryClient.clear() // la session (et un nouveau jeton CSRF) sera relue par la page de connexion
      toast.warning('Votre session a expiré. Reconnectez-vous pour continuer.')
      const base = import.meta.env.BASE_URL.replace(/\/$/, '')
      const courant = window.location.pathname.slice(base.length) + window.location.search
      void router.navigate(`/connexion?suivant=${encodeURIComponent(courant || '/')}`, { replace: true })
      window.setTimeout(() => (dejaSignale = false), 2000)
    })
    return () => configurerNonAutorise(null)
  }, [])
  return null
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={300}>
          <GestionSessionExpiree />
          {children}
          <Toaster position="top-right" richColors closeButton />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
