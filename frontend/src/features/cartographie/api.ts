import type { Zone } from '@/features/commandement/api'
import { api } from '@/lib/api'

/**
 * Cartographie du risque. Contrat : GET /api/v1/op/zones (modèle `Zone`).
 * Autres couches disponibles pour l'écran : /rivieres, /capteurs, /points, /lieux, /zones/{id}/scores
 * (voir docs/06-CONCEPTION/API_CONSOLE.md).
 */
export type { Zone }

export const lireZones = (signal?: AbortSignal) => api.get<Zone[]>('/zones', { signal })
