/** Formate in der Sprache der App. Je Sprache einmal angelegt. */
import { currentLocale } from '../composables/use-start-i18n'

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

function relativeFormat(locale: string): Intl.RelativeTimeFormat {
  let relative = relativeFormats.get(locale)
  if (!relative) {
    relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
    relativeFormats.set(locale, relative)
  }
  return relative
}

/**
 * Wann zuletzt etwas geschah, kurz (U24): in den letzten 24 Stunden relativ
 * („vor 3 Min.“), am Vortag „gestern“, sonst das Datum, im laufenden Jahr ohne
 * Jahr. Die genaue Zeit gehört in den Tooltip (`formatTime`).
 */
export function formatWhen(value: number, now = Date.now()): string {
  const locale = currentLocale()
  const relative = relativeFormat(locale)
  const seconds = Math.max(0, Math.round((now - value) / 1000))
  if (seconds < 60) return relative.format(0, 'second')
  if (seconds < 3600) return relative.format(-Math.floor(seconds / 60), 'minute')
  const then = new Date(value)
  const today = new Date(now)
  const yesterday = isYesterday(then, today)
  if (seconds < 86_400 && !yesterday) return relative.format(-Math.floor(seconds / 3600), 'hour')
  return dayWord(then, today, locale, relative)
}

/** Auch längere Wartezeiten in der Prüfliste bleiben relativ. */
export function formatWait(value: number, now: number) {
  const days = Math.floor((now - value) / 86400000)
  return days > 0 ? relativeFormat(currentLocale()).format(-days, 'day') : formatWhen(value, now)
}

const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

const isYesterday = (then: Date, today: Date): boolean =>
  sameDay(then, new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))

/** Ein Tag vor heute: „gestern“, sonst das Datum, im laufenden Jahr ohne Jahr. */
function dayWord(then: Date, today: Date, locale: string, relative: Intl.RelativeTimeFormat): string {
  if (isYesterday(then, today)) return relative.format(-1, 'day')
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

const clockFormats = new Map<string, Intl.DateTimeFormat>()

/**
 * Beginn und Ende eines Zeitraums, kurz (Q80): die Uhrzeit, davor der Tag
 * (`formatWhen`), wenn es nicht heute war; das Ende mit Tag nur, wenn es an
 * einem anderen Tag als der Beginn liegt. „gestern 17:40“ und „18:55“.
 */
export function formatSpan(start: number, end: number, now = Date.now()): { start: string; end: string } {
  const locale = currentLocale()
  let clock = clockFormats.get(locale)
  if (!clock) {
    clock = new Intl.DateTimeFormat(locale, { timeStyle: 'short' })
    clockFormats.set(locale, clock)
  }
  const relative = relativeFormat(locale)
  const today = new Date(now)
  const at = (value: Date): string => {
    const time = clock.format(value)
    return sameDay(value, today) ? time : `${dayWord(value, today, locale, relative)} ${time}`
  }
  const from = new Date(start)
  const to = new Date(end)
  return { start: at(from), end: sameDay(from, to) ? clock.format(to) : at(to) }
}

/**
 * Wie voll der Kontext einer nativen Session ist (Anteil 0 bis 1, nach der Bindung ans Modell, M15 D41),
 * als Prozent in der Sprache der App; unter einem Prozent `<1%` statt „0 %“. Ohne Messung `undefined`.
 */
export function fractionPercent(fraction: number | undefined): string | undefined {
  if (fraction === undefined) return undefined
  if (fraction > 0 && fraction < 0.01) return '<1%'
  return new Intl.NumberFormat(currentLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(fraction)
}
