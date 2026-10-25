import { useEffect, useState } from 'react'

/** Heure courante, rafraîchie à intervalle régulier (horloge, « il y a 5 min », fraîcheur des données). */
export function useMaintenant(intervalleMs = 1000): Date {
  const [maintenant, setMaintenant] = useState(() => new Date())
  useEffect(() => {
    const minuteur = window.setInterval(() => setMaintenant(new Date()), intervalleMs)
    return () => window.clearInterval(minuteur)
  }, [intervalleMs])
  return maintenant
}
