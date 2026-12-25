import type { WorkflowRight } from '../../workflows/effects'
import type { PAUSE_REASONS } from '../../contract/workflow-runs'
import type { PrWatchReason } from '../../pull-request-watch'
import { pullRequestClaims } from './pull-request-claims'

/** Was ein Lauf ohne Rückfrage darf, mit dem Ziel, wo es zählt. */
type RightText = (target: string) => string

/** Die Texte der Ansicht „Autopiloten“ (workflows/76). */
export interface AutopilotTexts {
  readonly title: string
  readonly own: string
  readonly setUp: string
  readonly setUpNamed: (name: string) => string
  readonly setUpTitle: string
  readonly templates: string
  readonly name: string
  readonly startsWith: string
  readonly inputs: string
  readonly workflow: string
  readonly choose: string
  /** Warum der Knopf noch gesperrt ist. */
  readonly open: Readonly<Record<'name' | 'workflow' | 'none', string>>
  readonly openRun: string
  readonly openRunNamed: (name: string) => string
  readonly queued: (count: number) => string
  readonly rights: string
  readonly doneWhen: string
  readonly proposedBy: (agent: string) => string
  readonly review: string
  readonly reviewNamed: (name: string) => string
  readonly discard: string
  /** Warum der offene Dialog einen Vorschlag nicht mehr einschaltet. */
  readonly proposal: Readonly<Record<'changed' | 'gone', string>>
  readonly on: string
  readonly off: string
  readonly enable: string
  readonly save: string
  readonly remove: string
  readonly parallel: string
  readonly takeExisting: string
  readonly startsPerDay: string
  readonly cancel: string
  readonly tickets: string
  readonly states: Readonly<Record<'waiting' | 'running' | 'needs-you' | 'halted' | 'paused' | 'off', string>>
  readonly paused: Readonly<Record<(typeof PAUSE_REASONS)[number] | 'check', string>>
  /** Worauf Angehaltenes wartet: „PR 352“ oder der Name eines Features. */
  readonly until: (what: string) => string
  readonly started: (when: string) => string
  readonly finished: (when: string) => string
  readonly stopped: (when: string) => string
  readonly missing: (fields: string) => string
  readonly unpublished: string
  readonly nameTaken: string
  readonly nameInvalid: string
  readonly draftChanged: string
  readonly rightsChanged: string
  readonly loop: string
  readonly failed: string
  readonly session: Readonly<Record<'new' | 'existing', string>>
  /**
   * Was ein Agent ohne Rückfrage tut, eine Zeile je Fähigkeit. Der Merge steht nicht als ausgeschlossen da: Minimap
   * sperrt nur `gh pr merge` und das MCP-Werkzeug, nicht jeden Weg dorthin.
   */
  readonly prompt: Readonly<Record<'read-only' | 'workspace' | 'full', readonly string[]>>
  readonly you: string
  readonly does: Readonly<Record<Exclude<WorkflowRight, 'agent' | 'prompt'> | 'secret' | 'connection', RightText>>
  readonly github: {
    readonly refresh: string
    readonly now: string
    readonly at: (when: string) => string
    readonly reasons: Readonly<Record<PrWatchReason, string>>
  }
}

export const autopilots: AutopilotTexts = {
  title: 'Autopiloten',
  own: 'Eigener Workflow',
  setUp: 'Einrichten',
  setUpNamed: (name) => `${name} einrichten`,
  setUpTitle: 'Autopilot einrichten',
  templates: 'Vorlagen',
  name: 'Name',
  startsWith: 'Startet bei',
  inputs: 'Eingaben',
  workflow: 'Workflow',
  choose: 'Wählen',
  open: { name: 'Name fehlt', workflow: 'Workflow fehlt', none: 'Kein veröffentlichter Workflow' },
  openRun: 'Lauf öffnen',
  openRunNamed: (name) => `Lauf von ${name} öffnen`,
  queued: (count) => `${count} im Stapel`,
  rights: 'Darf ohne Rückfrage',
  doneWhen: 'Fertig, wenn',
  proposedBy: (agent) => `Vorschlag von ${agent}`,
  review: 'Prüfen',
  reviewNamed: (name) => `${name} prüfen`,
  discard: 'Verwerfen',
  proposal: { changed: 'Der Vorschlag wurde geändert', gone: 'Der Vorschlag wurde zurückgezogen' },
  on: 'An',
  off: 'Aus',
  enable: 'Einschalten',
  save: 'Speichern',
  remove: 'Entfernen',
  parallel: 'Gleichzeitig',
  takeExisting: 'Vorhandene aufnehmen',
  startsPerDay: 'Starts am Tag',
  cancel: 'Abbrechen',
  tickets: 'Ticket-Autopilot',
  states: {
    waiting: 'wartet',
    running: 'läuft',
    'needs-you': 'braucht dich',
    halted: 'angehalten',
    paused: 'ausgesetzt',
    off: 'aus'
  },
  paused: {
    version: 'neue Fassung',
    rights: 'andere Rechte',
    'event-inputs': 'Eingabe fehlt',
    'unwatched-path': 'Pfad nicht beobachtet',
    sensitive: 'vertraulicher Wert im Ereignis',
    loop: 'zu oft gestartet',
    cycle: 'löst sich selbst aus',
    backlog: 'zu viele Ereignisse',
    unattended: 'Agent startet nicht unbeaufsichtigt',
    unassigned: 'nicht mehr dir zugewiesen',
    missing: 'Fassung fehlt',
    provider: 'Anbieter nicht bereit',
    check: 'nicht startbar'
  },
  until: (what) => `bis ${what} fertig ist`,
  started: (when) => `gestartet ${when}`,
  finished: (when) => `${when} fertig`,
  stopped: (when) => `${when} beendet`,
  missing: (fields) => `Ohne Wert aus dem Ereignis: ${fields}`,
  unpublished: 'Keine veröffentlichte Fassung',
  nameTaken: 'Name schon vergeben',
  nameInvalid: 'Name nicht möglich',
  draftChanged: 'Der Entwurf enthält unveröffentlichte Änderungen',
  rightsChanged: 'Die Rechte haben sich geändert',
  loop: 'Der Workflow könnte sich selbst auslösen',
  failed: 'Nicht gespeichert',
  session: { new: 'Session starten', existing: 'Vorhandene Session fortsetzen' },
  prompt: {
    'read-only': ['Dateien und Verlauf lesen'],
    workspace: ['Dateien ändern', 'Befehle ausführen', 'Commits pushen', 'Auf GitHub mit deinem Login schreiben'],
    full: [
      'Dateien ändern, ohne Grenze',
      'Befehle ausführen, ohne Grenze',
      'Commits pushen',
      'Auf GitHub mit deinem Login schreiben'
    ]
  },
  you: 'dich',
  does: {
    command: (target) => `Befehl ausführen: ${target}`,
    script: (target) => `Skript ausführen: ${target}`,
    file: (target) => `Datei bearbeiten: ${target}`,
    ticket: (target) => `Ticket ändern: ${target}`,
    message: (target) => `Nachricht an ${target}`,
    workflow: (target) => `Workflow starten: ${target}`,
    http: (target) => `Daten senden: ${target}`,
    git: (target) => `Git: ${target}`,
    human: () => 'Dich um eine Entscheidung bitten',
    wait: (target) => `Warten: ${target}`,
    secret: (target) => `Geheimnis verwenden: ${target}`,
    connection: (target) => `Verbinden mit ${target}`
  },
  github: {
    refresh: 'GitHub abgleichen',
    now: 'eben gelesen',
    at: (when) => `gelesen ${when}`,
    reasons: pullRequestClaims.reasons
  }
}
