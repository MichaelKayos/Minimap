import type { SessionId } from '../brands'
import type { NewSessionChoices, NewSessionRequest } from '../new-session'

/** Die geprüfte ID für Übernehmen, Stoppen und Entfernen einer laufenden Session. */
export type AttachId = string & { readonly __brand: 'AttachId' }

export interface ShellResult {
  stdout: string
  stderr: string
  exitCode: number
}

/** Eine gelistete Session. Was der Provider nicht verlässlich liefert, bleibt `unknown`. */
export interface ListedAgent {
  sessionId: SessionId
  /** Die ID für die Übernahme, nur bei Sessions im Hintergrund. */
  attachId?: AttachId | undefined
  cwd?: unknown
  name?: unknown
  startedAt?: unknown
  pid?: unknown
  kind?: unknown
  /** `busy`, `waiting` oder `idle`, nur solange der Prozess lebt. */
  status?: unknown
  /** Nur im Hintergrund: `working`, `blocked`, `done`, `stopped`, `failed`, auch ohne Prozess. */
  state?: unknown
  /** Worauf sie wartet, etwa `permission prompt`. Nur bei `waiting`. */
  waitingFor?: unknown
}

/**
 * Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht.
 * `studio`: Das Studio startet die Session (design-studio/24); `mcpConfig`: die
 * Datei des Studio-Werkzeugs für diesen ersten Start, sobald es sie gibt; `workContextConfig`: die
 * Datei des Arbeitsstand-Zugangs (Ticket 69), nur bei diesem ersten Start. `extension`: Die Session baut eine
 * Erweiterung (erweiterungen/17); `extensionToolsConfig`: die Datei des Werkzeugsatzes „extensions“ dafür.
 */
export type StartInput = NewSessionChoices &
  Partial<Pick<NewSessionRequest, 'name' | 'prompt' | 'studio' | 'workContexts' | 'extension'>> & {
    mcpConfig?: string | undefined
    workContextConfig?: string | undefined
    extensionToolsConfig?: string | undefined
  }
