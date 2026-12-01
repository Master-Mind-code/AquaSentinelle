/**
 * Fraîcheur de la dernière collecte (SODEXAM, prévisions, débits), partagée par l'en-tête de la coquille
 * et le Centre de commandement : un seul jeu de seuils pour toute la console.
 *
 * Les seuils sont exprimés en cycles du planificateur : en retard au-delà de 2 cycles manqués,
 * en panne au-delà de 6. Avec la période par défaut (60 min), cela donne 2 h et 6 h.
 * La période réelle est fournie par l'API (`TableauDeBord.planificateur_minutes`) : la passer en paramètre ;
 * la valeur par défaut ne sert que tant qu'elle n'est pas connue.
 */

export type EtatFraicheur = 'ok' | 'retard' | 'panne'

/** Période du planificateur par défaut, en minutes (repli si `planificateur_minutes` est inconnu). */
export const PERIODE_PLANIFICATEUR_MIN = 60

const CYCLES_AVANT_RETARD = 2
const CYCLES_AVANT_PANNE = 6

/** « panne » aussi si aucune collecte n'a jamais eu lieu. */
export function fraicheurCollecte(
  derniere: string | null | undefined,
  maintenant: Date,
  periodeMinutes: number = PERIODE_PLANIFICATEUR_MIN,
): EtatFraicheur {
  if (!derniere) return 'panne'
  const cycles = (maintenant.getTime() - Date.parse(derniere)) / (periodeMinutes * 60_000)
  return cycles <= CYCLES_AVANT_RETARD ? 'ok' : cycles <= CYCLES_AVANT_PANNE ? 'retard' : 'panne'
}
