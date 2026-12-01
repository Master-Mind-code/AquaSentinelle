import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'

/**
 * Réglages par défaut des requêtes. Les données opérationnelles vieillissent vite :
 * 30 s de fraîcheur, rafraîchissement au retour sur l'onglet. Pas de nouvel essai
 * sur 4xx (inutile), deux essais sur réseau / 5xx.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (echecs, erreur) => {
        if (erreur instanceof ApiError && erreur.status >= 400 && erreur.status < 500) return false
        return echecs < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
})
