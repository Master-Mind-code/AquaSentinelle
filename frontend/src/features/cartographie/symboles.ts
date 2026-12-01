import L from 'leaflet'
import type { NiveauOuInconnu } from '@/lib/niveaux'
import { echapperHtml, type CleCouche } from './modele'

/**
 * Symboles de la carte, en SVG dans des DivIcon Leaflet (jamais les images par défaut de Leaflet).
 * - Le niveau (ou l'état d'un caniveau) est porté par la couleur ET la forme, comme NiveauBadge :
 *   rond = vert, triangle = orange, octogone = rouge, point d'interrogation = indéterminé.
 * - La catégorie d'objet est portée par un pictogramme Lucide (tracés recopiés de lucide-react, licence ISC)
 *   sur une tuile neutre : la couleur reste réservée aux niveaux.
 * Les couleurs passent par les classes des jetons (fill-niveau-*, bg-card…) : elles suivent le thème.
 * Les chaînes de classes sont écrites en entier pour que Tailwind les détecte.
 */

const svg = (contenu: string, classes: string, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="${classes}" ${extra}>${contenu}</svg>`

/* --- Formes de niveau --------------------------------------------- */

const FORMES: Record<NiveauOuInconnu, string> = {
  vert: '<circle cx="12" cy="12" r="9.5"/>',
  orange: '<path d="M12 2.2 22.6 20.6H1.4Z"/>',
  rouge: '<path d="M8.1 1.6h7.8l5.5 5.5v7.8l-5.5 5.5H8.1l-5.5-5.5V7.1Z"/>',
  inconnu: '<circle cx="12" cy="12" r="9.5"/>',
}

const INTERROGATION =
  '<path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.6-2.7 2.6" fill="none" stroke-width="2.4" stroke-linecap="round" class="stroke-white"/>' +
  '<path d="M12 16.8h.01" fill="none" stroke-width="3" stroke-linecap="round" class="stroke-white"/>'

const REMPLISSAGE: Record<NiveauOuInconnu, string> = {
  vert: 'fill-niveau-vert',
  orange: 'fill-niveau-orange',
  rouge: 'fill-niveau-rouge',
  inconnu: 'fill-niveau-gris',
}

/** Forme pleine d'un niveau, cernée de la couleur de la surface pour rester lisible sur les tuiles. */
export function svgForme(niveau: NiveauOuInconnu, classes = 'size-4') {
  return svg(FORMES[niveau] + (niveau === 'inconnu' ? INTERROGATION : ''), `${REMPLISSAGE[niveau]} stroke-card ${classes}`, 'stroke-width="2"')
}

/* --- Pictogrammes de catégorie (Lucide) ---------------------------- */

const GLYPHES: Record<Exclude<CleCouche, 'zones'>, string> = {
  // droplet
  points:
    '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  // radio
  capteurs:
    '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  // waves
  rivieres:
    '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  // house
  lieux:
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  // flag
  signalements:
    '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
  // life-buoy
  aide: '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/><circle cx="12" cy="12" r="4"/>',
}

const glyphe = (categorie: keyof typeof GLYPHES) =>
  svg(GLYPHES[categorie], 'size-4', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')

/* --- Tuiles ---------------------------------------------------------- */

/**
 * Habillage de la tuile :
 * - neutre : surface, bord d'encre ;
 * - attente : bord pointillé (signalement à valider) ;
 * - urgence : champ rouge plein (demande d'aide ouverte, une vie peut être en jeu) ;
 * - abri : bord et pictogramme bleu d'eau (lieu sûr, pas un niveau).
 */
export type HabillageTuile = 'neutre' | 'attente' | 'urgence' | 'abri'

const HABILLAGE: Record<HabillageTuile, string> = {
  neutre: 'border-foreground/70 bg-card text-foreground',
  attente: 'border-dashed border-foreground/70 bg-card text-foreground',
  urgence: 'border-card bg-niveau-rouge text-white',
  abri: 'border-primary bg-card text-primary',
}

export interface OptionsTuile {
  categorie: keyof typeof GLYPHES
  habillage?: HabillageTuile
  /** Pastille de niveau dans le coin (état du caniveau, niveau du capteur ou de la rivière). */
  niveau?: NiveauOuInconnu
}

/** HTML d'une tuile de catégorie (32 px, cible tactile honnête), réutilisé par la légende. */
export function htmlTuile({ categorie, habillage = 'neutre', niveau }: OptionsTuile) {
  const pastille = niveau ? `<span class="absolute -top-1.5 -right-1.5 block">${svgForme(niveau, 'size-4')}</span>` : ''
  return (
    `<span class="relative block size-8">` +
    `<span class="flex size-8 items-center justify-center rounded-md border-2 shadow-niveau-1 ${HABILLAGE[habillage]}">${glyphe(categorie)}</span>` +
    `${pastille}</span>`
  )
}

/** HTML du repère central d'une zone : la forme de son niveau, grande. */
export const htmlRepereZone = (niveau: NiveauOuInconnu) =>
  `<span class="flex size-8 items-center justify-center">${svgForme(niveau, 'size-6 drop-shadow-sm')}</span>`

/* --- DivIcon --------------------------------------------------------- */

const TAILLE = 32
/** Classe de l'élément que Leaflet rend focalisable (role="button", tabindex=0) : anneau de focus visible. */
const CLASSE_ICONE = 'rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring'

/**
 * Icône d'un objet. Le libellé, caché visuellement, donne son nom accessible au bouton que Leaflet crée
 * (role="button" n'a pas de nom sans contenu texte).
 */
export function iconeObjet(html: string, libelle: string) {
  return L.divIcon({
    html: `${html}<span class="sr-only">${echapperHtml(libelle)}</span>`,
    className: CLASSE_ICONE,
    iconSize: [TAILLE, TAILLE],
    iconAnchor: [TAILLE / 2, TAILLE / 2],
  })
}
