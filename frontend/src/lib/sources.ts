/**
 * Libellé lisible de la source d'un score (`Zone.source`, `Score.source`, `Entrees.source`,
 * `Entrees.source_observee`…), partagé par toute la console : un seul vocabulaire.
 * Valeurs connues côté serveur : chirps_max, pluviometre, simulation, imerg_early, prevision_max, glofas,
 * ou l'identifiant d'un capteur (`CAP-...`).
 */
const LIBELLE_SOURCE: Record<string, string> = {
  chirps_max: 'CHIRPS (satellite)',
  imerg_early: 'IMERG (satellite)',
  pluviometre: 'Pluviomètre relais',
  simulation: 'Simulation',
  prevision_max: 'Prévision (max. des modèles)',
  glofas: 'GloFAS (débit prévu)',
}

export function libelleSource(source: string | null | undefined): string {
  if (!source) return 'Aucune source'
  if (source.startsWith('CAP-')) return `Capteur ${source}`
  return LIBELLE_SOURCE[source] ?? source
}
