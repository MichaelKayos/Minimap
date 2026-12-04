/** Die vier Status, der dringendste zuerst. */
export const sessionStatuses = ['needs-you', 'free', 'running', 'ended'] as const

export type SessionStatus = (typeof sessionStatuses)[number]

/** Wo die Session gerade läuft. */
export type SessionLocation = 'app' | 'terminal' | 'background' | 'nowhere'

/** Läuft sie im Hintergrund? Beim Ort *App* ist die App dort angehängt. */
export function runsInBackground(location: SessionLocation | undefined): boolean {
  return location === 'app' || location === 'background'
}

/** Aus welcher Oberfläche eine Session gestartet wurde. Unabhängig von Ort und Status. */
export type Origin = 'app' | 'vscode' | 'cli'

/** Die Herkunft zum `entrypoint` im Transkript: Alles außer App und VS Code gilt als CLI. */
export function originOfEntrypoint(entrypoint: unknown): Origin | undefined {
  if (typeof entrypoint !== 'string' || !entrypoint) return undefined
  if (entrypoint === 'claude-desktop' || entrypoint === 'claude-desktop-3p') return 'app'
  if (entrypoint === 'claude-vscode') return 'vscode'
  return 'cli'
}

/** Ein Programm, in dem eine Session ohne Terminal läuft. */
export type HostApp = 'desktop' | 'vscode'

/** Wo eine Session ohne Terminal läuft, als Teil eines Satzes. */
export const hostAppPhrases: Record<HostApp, string> = {
  desktop: 'in der Claude-Desktop-App',
  vscode: 'in VS Code'
}

/**
 * Warum sich eine Session gerade nicht umbenennen lässt, sonst `undefined`.
 * Laufend benennt sie sich nur selbst um, über `/rename` im Terminal der App.
 * Das tippt die App nur bei *frei*: Sonst landete es etwa in einer
 * Erlaubnis-Abfrage. Von außen darf sie nur schreiben, wenn nichts läuft.
 */
export function renameBlock({
  location,
  status,
  hostApp
}: Pick<Session, 'location' | 'status' | 'hostApp'>): string | undefined {
  if (location === 'nowhere') return undefined
  if (location === 'app') {
    return status === 'free' ? undefined : 'Geht, sobald die Session frei ist.'
  }
  if (location === 'background') return 'Geht, sobald die App angehängt ist.'
  if (location !== 'terminal') return 'Der Ort der Session ist noch unbekannt.'
  return hostApp
    ? `Läuft ${hostAppPhrases[hostApp]}, dort umbenennen.`
    : 'Im Terminal /rename tippen.'
}

/** Was die Startseite über die Sessions einer Umgebung zeigt. */
export interface SessionOverview {
  count: number
  /** Der dringendste Status. Fehlt ohne Sessions oder wenn er noch offen ist. */
  status?: SessionStatus
}

/** Nach dem Pfad der Umgebung. */
export type SessionOverviews = Record<string, SessionOverview>

/** Eine Session der Umgebung, so wie ihre Kachel sie zeigt. */
export interface Session {
  id: string
  /** Arbeitsordner. */
  cwd: string
  /** Zeitpunkt der letzten Aktivität in Millisekunden seit 1970. */
  lastActivity: number
  /** Archivierte Sessions stehen nicht im Raster, sondern nur im Archiv. */
  archived: boolean
  // Was sich nicht feststellen lässt, fehlt.
  status?: SessionStatus
  location?: SessionLocation
  /** Fehlt, wenn das Transkript sie nicht nennt. */
  origin?: Origin
  /** Nur beim Ort *Terminal*: Dahinter steht kein Terminal, sondern dieses Programm. */
  hostApp?: HostApp
  /** Frühere IDs derselben Session, die jüngste zuerst. */
  replaces?: string[]
  title?: string
  model?: string
  lastMessage?: string
  /** Die letzten Nachrichten, die älteste zuerst. Für Kacheln ohne Terminal. */
  recentMessages?: string[]
  /** Fehlt ohne Transkript: Dann lässt sich nichts über sie sagen. */
  subagents?: Subagent[]
}

/** Was ein Subagent gerade tut. */
export type SubagentStatus = 'running' | 'finished' | 'unknown'

/** Ein Helfer einer Session. */
export interface Subagent {
  id: string
  /** Nicht vertrauenswürdiger Text vom Model, nur als Text anzeigen. */
  name: string
  status: SubagentStatus
}

/** Ein Eintrag im Verlauf der Leseansicht. */
export type HistoryEntry =
  | { kind: 'message'; role: 'user' | 'assistant'; text: string }
  /** Ein Werkzeug-Aufruf oder ein Subagent, eingeklappt mit seinem Namen. */
  | { kind: 'tool'; name: string; subagent: boolean }

/** Die Session mit dieser ID. Nach `/bg` kann es ihre frühere sein. */
export function sessionByAnyId<T extends Pick<Session, 'id' | 'replaces'>>(
  sessions: T[],
  sessionId: string
): T | undefined {
  return (
    sessions.find(({ id }) => id === sessionId) ??
    sessions.find(({ replaces }) => replaces?.includes(sessionId))
  )
}

/** Ergebnis von „Neue Session“. */
export type StartSessionResult = { ok: true; sessionId: string } | StartSessionFailure

export interface StartSessionFailure {
  ok: false
  failure: string
  /** Claude Code verlangt die interaktive Bestätigung des Startordners. */
  workspaceTrustCommand?: string
}

export type SessionMenuAction = 'open' | 'rename' | 'resume' | 'stop'

/** Ein Eintrag im Rechtsklick-Menü einer Kachel. */
export interface SessionMenuEntry {
  action: SessionMenuAction
  label: string
  enabled: boolean
}

/** Was im Rechtsklick-Menü einer Kachel gewählt wurde. */
export interface SessionMenuChoice {
  sessionId: string
  action: SessionMenuAction
}

/** Ergebnis von „Fortsetzen“. */
export type ResumeSessionResult =
  /** Die Session kann jetzt in diesem Fenster angehängt werden. */
  | { outcome: 'resumed' }
  /** Ein anderes Fenster hat sie schon oder setzt sie gerade fort. */
  | { outcome: 'elsewhere' }
  | { outcome: 'failed'; failure: string }

/** Ergebnis von „Umbenennen“. */
export type RenameSessionResult = { ok: true } | { ok: false; failure: string }
