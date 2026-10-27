import { api } from '@/lib/api'

/**
 * Vérification photos & IA. Contrat : docs/06-CONCEPTION/API_CONSOLE.md ; types recopiés des modèles Pydantic
 * de app/routes_api_op.py (`FileVerification`, `EtatIA`, `DecisionObservation`, `DecisionSignalement`,
 * `DecisionReleve`, `Resultat`). Dates : ISO 8601 UTC ; jours : AAAA-MM-JJ.
 *
 * Photos : le champ `photo` est déjà un chemin absolu servi par les routes Jinja avec la même session
 * (`/operateur/photos/{point}/{fichier}.jpg`, `/operateur/photos-signalements/{fichier}.jpg`) ; à utiliser tel quel.
 */
export type Classe = 'propre' | 'partiel' | 'bouche'

export interface AvisIA {
  /** Classe proposée (MobileNet en priorité, sinon modèle de vision). null : pas encore analysée ou indéterminée. */
  classe: Classe | null
  /** 0 à 1. Pour le modèle de vision, valeur discrète (faible 0,4 · moyenne 0,65 · élevée 0,85). */
  confiance: number | null
  modele: string | null
  obstruction_pct: number | null
  justification: string | null
  est_caniveau: boolean | null
  personne_visible: boolean | null
  analyse_le: string | null
}

export interface ObservationAVerifier {
  id: number
  point_id: string
  zone_id: string
  /** Position du point de contrôle (WGS 84). */
  lat: number
  lon: number
  /** Description du point de contrôle. */
  description: string | null
  demo: boolean
  recu_le: string
  photo: string | null
  /** Déclaration humaine du relais. */
  avis_relais: Classe | null
  eau_stagnante: boolean | null
  dechets_visibles: boolean | null
  /** Classe retenue à ce stade (celle que « garder » conserve). */
  classe: Classe | null
  motif: string | null
  pseudo: string | null
  fiabilite: number | null
  ia: AvisIA
}

export interface SignalementAVerifier {
  id: number
  type: string
  libelle: string
  description: string | null
  lat: number
  lon: number
  precision_m: number | null
  zone: string | null
  recu_le: string
  expire_le: string
  photo: string | null
  motif: string | null
  pseudo: string | null
  fiabilite: number | null
}

export interface ReleveAVerifier {
  id: number
  zone_id: string
  zone: string
  jour: string
  pluie_mm: number
  recu_le: string
  motif: string | null
  pseudo: string | null
  fiabilite: number | null
}

export type TypeVerification = 'observation' | 'signalement' | 'releve'

/**
 * Une des 30 dernières décisions, tous types confondus (observations, signalements, relevés),
 * triées par `decide_le` (à défaut `recu_le`), les plus récentes d'abord.
 */
export interface DecisionRecente {
  type: TypeVerification
  id: number
  /** Observations seulement. */
  point_id: string | null
  zone_id: string | null
  /** Ce qui a été décidé, en clair : « Point ATT-002 », type de signalement, « Relevé 90 mm du 26/10/2026 ». */
  libelle: string
  /** Observations seulement. */
  classe: Classe | null
  statut: string
  motif: string | null
  /** Identifiant de l'opérateur, ou « automatique ». */
  valide_par: string | null
  recu_le: string
  /** Moment de la décision ; null pour une décision automatique ou inconnue. */
  decide_le: string | null
  /**
   * decide_le + 120 s si la décision est celle de l'opérateur connecté, sinon null. Indicatif :
   * POST …/annulation tranche (conséquences déjà produites → 409).
   */
  annulable_jusqu_au: string | null
  pseudo: string | null
}

/** Réponse de POST /{observations|signalements|releves}/{id}/annulation (DEC-26). */
export interface ResultatAnnulation {
  type: TypeVerification
  id: number
  /** « valide » : annulation d'un « résolu » posé sur un signalement déjà validé. */
  statut: 'a_valider' | 'valide'
  decision_annulee: string
}

export interface Relais {
  pseudo: string
  fiabilite: number
  nb_observations: number
  nb_confirmees: number
  nb_rejetees: number
}

export interface FileVerification {
  observations: ObservationAVerifier[]
  signalements: SignalementAVerifier[]
  releves: ReleveAVerifier[]
  decisions_recentes: DecisionRecente[]
  relais: Relais[]
}

export interface EtatIA {
  /** Modèle embarqué (models/caniveaux.onnx) chargé. */
  mobilenet: boolean
  /** Modèle de vision Ollama joignable. */
  vision: boolean
  modele_vision: string
}

export interface Resultat {
  id: number
  statut: string
}

/** Une décision de l'opérateur, quel que soit le type d'élément. */
export type Decision =
  | { type: 'observation'; id: number; decision: 'valide' | 'rejete'; classe?: Classe | null }
  | { type: 'signalement'; id: number; decision: 'valide' | 'rejete' | 'resolu' }
  | { type: 'releve'; id: number; decision: 'valide' | 'rejete' }

export const lireFileVerification = (signal?: AbortSignal) => api.get<FileVerification>('/verifications', { signal })

/** Peut prendre quelques secondes si Ollama ne répond pas : appel séparé, jamais bloquant pour l'écran. */
export const lireEtatIA = (signal?: AbortSignal) => api.get<EtatIA>('/ia/etat', { signal })

/** Délai d'annulation d'une décision côté serveur (ANNULATION_SECONDES, DEC-26). */
export const ANNULATION_MS = 120_000

const SEGMENT: Record<TypeVerification, string> = {
  observation: 'observations',
  signalement: 'signalements',
  releve: 'releves',
}

/**
 * Remet un élément « à vérifier » (DEC-26). 403 : décision d'un autre opérateur ; 404 : élément inconnu ;
 * 409 : rien à annuler, décision automatique, délai dépassé ou décision déjà prise en compte par un score.
 */
export const annulerDecision = (type: TypeVerification, id: number) =>
  api.post<ResultatAnnulation>(`/${SEGMENT[type]}/${id}/annulation`)

export function envoyerDecision(d: Decision): Promise<Resultat> {
  switch (d.type) {
    case 'observation':
      return api.post<Resultat>(`/observations/${d.id}/decision`, {
        decision: d.decision,
        ...(d.classe ? { classe: d.classe } : {}),
      })
    case 'signalement':
      return api.post<Resultat>(`/signalements/${d.id}/decision`, { decision: d.decision })
    case 'releve':
      return api.post<Resultat>(`/releves/${d.id}/decision`, { decision: d.decision })
  }
}
