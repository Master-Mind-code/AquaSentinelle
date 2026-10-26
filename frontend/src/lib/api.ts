/**
 * Client HTTP de la console opérateur.
 *
 * Contrat : docs/06-CONCEPTION/API_CONSOLE.md ; schéma exact : /api/docs (OpenAPI) ; code : app/routes_api_op.py.
 * - Toutes les routes sont sous /api/v1/op (surcharge : VITE_API_BASE).
 * - Session par cookie HttpOnly : chaque requête part avec credentials: 'include'.
 * - CSRF : toute requête qui modifie l'état (POST, PUT, PATCH, DELETE) porte l'en-tête X-CSRF-Token.
 *   Le jeton est reçu avec la session (champ `csrf` de GET/POST /session) et gardé en mémoire ;
 *   un 403 « CSRF » déclenche une relecture du jeton et un seul rejeu. (Repli : cookie lisible `csrf_token`,
 *   non utilisé par le serveur actuel.)
 * - 401 : la session a expiré → le gestionnaire enregistré par l'application vide le cache et
 *   renvoie vers /connexion (voir src/app/providers.tsx).
 *
 * Les écrans n'appellent jamais fetch directement : ils passent par `api.*` dans
 * src/features/<ecran>/api.ts, puis par des hooks TanStack Query.
 */

export const API_BASE = (import.meta.env.VITE_API_BASE ?? '/api/v1/op').replace(/\/$/, '')

const ENTETE_CSRF = 'X-CSRF-Token'
const COOKIE_CSRF = 'csrf_token'
const DELAI_MAX_MS = 20_000
const METHODES_SURES = new Set(['GET', 'HEAD', 'OPTIONS'])

/* ---------------------------------------------------------------- */
/* Erreur typée                                                      */
/* ---------------------------------------------------------------- */

export class ApiError extends Error {
  readonly status: number
  readonly code: string | undefined
  readonly details: unknown

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  get estNonAutorise() {
    return this.status === 401
  }
  get estInterdit() {
    return this.status === 403
  }
  get estHorsLigne() {
    return this.status === 0
  }
}

/** Message lisible par un opérateur, quelle que soit l'erreur. */
export function messageErreur(erreur: unknown): string {
  if (erreur instanceof ApiError) return erreur.message
  if (erreur instanceof Error) return erreur.message
  return 'Une erreur inattendue est survenue.'
}

/* ---------------------------------------------------------------- */
/* Jeton CSRF                                                        */
/* ---------------------------------------------------------------- */

let jetonCsrf: string | null = null

export function definirJetonCsrf(jeton: string | null | undefined) {
  jetonCsrf = jeton ?? null
}

function lireJetonCsrf(): string | null {
  if (jetonCsrf) return jetonCsrf
  const motif = new RegExp(`(?:^|;\\s*)${COOKIE_CSRF}=([^;]+)`)
  const trouve = typeof document !== 'undefined' ? document.cookie.match(motif) : null
  return trouve ? decodeURIComponent(trouve[1]) : null
}

/* ---------------------------------------------------------------- */
/* Session expirée                                                   */
/* ---------------------------------------------------------------- */

type GestionnaireNonAutorise = () => void
let surNonAutorise: GestionnaireNonAutorise | null = null

/** Enregistré une seule fois par l'application (providers). */
export function configurerNonAutorise(gestionnaire: GestionnaireNonAutorise | null) {
  surNonAutorise = gestionnaire
}

/* ---------------------------------------------------------------- */
/* Requête                                                           */
/* ---------------------------------------------------------------- */

type Parametres = Record<string, string | number | boolean | null | undefined>

export interface OptionsRequete {
  /** Corps JSON (objet) ou FormData (envoi de photos). */
  corps?: unknown
  /** Paramètres de chaîne de requête ; null/undefined sont ignorés. */
  parametres?: Parametres
  /** Signal d'annulation (TanStack Query le fournit dans queryFn). */
  signal?: AbortSignal
  /** Ne pas déclencher la redirection vers /connexion sur 401 (lecture de session). */
  ignorer401?: boolean
  entetes?: Record<string, string>
  /**
   * Délai maximal de cette requête, en ms (défaut : 20 s). À relever pour les routes qui font un travail
   * long et synchrone (ex. validation d'une alerte rouge : diffusion des SMS dans la requête).
   */
  delaiMs?: number
  /** Interne : requête rejouée après rafraîchissement du jeton CSRF. */
  rejeu?: boolean
}

function construireUrl(chemin: string, parametres?: Parametres): string {
  const url = `${API_BASE}${chemin.startsWith('/') ? chemin : `/${chemin}`}`
  if (!parametres) return url
  const recherche = new URLSearchParams()
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur !== null && valeur !== undefined) recherche.set(cle, String(valeur))
  }
  const chaine = recherche.toString()
  return chaine ? `${url}?${chaine}` : url
}

async function extraireErreur(reponse: Response): Promise<ApiError> {
  let corps: unknown = null
  try {
    corps = await reponse.json()
  } catch {
    /* corps non JSON */
  }
  // Format FastAPI : { detail: string } ou { detail: [{ msg, loc }] } ; format maison : { message, code }.
  let message = `Erreur ${reponse.status}`
  let code: string | undefined
  if (corps && typeof corps === 'object') {
    const c = corps as { detail?: unknown; message?: unknown; code?: unknown }
    if (typeof c.message === 'string') message = c.message
    else if (typeof c.detail === 'string') message = c.detail
    else if (Array.isArray(c.detail) && c.detail.length > 0) {
      const premier = c.detail[0] as { msg?: string }
      message = premier.msg ?? message
    }
    if (typeof c.code === 'string') code = c.code
  }
  if (reponse.status === 401 && message.startsWith('Erreur')) message = 'Votre session a expiré. Reconnectez-vous.'
  if (reponse.status === 403 && message.startsWith('Erreur')) message = "Vous n'avez pas les droits pour cette action."
  if (reponse.status >= 500 && message.startsWith('Erreur')) message = 'Le serveur rencontre un problème. Réessayez dans un instant.'
  return new ApiError(message, reponse.status, code, corps)
}

export async function requete<T>(methode: string, chemin: string, options: OptionsRequete = {}): Promise<T> {
  const { corps, parametres, signal, ignorer401, entetes, delaiMs = DELAI_MAX_MS } = options
  const m = methode.toUpperCase()

  const headers = new Headers({ Accept: 'application/json', ...entetes })
  let body: BodyInit | undefined
  if (corps instanceof FormData) {
    body = corps // le navigateur pose lui-même le Content-Type multipart
  } else if (corps !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(corps)
  }
  if (!METHODES_SURES.has(m)) {
    const jeton = lireJetonCsrf()
    if (jeton) headers.set(ENTETE_CSRF, jeton)
  }

  const delai = AbortSignal.timeout(delaiMs)
  const signalFinal = signal ? AbortSignal.any([signal, delai]) : delai

  let reponse: Response
  try {
    reponse = await fetch(construireUrl(chemin, parametres), {
      method: m,
      headers,
      body,
      credentials: 'include',
      signal: signalFinal,
    })
  } catch (e) {
    if (signal?.aborted) throw e // annulation volontaire : TanStack Query l'ignore
    const message = delai.aborted
      ? 'Le serveur met trop de temps à répondre.'
      : 'Connexion au serveur impossible. Vérifiez le réseau.'
    throw new ApiError(message, 0)
  }

  if (!reponse.ok) {
    const erreur = await extraireErreur(reponse)
    // Jeton CSRF périmé (session renouvelée ailleurs) : on le relit une fois puis on rejoue la requête.
    if (erreur.estInterdit && !METHODES_SURES.has(m) && !options.rejeu && /csrf/i.test(erreur.message)) {
      try {
        const session = await requete<{ csrf?: string }>('GET', '/session', { ignorer401: true, signal })
        definirJetonCsrf(session.csrf)
        return await requete<T>(methode, chemin, { ...options, rejeu: true })
      } catch {
        /* on remonte l'erreur d'origine */
      }
    }
    if (erreur.estNonAutorise && !ignorer401) surNonAutorise?.()
    throw erreur
  }

  if (reponse.status === 204) return undefined as T
  const type = reponse.headers.get('Content-Type') ?? ''
  if (!type.includes('application/json')) return (await reponse.text()) as T
  return (await reponse.json()) as T
}

export const api = {
  get: <T>(chemin: string, options?: Omit<OptionsRequete, 'corps'>) => requete<T>('GET', chemin, options),
  post: <T>(chemin: string, corps?: unknown, options?: OptionsRequete) => requete<T>('POST', chemin, { ...options, corps }),
  put: <T>(chemin: string, corps?: unknown, options?: OptionsRequete) => requete<T>('PUT', chemin, { ...options, corps }),
  patch: <T>(chemin: string, corps?: unknown, options?: OptionsRequete) => requete<T>('PATCH', chemin, { ...options, corps }),
  delete: <T>(chemin: string, options?: OptionsRequete) => requete<T>('DELETE', chemin, options),
}
