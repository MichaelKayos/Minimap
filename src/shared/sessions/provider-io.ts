import type { SessionId } from '../brands'
import type { NewSessionChoices, NewSessionRequest } from '../new-session'
import type { TemplateContext } from '../template-variables/types'
import type { SessionToolConfig } from '../capabilities/session-tools'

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
 * `studio`: Das Studio startet die Session (design-studio/24); `workContextConfig`: die
 * Datei des Arbeitsstand-Zugangs (Ticket 69), nur bei diesem ersten Start. `extension`: Die Session baut eine
 * Erweiterung (erweiterungen/17); `toolConfigs`: die Werkzeugsätze der Anbieter von `session-tools` für diesen ersten
 * Start, auch der des Studios (erweiterungen/32, 36).
 * `sessionServerConfig`: die Datei des Servers `minimap` für diesen ersten Start (agenten-zugriff/27).
 * `account`: die Instanz des Kontos, in dem Claude startet (mehrere-konten/04); ohne Angabe das erste.
 * `template`: der Kontext der Vorlagenvariablen aus dem Schritt des Starts, mit dem der Aufruf Zusatzargumente und
 * Zusatzvariablen füllt (cli-aufrufe/35). `unattended`: der Start ohne Klick des Autopiloten (Q45) über seinen Weg
 * `claude.autopilot` mit dem Profil daraus; `autoHidden`: die Claude-Konfiguration blendet `auto` aus;
 * `denied`: Werkzeuge, die diese Session nicht nutzen darf (workflows/74).
 */
export type StartInput = Omit<NewSessionChoices, 'providerId' | 'effort'> &
  Partial<Pick<NewSessionRequest, 'name' | 'prompt' | 'account' | 'studio' | 'workContexts' | 'extension'>> & {
    /** Die Instanz im Register und ihr Aufwand als Text: Beides kennt nur der Anbieter (workflows/82). */
    providerId?: string | undefined
    effort?: string | undefined
    unattended?: { autoHidden: boolean; denied?: readonly string[] | undefined } | undefined
    workContextConfig?: string | undefined
    toolConfigs?: readonly SessionToolConfig[] | undefined
    sessionServerConfig?: string | undefined
    template?: TemplateContext | undefined
  }
