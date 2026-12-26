/**
 * Wie die Aufträge der Geräte ausgingen (remote-control/54). Reißt die Verbindung ab oder dauert es länger, fragt das
 * Handy mit der Kennung des Auftrags nach, statt ihn samt Bildern noch einmal zu schicken; kommt er doch ein zweites Mal
 * an, gilt der erste.
 */

/** So lange nach seinem Ende lässt sich ein Auftrag noch nachfragen. */
const KEPT_MS = 10 * 60_000

export interface Outcome {
  status: number
  /** Als JSON. */
  data?: string
}

export function outcomes(now: () => number = Date.now) {
  const works = new Map<string, { work: Promise<Outcome>; until: number }>()
  /** Je Gerät: Ein anderes erfährt nichts davon, auch wenn es die Kennung kennt. */
  const keyOf = (token: string, request: string): string => `${token} ${request}`
  function find(token: string, request: string): Promise<Outcome> | undefined {
    for (const [key, { until }] of works) if (now() >= until) works.delete(key)
    return works.get(keyOf(token, request))?.work
  }
  /** Wirft die Arbeit, ist offen, was davon geschah: 500. */
  function keep(token: string, request: string, work: Promise<Outcome>): Promise<Outcome> {
    const entry = { work: work.catch((): Outcome => ({ status: 500 })), until: Infinity }
    works.set(keyOf(token, request), entry)
    void entry.work.then(() => (entry.until = now() + KEPT_MS))
    return entry.work
  }
  return { find, keep }
}
export type Outcomes = ReturnType<typeof outcomes>
