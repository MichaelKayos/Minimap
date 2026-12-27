import { currentLocale, startText } from '../composables/use-start-i18n'

/** Uhrzeit, an einem anderen Tag mit Datum: Ein Wochenlimit endet selten heute. */
function timeWord(at: number, now: number, locale: string): string {
  const today = new Date(at).toDateString() === new Date(now).toDateString()
  return new Intl.DateTimeFormat(locale, {
    ...(!today && { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit'
  }).format(at)
}

/** Das Limit eines Kontos in Kontenliste, Startdialog, Session und Autopilot: „Limit bis 14:00“, ohne Zeitpunkt „Limit erreicht“. */
export function limitWord({ until }: { until?: number | undefined }, now = Date.now()): string {
  const words = startText().status.limit
  return until === undefined ? words.open : words.until(timeWord(until, now, currentLocale()))
}
