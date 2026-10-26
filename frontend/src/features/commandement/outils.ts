import { GRAVITE_NIVEAU, type Niveau, type NiveauOuInconnu } from '@/lib/niveaux'
import type { Riviere, TableauDeBord, Zone } from './api'

/** Calculs purs du Centre de commandement (aucune donnée inventée : tout dérive de l'API). */

export const niveauOuInconnu = (n: Niveau | null | undefined): NiveauOuInconnu => n ?? 'inconnu'

/** Libellé lisible de la source d'un score. */
export function libelleSource(source: string | null | undefined): string {
  if (!source) return 'Aucune source'
  if (source === 'glofas') return 'Débit GloFAS'
  if (source.startsWith('CAP-')) return `Capteur ${source}`
  if (source === 'simulation') return 'Simulation'
  return source
}

/* ---------------------------------------------------------------- */
/* Tri des zones                                                     */
/* ---------------------------------------------------------------- */

export type CleTri = 'niveau' | 'nom' | 'valeur' | 'calcule_le'
export interface Tri {
  cle: CleTri
  sens: 'asc' | 'desc'
}

/** Tri par défaut : les plus graves d'abord. */
export const TRI_DEFAUT: Tri = { cle: 'niveau', sens: 'desc' }

const comparateurNom = new Intl.Collator('fr', { sensitivity: 'base' })

export function trierZones(zones: Zone[], tri: Tri): Zone[] {
  const facteur = tri.sens === 'asc' ? 1 : -1
  return zones.toSorted((a, b) => {
    let ecart = 0
    switch (tri.cle) {
      case 'niveau':
        ecart = GRAVITE_NIVEAU[niveauOuInconnu(a.niveau)] - GRAVITE_NIVEAU[niveauOuInconnu(b.niveau)]
        break
      case 'nom':
        ecart = comparateurNom.compare(a.nom, b.nom)
        break
      case 'valeur':
        // Valeurs d'unités différentes : on trie d'abord par unité pour ne pas mélanger mm et m³/s.
        ecart = comparateurNom.compare(a.unite, b.unite) || (a.pluie_24h_mm ?? -Infinity) - (b.pluie_24h_mm ?? -Infinity)
        break
      case 'calcule_le':
        ecart = (a.calcule_le ? Date.parse(a.calcule_le) : 0) - (b.calcule_le ? Date.parse(b.calcule_le) : 0)
        break
    }
    // Départage stable et lisible : par nom croissant.
    return ecart * facteur || comparateurNom.compare(a.nom, b.nom)
  })
}

/* ---------------------------------------------------------------- */
/* Rivières                                                          */
/* ---------------------------------------------------------------- */

/** Niveau du pic de débit prévu (7 j) par rapport aux seuils de la rivière ; « inconnu » si seuils ou prévision absents. */
export function niveauRiviere(r: Pick<Riviere, 'pic_prevu' | 'seuil_orange' | 'seuil_rouge'>): NiveauOuInconnu {
  if (r.pic_prevu === null || r.seuil_orange === null) return 'inconnu'
  if (r.seuil_rouge !== null && r.pic_prevu >= r.seuil_rouge) return 'rouge'
  if (r.pic_prevu >= r.seuil_orange) return 'orange'
  return 'vert'
}

/* ---------------------------------------------------------------- */
/* Synthèse                                                          */
/* ---------------------------------------------------------------- */

export function niveauGlobal(t: Pick<TableauDeBord, 'repartition'>): NiveauOuInconnu {
  const { rouge, orange, vert } = t.repartition
  return rouge > 0 ? 'rouge' : orange > 0 ? 'orange' : vert > 0 ? 'vert' : 'inconnu'
}

/** Facteurs explicatifs d'un score (`entrees.facteurs`), s'ils sont présents et bien formés. */
export function facteursScore(entrees: Record<string, unknown> | null | undefined): string[] {
  const f = entrees?.facteurs
  return Array.isArray(f) ? f.filter((x): x is string => typeof x === 'string') : []
}
