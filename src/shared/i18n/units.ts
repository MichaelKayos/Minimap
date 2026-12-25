/**
 * Einheiten, die in beiden Sprachen gleich lauten (SI-Zeichen): Dauer als „2 h 5 min“, „40 s“, `< 1 s` (kosten/12).
 * Die Kataloge `de/costs.ts` und `en/costs.ts` übernehmen sie, statt sie zu wiederholen.
 */
export const durationUnits = {
  hours: (hours: number, minutes: number) => (minutes ? `${hours} h ${minutes} min` : `${hours} h`),
  minutes: (minutes: number) => `${minutes} min`,
  seconds: (seconds: number) => `${seconds} s`,
  belowSecond: '< 1 s'
}
