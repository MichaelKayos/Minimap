// Tage und Kalenderwochen nach ISO 8601, als Text und in UTC: Die Uhr und die Zeitzone des Rechners zählen nicht.
const TAG = 86_400_000

export const plusTage = (tag: string, tage: number): string =>
  new Date(Date.parse(tag) + tage * TAG).toISOString().slice(0, 10)

/** Die Woche eines Tages, etwa `2026-W52`. Sie gehört zum Jahr ihres Donnerstags. */
export function wocheVon(tag: string): string {
  const wochentag = (new Date(tag).getUTCDay() + 6) % 7
  const donnerstag = plusTage(tag, 3 - wochentag)
  const jahr = donnerstag.slice(0, 4)
  const nummer = Math.floor((Date.parse(donnerstag) - Date.parse(`${jahr}-01-01`)) / (7 * TAG)) + 1
  return `${jahr}-W${String(nummer).padStart(2, '0')}`
}

/** Montag und Sonntag einer Woche, `undefined` für eine Woche, die es nicht gibt. */
export function tageDer(woche: string): { von: string; bis: string } | undefined {
  const [, jahr, nummer] = /^(\d{4})-W(\d{2})$/.exec(woche) ?? []
  if (!jahr || !nummer) return undefined
  const vierter = `${jahr}-01-04`
  const montag = plusTage(vierter, -((new Date(vierter).getUTCDay() + 6) % 7) + (Number(nummer) - 1) * 7)
  return wocheVon(montag) === woche ? { von: montag, bis: plusTage(montag, 6) } : undefined
}
