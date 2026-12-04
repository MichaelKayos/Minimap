/** Formate in der Sprache der App. Je Sprache einmal angelegt. */
import { currentLocale } from './i18n'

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
