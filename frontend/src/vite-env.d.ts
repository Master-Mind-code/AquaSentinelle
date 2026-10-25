/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Racine de l'API console (défaut : /api/v1/op). */
  readonly VITE_API_BASE?: string
  /** « 1 » : session fictive, pour travailler sur les écrans sans l'API. Jamais en production. */
  readonly VITE_SESSION_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
