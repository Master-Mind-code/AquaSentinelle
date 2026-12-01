/** Formats d'affichage. Abidjan est en UTC+0 toute l'année (Africa/Abidjan). */
export const FUSEAU_ABIDJAN = 'Africa/Abidjan'

const heure = new Intl.DateTimeFormat('fr-FR', {
  timeZone: FUSEAU_ABIDJAN,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
const dateLongue = new Intl.DateTimeFormat('fr-FR', {
  timeZone: FUSEAU_ABIDJAN,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const dateHeure = new Intl.DateTimeFormat('fr-FR', {
  timeZone: FUSEAU_ABIDJAN,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})
const jourCourt = new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU_ABIDJAN, day: '2-digit', month: '2-digit' })
const relatif = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export const formaterHeure = (d: Date) => heure.format(d)
export const formaterDateLongue = (d: Date) => dateLongue.format(d)
/** « 25/10 14:39 » (date ISO, objet Date ou horodatage en ms). */
export const formaterDateHeure = (d: Date | string | number) => dateHeure.format(typeof d === 'string' ? new Date(d) : d)
/** « 25/10 » (axes et tableaux des séries journalières ; horodatage en ms). */
export const formaterJourCourt = (ms: number) => jourCourt.format(ms)
export const formaterNombre = (n: number) => nombre.format(n)

/** Accord en nombre, règle française : 0 et 1 au singulier, à partir de 2 au pluriel. */
export const accorder = (n: number, un: string, plusieurs: string) => (Math.abs(n) >= 2 ? plusieurs : un)

/** « il y a 8 minutes », « dans 2 heures ». */
export function formaterDepuis(d: Date | string, maintenant = new Date()): string {
  const date = typeof d === 'string' ? new Date(d) : d
  const secondes = Math.round((date.getTime() - maintenant.getTime()) / 1000)
  const abs = Math.abs(secondes)
  if (abs < 60) return relatif.format(secondes, 'second')
  if (abs < 3600) return relatif.format(Math.round(secondes / 60), 'minute')
  if (abs < 86400) return relatif.format(Math.round(secondes / 3600), 'hour')
  return relatif.format(Math.round(secondes / 86400), 'day')
}

/** Espace insécable entre un nombre et son unité (jamais coupés en fin de ligne). */
export const INSECABLE = ' '

/** Mesure avec son unité : 12,5 → « 12,5 mm » ; null/undefined → « — ». */
export function formaterMesure(valeur: number | null | undefined, unite: string): string {
  if (valeur === null || valeur === undefined) return '—'
  return `${formaterNombre(valeur)}${INSECABLE}${unite}`
}

/** Jour AAAA-MM-JJ → « 25/10/2026 », sans passer par Date (aucun décalage de fuseau). */
export function formaterJourIso(jour: string): string {
  const [a, m, j] = jour.split('-')
  return a && m && j ? `${j}/${m}/${a}` : jour
}

/** 492 000 → « 8 min 12 s » ; 3 900 000 → « 1 h 05 min ». */
export function formaterDuree(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}${INSECABLE}h ${String(m).padStart(2, '0')}${INSECABLE}min`
  if (m > 0) return `${m}${INSECABLE}min ${String(sec).padStart(2, '0')}${INSECABLE}s`
  return `${sec}${INSECABLE}s`
}

/** Durée technique (latence, délai d'envoi) : 98 → « 98 ms », 3108 → « 3,1 s ». Comme duree() de app/web.py. */
export function formaterLatence(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${Math.round(ms)}${INSECABLE}ms`
  const s = ms / 1000
  if (s < 60) return `${formaterNombre(s)}${INSECABLE}s`
  if (s < 3600) return `${Math.round(s / 60)}${INSECABLE}min`
  return `${formaterNombre(s / 3600)}${INSECABLE}h`
}
