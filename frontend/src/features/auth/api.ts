import { api, definirJetonCsrf } from '@/lib/api'

/**
 * Session opérateur — contrat docs/06-CONCEPTION/API_CONSOLE.md (app/routes_api_op.py) :
 *   GET    /session  → 200 { connecte, operateur | null, csrf }   (toujours 200, même sans session)
 *   POST   /session  { identifiant, mot_de_passe } + X-CSRF-Token → 200 EtatSession | 401 | 429
 *   DELETE /session  + X-CSRF-Token → 204
 * Le jeton CSRF change à la connexion (nouvelle session) : il est remémorisé à chaque réponse.
 */
export type RoleOperateur = 'operateur' | 'admin'

export interface Operateur {
  identifiant: string
  nom: string
  role: RoleOperateur
}

export interface EtatSession {
  connecte: boolean
  operateur: Operateur | null
  csrf: string
}

export interface Identifiants {
  identifiant: string
  mot_de_passe: string
}

const SESSION_DEMO: EtatSession = {
  connecte: true,
  operateur: { identifiant: 'demo', nom: 'Opérateur de démonstration', role: 'admin' },
  csrf: 'demo',
}
const modeDemo = import.meta.env.DEV && import.meta.env.VITE_SESSION_DEMO === '1'

export async function lireSession(signal?: AbortSignal): Promise<EtatSession> {
  if (modeDemo) return SESSION_DEMO
  const session = await api.get<EtatSession>('/session', { signal, ignorer401: true })
  definirJetonCsrf(session.csrf)
  return session
}

export async function ouvrirSession(identifiants: Identifiants): Promise<EtatSession> {
  if (modeDemo) return SESSION_DEMO
  const session = await api.post<EtatSession>('/session', identifiants, { ignorer401: true })
  definirJetonCsrf(session.csrf)
  return session
}

export async function fermerSession(): Promise<void> {
  if (modeDemo) return
  try {
    await api.delete<void>('/session', { ignorer401: true })
  } finally {
    definirJetonCsrf(null)
  }
}
