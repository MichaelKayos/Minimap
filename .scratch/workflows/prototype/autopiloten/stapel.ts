/** Erfundener Stapel eines Rechners und Ansprüche anderer (Plan, Entscheidungen 16–24; Ticket 90). */
export type Stand = 'running' | 'needs-you' | 'halted' | 'waiting'

export interface Eintrag {
  number: number
  title: string
  stand: Stand
  /** Autopilot, der daran arbeitet oder zuletzt daran arbeitete. */
  autopilot?: string
  /** Was hinter dem Zustand steht, etwa die Dauer oder der Grund. */
  detail?: string
  fastlane?: boolean
}

export interface Fremd {
  number: number
  title: string
  machine: string
  since: string
}

const fast: Eintrag = { number: 352, title: 'Absturz beim Öffnen großer Dateien', stand: 'waiting' }
const rest: Eintrag[] = [
  { number: 341, title: 'Suche nach Dateinamen', stand: 'running', autopilot: 'Umsetzen', detail: '24 Min.' },
  { number: 338, title: 'Kosten je Ticket', stand: 'needs-you', autopilot: 'Review', detail: 'Befund bestätigen' },
  { number: 347, title: 'Tastaturkürzel im Dateibaum', stand: 'waiting' }
]

export const stapel: Eintrag[] = [...rest, fast]
const halted = rest.map((item): Eintrag =>
  item.stand === 'running' ? { ...item, stand: 'halted', detail: 'bis PR 352 fertig ist' } : item
)
export const mitFastlane: Eintrag[] = [
  { ...fast, fastlane: true, stand: 'running', autopilot: 'Umsetzen', detail: '3 Min.' },
  ...halted
]
const viele: Eintrag[] = [
  ...mitFastlane,
  { number: 355, title: 'Zweite Eilige: Anmeldung läuft nach dem Update ab', stand: 'waiting', fastlane: true },
  ...Array.from({ length: 7 }, (_, at): Eintrag => ({
    number: 360 + at,
    title: at === 2 ? 'Barrierefreiheit: Reihenfolge der Tastatur in allen Dialogen, Listen und im Dateibaum vereinheitlichen' : `Verbesserung ${at + 1}`,
    stand: 'waiting'
  }))
]
/** Zwölf Einträge, einer mit langem Titel. */
export const vieleEintraege = viele.sort((a, b) => Number(b.fastlane ?? false) - Number(a.fastlane ?? false))

export const fremde: Fremd[] = [
  { number: 344, title: 'Export als CSV', machine: 'Buildserver Keller', since: 'seit 40 Min.' },
  { number: 329, title: 'Neue Startseite', machine: 'DESKTOP-7F3K', since: 'seit 6 Tagen' }
]
