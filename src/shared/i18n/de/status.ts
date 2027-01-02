import type { RunLimit } from '../../autopilot/run-limit'
import type { RunOutcome } from '../../autopilot/runs'

/** Die Wörter für Status, Subagent-Status und Herkunft wie im Glossar. */
export const status = {
  autopilotCli: {
    on: 'Autopilot an',
    off: 'Autopilot aus',
    free: 'Ordner frei',
    git: 'Git fehlt oder ist zu alt',
    claude: 'Claude fehlt',
    auth: 'nicht angemeldet',
    trust: 'Ordner nicht vertraut',
    ready: 'bereit',
    picked: 'abgeholt',
    started: 'gestartet',
    result: 'Ergebnis',
    fetched: 'geholt',
    advanced: 'vorgespult',
    offline: 'offline',
    cleaned: 'entfernt',
    locked: 'Ordner gesperrt',
    unavailable: 'nicht verfügbar',
    invalid: 'ungültige Argumente',
    stopped: 'beendet',
    limited: 'wartet'
  },
  /** Das Limit des Kontos, auch als Kontozustand und neben „braucht dich“ und „wartet“ (mehrere-konten/10). */
  limit: {
    until: (time: string): string => `Limit bis ${time}`,
    open: 'Limit erreicht'
  },
  session: {
    'needs-you': 'braucht dich',
    free: 'frei',
    running: 'läuft',
    ended: 'beendet'
  },
  /** Hinter einer Zahl in den Zählern über dem Raster: „1 braucht dich“, „2 brauchen dich“ (app-rahmen/21, F15). */
  sessionCount: {
    'needs-you': (count: number): string => (count === 1 ? 'braucht dich' : 'brauchen dich'),
    free: (_count: number): string => 'frei',
    running: (count: number): string => (count === 1 ? 'läuft' : 'laufen'),
    ended: (_count: number): string => 'beendet'
  },
  subagent: {
    running: 'läuft',
    finished: 'fertig',
    unknown: 'unbekannt'
  },
  /** Ein Subagent, dessen Namen Minimap noch nicht lesen konnte. */
  unclearSession: 'Unklar',
  unnamedSubagent: 'Subagent',
  /** Woher eine Session kommt (Herkunft im Glossar). */
  origin: {
    app: 'App',
    vscode: 'VS Code',
    cli: 'CLI'
  },
  /** Zusatz zur Herkunft, wenn die Session im Hintergrund läuft. */
  originBackground: 'Hintergrund',
  /** Zusatz zur Herkunft und im Session-Baum, wenn der Autopilot die Session gestartet hat (always-on-agents/06, Q17). */
  starter: { autopilot: 'Autopilot', workflow: 'Workflow', automation: 'Automatisierung', inbox: 'Inbox' },
  originAutomatic: 'automatisch',
  /** Das Ergebnis eines Laufs im Verlauf des Autopiloten (always-on-agents/07, Q21, Q33). */
  autopilotRun: {
    running: 'läuft',
    'in-review': 'in Prüfung',
    'question-open': 'Frage offen',
    'check-red': 'Check rot',
    'needs-you': 'braucht dich',
    /** Angehalten, bis der Nutzer die Entscheidung des Agenten beantwortet (Q94). */
    deciding: 'wartet auf Entscheidung',
    stuck: 'hängengeblieben',
    'limit-stopped': 'an Grenze gestoppt',
    'prepare-failed': 'Vorbereitung gescheitert',
    'start-failed': 'Start gescheitert'
  } satisfies Record<RunOutcome, string>,
  /** Die Art der Grenze, hinter *an Grenze gestoppt* (laufgrenzen/05). */
  autopilotLimit: { time: 'Zeit' } satisfies Record<RunLimit, string>,
  /** Tooltip am Status, die Sätze aus dem Glossar (U12). */
  sessionHint: {
    'needs-you': 'braucht dich: kann ohne dich nicht weiter, etwa wegen einer Erlaubnis oder Frage',
    free: 'frei: fertig, wartet auf deine nächste Nachricht',
    running: 'läuft: arbeitet, du musst nichts tun',
    ended: 'beendet: die Unterhaltung bleibt und lässt sich fortsetzen'
  },
  /** Worauf eine Session wartet, die dich braucht (`waitingFor` aus `claude agents --json`). */
  waitingFor: {
    'permission prompt': 'wartet auf deine Erlaubnis',
    'input needed': 'wartet auf deine Eingabe',
    /** Das Konto hielt den Start an (mehrere-konten/04). */
    'account-missing': 'Konto ist nicht mehr eingetragen',
    'account-duplicate': 'Konto ist doppelt eingetragen',
    'account-unreachable': 'Ordner des Kontos ist nicht erreichbar',
    'account-off': 'Konto ist in diesem Projekt aus',
    'project-unknown': 'Projekt dieses Worktrees ist nicht feststellbar',
    /** Ein Grund, den Minimap nicht kennt, in den Worten der CLI. */
    other: (reason: string): string => `wartet auf: ${reason}`
  },
  /** Tooltip an der Herkunft. */
  originHint: {
    app: 'Herkunft: in der Claude-Desktop-App gestartet.',
    vscode: 'Herkunft: in der VS-Code-Erweiterung gestartet.',
    cli: 'Herkunft: im Terminal gestartet.'
  },
  originBackgroundHint: 'Läuft im Hintergrund.',
  originUnknown: 'Herkunft unbekannt.',
  /** Statt des Statusworts, solange die Session beendet wird; der Tooltip nennt den Schritt (`stopPhase`). */
  ending: 'wird beendet …',
  stopPhase: {
    checking: 'Minimap prüft, ob die Session noch läuft …',
    confirming: 'Wartet auf Bestätigung …',
    disconnecting: 'Die Terminalverbindung wird getrennt …',
    verifying: 'Minimap prüft den Status nach dem Trennen …',
    stopping: 'Claude Code beendet die Session …'
  }
}

export type StatusMessages = typeof status
