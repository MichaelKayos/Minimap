/**
 * Die Felder des Clickdummys mit erfundenen Zahlen, nach dem Bild der zwei Sessions aus der Anfrage.
 * Was Minimap heute schon weiß (Status, Model, Worktree, Subagents, Ticket) und was es noch nicht liest
 * (Kontext, Tokens, Kosten: kosten/02, 03; Limits: keine Quelle ohne Hooks) steht getrennt.
 */
import type { SessionStatus } from '@src/shared/session'

export interface PlanLimit {
  percent: number
  /** Nur beim Session-Limit: wie lange es beim jetzigen Verbrauch noch reicht. */
  runsOut?: string
  resets?: string
}

/** Die gespiegelten Zahlen; fehlen sie, zeigt die Fußzeile nur, was Minimap weiß. */
export interface Usage {
  contextPercent: number
  contextTokens: number
  costUsd: number
  sessionLimit?: PlanLimit
  weeklyLimit?: PlanLimit
}

export interface PaneData {
  title: string
  status: SessionStatus
  model?: string | undefined
  effort?: string | undefined
  worktree?: { name: string; branch: string; changes: number; ahead: number } | undefined
  subagents: number
  ticket?: { id: string; feature: string } | undefined
  toReview?: number | undefined
  usage?: Usage | undefined
  /** Was das Terminal zeigt, Zeile für Zeile. */
  terminal: string[]
}

const limits = {
  sessionLimit: { percent: 50, runsOut: '2:25 h' },
  weeklyLimit: { percent: 3, resets: 'Fr 18:00' }
}

const chatLeft = [
  'Dazu kommen aus 32 fünf Fragen, meine Empfehlungen jeweils dabei:',
  '1. Werkzeugsatz der Sessions: Den Werkzeugsatz „extensions“ beim',
  '   Start einer Session liefert eine eigene Kern-Fähigkeit',
  '   extension-tools. Eine gemeinsame session-tools mit 30 gibt es nicht.',
  '2. Befehl „Neue Erweiterung…“: Er wird ein Eintrag in uiCommands.',
  '',
  '✻ Waiting for 1 background agent to finish',
  '',
  '● Agent "Plan ticket 30" finished · 17m 21s',
  '',
  '● Der Plan für 30 ist fertig und committet (4b9c93e05). Jetzt läuft der',
  '  Plan für 31, den letzten. Danach stelle ich dir alle offenen Fragen',
  '  der Pläne gesammelt.'
]

const chatRight = [
  "● Answered Claude's questions:",
  '  ⎿ · Clickdummy für den Import-Dialog (Ticket 61) ist fertig.',
  '',
  '● Bash(cd .scratch/workflow-board/issues && cat >> 61-clickdummy…)',
  '  ⎿ 6e6bc8c25 workflow-board/59, 61: Stand nach Welle 1',
  '  ⎿ Updated .scratch\\workflow-board\\issues\\61-clickdummy-import-dialog.md',
  '',
  '● Der Clickdummy ist abgenommen und im Ticket vermerkt. Jetzt wird',
  '  Ticket 60 gebaut: Lesen der Quelle, Port, Routen, Schreiben, Epics',
  '  und Doku. Danach folgen 62 (Dialog) und 63 (Verweise).',
  '',
  '✻ Waiting for 1 background agent to finish'
]

export const leftPane: PaneData = {
  title: 'Erweiterungs-Architektur nachschärfen: Tickets',
  status: 'running',
  model: 'Opus 5.5',
  effort: 'medium',
  worktree: { name: 'erweiterungs-architektur', branch: 'worktree-erweiterungs-architektur', changes: 0, ahead: 14 },
  subagents: 18,
  ticket: { id: 'erweiterungen/32', feature: 'Erweiterungen' },
  toReview: 579,
  usage: { contextPercent: 46, contextTokens: 184_000, costUsd: 119.95, ...limits },
  terminal: chatLeft
}

export const rightPane: PaneData = {
  title: 'Minimap Backlog-Import für Requirements-Typen',
  status: 'running',
  model: 'Opus 5.5',
  effort: 'medium',
  worktree: { name: 'requirements-import', branch: 'worktree-requirements-import', changes: 7, ahead: 9 },
  subagents: 6,
  ticket: { id: 'workflow-board/60', feature: 'Workflow-Board' },
  toReview: 579,
  usage: { contextPercent: 48, contextTokens: 192_000, costUsd: 30.85, ...limits },
  terminal: chatRight
}

export const needsYouPane: PaneData = {
  ...rightPane,
  title: 'Statuszeile der Felder',
  status: 'needs-you',
  worktree: undefined,
  subagents: 0,
  ticket: undefined,
  usage: { contextPercent: 12, contextTokens: 24_000, costUsd: 2.4, ...limits },
  terminal: ['● Darf ich `npm run check:fast` ausführen?', '', '  ❯ 1. Ja', '    2. Ja, nicht mehr fragen', '    3. Nein']
}

export const startingPane: PaneData = {
  title: 'Neue Session',
  status: 'running',
  subagents: 0,
  terminal: []
}

export const endedPane: PaneData = {
  ...leftPane,
  title: 'Explorer-Vorschau für PDFs',
  status: 'ended',
  subagents: 0,
  usage: { contextPercent: 71, contextTokens: 284_000, costUsd: 64.1 },
  terminal: ['● Alles committet und gepusht. Der PR #112 ist als Entwurf offen.', '', '> /exit']
}

/** Randfall: Session-Limit fast erschöpft. */
export const nearLimit: PlanLimit = { percent: 92, runsOut: '0:18 h' }

/** Randfall: lange Namen. */
export const longNames: Partial<PaneData> = {
  title: 'Erweiterungs-Architektur nachschärfen: Tickets für Zonen, Fähigkeiten und den Werkzeugsatz der Sessions',
  worktree: {
    name: 'erweiterungs-architektur-zonen-und-faehigkeiten',
    branch: 'worktree-erweiterungs-architektur-zonen-und-faehigkeiten',
    changes: 23,
    ahead: 141
  }
}
