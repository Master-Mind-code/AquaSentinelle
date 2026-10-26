import type { FileVerification } from './api'
import { INSECABLE, formaterJourIso } from '@/lib/format'
import { CLASSES, estAlerteIA } from './libelles'

export type Onglet = 'observations' | 'signalements' | 'releves'
export const ONGLETS: readonly Onglet[] = ['observations', 'signalements', 'releves']

export const LIBELLE_ONGLET: Record<Onglet, string> = {
  observations: 'Photos de caniveaux',
  signalements: 'Signalements',
  releves: 'Relevés pluviomètre',
}

/** Ligne de la file de travail, commune aux trois types d'éléments. */
export interface LigneFile {
  id: number
  titre: string
  detail: string
  recu_le: string
  photo: string | null
  /** Relevé de pluviomètre : jamais de photo, repère « pluie » dans la file. */
  releve: boolean
  /** Une seule marque par ligne : ce qui justifie l'attention. */
  marque: { texte: string; ton: 'rouge' | 'neutre' } | null
}

export function lignes(f: FileVerification, onglet: Onglet): LigneFile[] {
  switch (onglet) {
    case 'observations':
      return f.observations.map((o) => ({
        id: o.id,
        titre: `Point ${o.point_id}`,
        detail: `${o.zone_id} · relais ${o.pseudo ?? 'anonyme'} · déclaré ${o.avis_relais ? CLASSES[o.avis_relais].toLowerCase() : 'sans classe'}`,
        recu_le: o.recu_le,
        photo: o.photo,
        releve: false,
        marque: estAlerteIA(o)
          ? { texte: o.ia.est_caniveau === false ? 'Hors sujet ?' : 'Désaccord IA', ton: 'rouge' }
          : !o.ia.classe && !o.ia.analyse_le && o.photo
            ? { texte: 'Avis IA en attente', ton: 'neutre' }
            : null,
      }))
    case 'signalements':
      return f.signalements.map((s) => ({
        id: s.id,
        titre: s.libelle,
        detail: `${s.zone ?? 'Zone inconnue'} · ${s.pseudo ?? 'anonyme'}`,
        recu_le: s.recu_le,
        photo: s.photo,
        releve: false,
        marque: s.photo ? null : { texte: 'Sans photo', ton: 'neutre' },
      }))
    case 'releves':
      return f.releves.map((v) => ({
        id: v.id,
        titre: `${v.zone} · ${Math.round(v.pluie_mm)}${INSECABLE}mm`,
        detail: `${formaterJourIso(v.jour)} · relais ${v.pseudo ?? 'anonyme'}`,
        recu_le: v.recu_le,
        photo: null,
        releve: true,
        marque: null,
      }))
  }
}

/** Position de l'élément sélectionné : par id, sinon même rang (l'élément traité a quitté la file → le suivant). */
export interface Selection {
  id: number | null
  index: number
}

export function resoudreSelection(liste: readonly { id: number }[], s: Selection): number {
  if (liste.length === 0) return -1
  if (s.id != null) {
    const i = liste.findIndex((e) => e.id === s.id)
    if (i >= 0) return i
  }
  return Math.min(Math.max(0, s.index), liste.length - 1)
}
