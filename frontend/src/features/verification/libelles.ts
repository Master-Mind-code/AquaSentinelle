import type { Classe, Decision, ObservationAVerifier } from './api'

/** Libellés des classes : identiques à CLASSES de app/web.py (pages Jinja). */
export const CLASSES: Record<Classe, string> = {
  propre: 'Propre',
  partiel: 'Partiellement bouché',
  bouche: 'Bouché',
}
/** Espace insécable (unités : « 12 mm », « ± 8 m »). */
export const INSECABLE = String.fromCharCode(160)

export const ORDRE_CLASSES: readonly Classe[] = ['propre', 'partiel', 'bouche']

/** Statuts des décisions : sous-ensemble de STATUTS de app/web.py. */
export const STATUTS: Record<string, string> = {
  valide: 'Validé',
  rejete: 'Rejeté',
  a_valider: 'À vérifier',
  resolu: 'Résolu',
}

export const libelleStatut = (statut: string) => STATUTS[statut] ?? statut

const DECISIONS: Record<Decision['decision'], string> = {
  valide: 'validé',
  rejete: 'rejeté',
  resolu: 'marqué résolu',
}

export function libelleDecision(d: Decision): string {
  const base = DECISIONS[d.decision]
  if (d.type === 'observation' && d.classe) return `${base}, classe corrigée en « ${CLASSES[d.classe]} »`
  return base
}

const fiabilite = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 })
export const formaterFiabilite = (f: number | null) => (f == null ? null : fiabilite.format(f))
export const formaterPourcent = (x: number) => pourcent.format(x)

/**
 * Comparaison entre la déclaration du relais et l'avis de l'IA, sur la même règle que
 * src/recoupement.py (reaction_avis_ia) : un écart de deux crans (propre contre bouché) est un désaccord net.
 */
export type Concordance =
  | { type: 'en_attente' }
  | { type: 'hors_sujet' }
  | { type: 'indetermine' }
  | { type: 'sans_declaration'; ia: Classe }
  | { type: 'accord'; classe: Classe }
  | { type: 'ecart'; relais: Classe; ia: Classe }
  | { type: 'desaccord'; relais: Classe; ia: Classe }

export function concordance(o: Pick<ObservationAVerifier, 'avis_relais' | 'ia'>): Concordance {
  const { ia, avis_relais } = o
  if (!ia.analyse_le && !ia.classe) return { type: 'en_attente' }
  if (ia.est_caniveau === false) return { type: 'hors_sujet' }
  if (!ia.classe) return { type: 'indetermine' }
  if (!avis_relais) return { type: 'sans_declaration', ia: ia.classe }
  const ecart = Math.abs(ORDRE_CLASSES.indexOf(avis_relais) - ORDRE_CLASSES.indexOf(ia.classe))
  if (ecart === 0) return { type: 'accord', classe: ia.classe }
  if (ecart === 1) return { type: 'ecart', relais: avis_relais, ia: ia.classe }
  return { type: 'desaccord', relais: avis_relais, ia: ia.classe }
}

/** Désaccord à signaler dans la file (pastille) : hors sujet ou désaccord net. */
export const estAlerteIA = (o: Pick<ObservationAVerifier, 'avis_relais' | 'ia'>) => {
  const c = concordance(o).type
  return c === 'desaccord' || c === 'hors_sujet'
}

/** Lien OpenStreetMap centré sur un signalement (comme la page Jinja). */
export const lienCarte = (lat: number, lon: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`

/** Jour AAAA-MM-JJ → « 25/10/2026 » sans décalage de fuseau. */
export function formaterJour(jour: string): string {
  const [a, m, j] = jour.split('-')
  return a && m && j ? `${j}/${m}/${a}` : jour
}
