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
const relatif = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })
const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export const formaterHeure = (d: Date) => heure.format(d)
export const formaterDateLongue = (d: Date) => dateLongue.format(d)
export const formaterDateHeure = (d: Date | string) => dateHeure.format(typeof d === 'string' ? new Date(d) : d)
export const formaterNombre = (n: number) => nombre.format(n)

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
