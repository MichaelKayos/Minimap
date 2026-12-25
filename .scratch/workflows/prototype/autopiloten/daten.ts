/** Erfundene Autopiloten und die drei Vorlagen (Plan, Entscheidungen 1–12). */
export type Status = 'waiting' | 'running' | 'needs-you' | 'halted' | 'off'

export interface Autopilot {
  id: string
  name: string
  event: string
  where: Record<string, string>
  workflow: string
  /** Woran der Lauf erkennt, dass er fertig ist. */
  finish: string[]
  rights: string[]
  parallel: number
  status: Status
  /** Der laufende oder letzte Lauf. */
  run?: string
  /** Name des Agenten, der ihn vorschlägt; einschalten tut ein Mensch. */
  proposedBy?: string
}

export const rightNames: Record<string, string> = {
  edit: 'Dateien im Worktree des Pull Requests ändern',
  shell: 'Befehle ausführen',
  push: 'Auf den Branch des Pull Requests pushen',
  pr: 'Labels, Beschreibung und Status des Pull Requests ändern',
  open: 'Einen neuen Pull Request als Entwurf öffnen',
  read: 'Dateien und Verlauf lesen'
}

const base = { parallel: 1, status: 'waiting' as const }

export const templates: Autopilot[] = [
  {
    ...base,
    id: 'umsetzen',
    name: 'Umsetzen',
    event: 'pull-requests.label-added',
    where: { label: 'ready-for-dev' },
    workflow: 'PR umsetzen',
    finish: ['CI grün', 'Kein Entwurf mehr'],
    rights: ['edit', 'shell', 'push', 'pr']
  },
  {
    ...base,
    id: 'review',
    name: 'Review',
    event: 'pull-requests.ready-for-review',
    where: {},
    workflow: 'PR prüfen',
    finish: ['Review abgegeben', 'Label „done“ gesetzt oder wieder Entwurf'],
    rights: ['read', 'shell', 'pr']
  },
  {
    ...base,
    id: 'retro',
    name: 'Retro',
    event: 'pull-requests.merged',
    where: {},
    workflow: 'Retro und Verbesserungen',
    finish: ['Neuer Pull Request als Entwurf'],
    rights: ['read', 'edit', 'shell', 'open']
  }
]

export const workflows = ['PR umsetzen', 'PR prüfen', 'Retro und Verbesserungen', 'PR-Lebenszyklus', 'Wertstrom: Lieferung']

export const running: Autopilot[] = [
  { ...templates[0]!, status: 'running', run: 'PR 341 · Suche nach Dateinamen · 24 Min.' },
  { ...templates[1]!, status: 'needs-you', run: 'PR 338 · Kosten je Ticket · Befund bestätigen' },
  { ...templates[2]!, run: 'PR 330 · vor 3 Std. fertig' }
]

export const proposal: Autopilot = {
  ...base,
  id: 'ci',
  name: 'CI reparieren',
  event: 'pull-requests.checks-finished',
  where: { result: 'failed' },
  workflow: 'PR umsetzen',
  finish: ['CI grün'],
  rights: ['edit', 'shell', 'push'],
  status: 'off',
  proposedBy: 'Claude Code'
}

/** Last: zwölf Autopiloten, einer mit langem Namen. */
export const many: Autopilot[] = Array.from({ length: 12 }, (_, at) => {
  const source = [...running, { ...proposal, proposedBy: undefined }][at % 4]!
  const { proposedBy: _none, ...rest } = source
  const name = at === 4 ? 'Umsetzen für alle Pull Requests im Bereich Barrierefreiheit und Tastatur' : `${rest.name} ${at + 1}`
  return { ...rest, id: `${rest.id}-${at}`, name }
})
