import { useTableauDeBord } from '@/features/commandement/hooks'
import type { TableauDeBord } from '@/features/commandement/api'
import type { NiveauOuInconnu } from '@/lib/niveaux'

/**
 * État général affiché en permanence dans la coquille (en-tête, bandeau de vigilance, cloche),
 * dérivé du tableau de bord (même requête que l'écran Centre de commandement).
 */
export interface EtatSysteme {
  /** Niveau le plus élevé en cours sur les zones suivies. */
  niveau_global: NiveauOuInconnu
  /** Zones au niveau le plus élevé (pour le message du bandeau). */
  zones_concernees: string[]
  repartition: TableauDeBord['repartition']
  capteurs: TableauDeBord['capteurs']
  /** Décisions humaines en attente (alertes + signalements + demandes d'aide). */
  a_traiter: TableauDeBord['compteurs']
  derniere_collecte: string | null
  /** Période du cycle collecte → score → alertes (minutes). */
  planificateur_minutes: number
  /** Faux : aucune collecte ni aucun calcul automatique n'aura lieu. */
  planificateur_actif: boolean
}

function deriver(t: TableauDeBord): EtatSysteme {
  const { rouge, orange, vert } = t.repartition
  const niveau_global: NiveauOuInconnu = rouge > 0 ? 'rouge' : orange > 0 ? 'orange' : vert > 0 ? 'vert' : 'inconnu'
  const zones_concernees =
    niveau_global === 'rouge' || niveau_global === 'orange'
      ? t.zones.filter((z) => z.niveau === niveau_global).map((z) => z.nom)
      : []
  return {
    niveau_global,
    zones_concernees,
    repartition: t.repartition,
    capteurs: t.capteurs,
    a_traiter: t.compteurs,
    derniere_collecte: t.derniere_collecte,
    planificateur_minutes: t.planificateur_minutes,
    planificateur_actif: t.planificateur_actif,
  }
}

export function useEtatSysteme() {
  return useTableauDeBord(deriver)
}
