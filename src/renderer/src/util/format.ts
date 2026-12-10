/** Formate in der Sprache der App. Je Sprache einmal angelegt. */
import { currentLocale } from '../composables/use-i18n'

const timeFormats = new Map<string, Intl.DateTimeFormat>()

/** Datum und Uhrzeit, etwa „4. Dez. 2026, 14:05“ / „Dec 4, 2026, 2:05 PM“. */
export function formatTime(value: number | Date): string {
  const locale = currentLocale()
  let format = timeFormats.get(locale)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
    timeFormats.set(locale, format)
  }
  return format.format(value)
}

const relativeFormats = new Map<string, Intl.RelativeTimeFormat>()
const dayFormats = new Map<string, { thisYear: Intl.DateTimeFormat; older: Intl.DateTimeFormat }>()

/**
 * Wann zuletzt etwas geschah, kurz (U24): in den letzten 24 Stunden relativ
 * („vor 3 Min.“), am Vortag „gestern“, sonst das Datum, im laufenden Jahr ohne
 * Jahr. Die genaue Zeit gehört in den Tooltip (`formatTime`).
 */
export function formatWhen(value: number, now = Date.now()): string {
  const locale = currentLocale()
  let relative = relativeFormats.get(locale)
  if (!relative) {
    relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
    relativeFormats.set(locale, relative)
  }
  const seconds = Math.max(0, Math.round((now - value) / 1000))
  if (seconds < 60) return relative.format(0, 'second')
  if (seconds < 3600) return relative.format(-Math.floor(seconds / 60), 'minute')
  const then = new Date(value)
  const today = new Date(now)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const sameDay = (a: Date, b: Date): boolean =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (seconds < 86_400 && !sameDay(then, yesterday)) return relative.format(-Math.floor(seconds / 3600), 'hour')
  if (sameDay(then, yesterday)) return relative.format(-1, 'day')
  let days = dayFormats.get(locale)
  if (!days) {
    days = {
      thisYear: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }),
      older: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })
    }
    dayFormats.set(locale, days)
  }
  return (then.getFullYear() === today.getFullYear() ? days.thisYear : days.older).format(then)
}
