/** Was das Handy von Sessions und Pull Requests kennt. Entwurf des Vertrags, noch nicht `src/shared/remote.ts`. */
import type { HistoryEntry, SessionStatus } from '@src/shared/session'
import type { prStages } from '@src/shared/pull-requests'

export type Provider = 'claude' | 'codex' | 'ollama'
/** `chat`: native Session. `terminal`: läuft in einem Terminal von Minimap. Alles andere läuft außerhalb. */
export type Place = 'chat' | 'terminal' | 'external' | 'vscode' | 'desktop'
export type Access = 'read-only' | 'approval'

export interface Request {
  kind: 'command' | 'file' | 'question'
  subject: string
  patch?: string
  choices?: string[]
}

export interface RemoteSession {
  id: string
  title: string
  project: string
  /** Das Projekt ist gerade in keinem Fenster von Minimap offen. */
  closedProject?: true
  provider: Provider
  place: Place
  status: Exclude<SessionStatus, 'ended'>
  waitingFor?: 'permission prompt' | 'input needed'
  /** Minuten seit der letzten Aktivität. */
  ago: number
  model: string
  access: string
  branch: string
  folder: string
  pr?: number
  history: HistoryEntry[]
  request?: Request
  screen?: string[]
  /** Zählt mit jeder Änderung am Verlauf; daran erkennt die Ansicht, dass sie neu lesen muss. */
  version: number
}

export interface ChangedFile {
  path: string
  added: number
  removed: number
  patch: string
}
export type CheckState = 'passed' | 'failed' | 'running'

export interface RemotePr {
  number: number
  title: string
  project: string
  stage: (typeof prStages)[number]
  draft: boolean
  mine: boolean
  assignee: string
  branch: string
  base: string
  blocked?: string
  ago: number
  commits: number
  description: string
  tickets: { name: string; state: string }[]
  /** Dem Autopiloten übergeben (Label auf GitHub); welcher Rechner baut, ist gleich. */
  autopilot?: 'queued' | 'running' | 'question'
  /** Woran der Autopilot nicht weiterkommt. */
  question?: { subject: string; choices: string[] }
  /** Was zuletzt nicht geklappt hat. */
  failed?: 'handOver'
  checks: { name: string; state: CheckState; duration: string }[]
  files: ChangedFile[]
  comments: { author: string; ago: number; place?: string; text: string; resolved: boolean }[]
}

export const ciOf = (pr: RemotePr): CheckState =>
  pr.checks.some((check) => check.state === 'failed')
    ? 'failed'
    : pr.checks.some((check) => check.state === 'running')
      ? 'running'
      : 'passed'

export const lanes = ['question', 'running', 'queued', 'review', 'open'] as const
export type Lane = (typeof lanes)[number]
export const laneOf = (pr: RemotePr): Lane => pr.autopilot ?? (pr.stage === 'in-review' ? 'review' : 'open')

export interface Progress {
  done: number
  total: number
}
export const progressOf = (pr: RemotePr): Progress => ({
  done: pr.tickets.filter((ticket) => ticket.state === 'In Prüfung' || ticket.state === 'Fertig').length,
  total: pr.tickets.length
})
