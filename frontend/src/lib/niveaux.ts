/**
 * Niveaux d'alerte : le vocabulaire commun au portail citoyen et à la console.
 * Vert, orange et rouge ne servent jamais de décoration (MASTER.md §2).
 */
export const NIVEAUX = ['vert', 'orange', 'rouge'] as const
export type Niveau = (typeof NIVEAUX)[number]
/** « inconnu » : capteur muet ou donnée absente — jamais affiché comme vert. */
export type NiveauOuInconnu = Niveau | 'inconnu'

export const LIBELLE_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: 'Vert',
  orange: 'Orange',
  rouge: 'Rouge',
  inconnu: 'Indéterminé',
}

export const SENS_NIVEAU: Record<NiveauOuInconnu, string> = {
  vert: 'Situation normale',
  orange: 'Vigilance : risque de débordement',
  rouge: 'Danger : inondation en cours ou imminente',
  inconnu: 'Donnée indisponible',
}

/** Rang pour trier du plus grave au moins grave. */
export const GRAVITE_NIVEAU: Record<NiveauOuInconnu, number> = { rouge: 3, orange: 2, vert: 1, inconnu: 0 }

export function estNiveau(valeur: unknown): valeur is Niveau {
  return typeof valeur === 'string' && (NIVEAUX as readonly string[]).includes(valeur)
}
