/**
 * Naht „Claude-CLI“: was die App von `claude` will, und was der Adapter dafür
 * von der Plattform braucht. Umgesetzt in `adapters/claude-cli/`.
 */
import type { NewSessionChoices, NewSessionRequest } from '../../shared/new-session'

/** Die volle ID einer Session, wie sie `claude agents` und die Transkripte nennen. */
export type SessionId = string & { readonly __brand: 'SessionId' }
/** Die kurze ID für `claude attach`, `stop` und `rm`. Wer sie hat, hat sie geprüft. */
export type AttachId = string & { readonly __brand: 'AttachId' }

export interface ShellResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface ClaudeRunOptions {
  cwd?: string
  /** Unter diesem Namen misst die Plattform, wo sie es kann, die Teile des Starts. */
  timing?: string
}

export interface TerminalCommand {
  file: string
  args: string[]
  env: Record<string, string | undefined>
  /** Schneidet die Ausgabe der Startdateien weg. Den Rest gibt er an `forward`. */
  outputFilter(forward: (data: string) => void): OutputFilter
}

export interface OutputFilter {
  /** Für jedes Stück Ausgabe aus dem Terminal. */
  receive(data: string): void
  /**
   * Gibt das Zurückgehaltene doch noch aus, falls der Befehl nie anfängt: Dann
   * steht darin der Fehler oder eine Rückfrage der Shell.
   */
  release(): void
}

/** Wie `claude` als Prozess läuft. Das stellt die Plattform. */
export interface ClaudeProcess {
  /** Führt Claude Code mit einzelnen Argumenten aus. Ein Exit-Code ungleich 0 ist ein Ergebnis. */
  runClaude(args: readonly string[], options?: ClaudeRunOptions): Promise<ShellResult>
  /** Wie Claude Code in einem Terminal läuft. */
  claudeTerminal(args: readonly string[]): TerminalCommand
}

/** Ein Eintrag aus `claude agents --json`. Was die CLI nicht verlässlich liefert, bleibt `unknown`. */
export interface ListedAgent {
  sessionId: SessionId
  /** Die ID für `claude attach`, nur bei Sessions im Hintergrund. */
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

/** Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht. */
export type StartInput = NewSessionChoices & Partial<Pick<NewSessionRequest, 'name' | 'prompt'>>

/** Eine Session, die `claude --bg` gestartet hat. */
export interface Backgrounded {
  attachId: AttachId
  /** stderr und stdout ohne Steuerzeichen, für Meldungen. */
  output: string
}

export interface ClaudeCli {
  /** `claude agents --json` ungelesen, für die Prüfung beim Start. */
  probeList(): Promise<ShellResult>
  /** `claude attach --help` ungelesen, für die Prüfung beim Start. */
  probeAttach(): Promise<ShellResult>
  /** Die laufenden Sessions; mit `includeStopped` auch gestoppte im Hintergrund. */
  listAgents(options?: { includeStopped?: boolean }): Promise<ListedAgent[]>
  startInBackground(input: StartInput, cwd: string): Promise<Backgrounded>
  /** `copy`: Die Session lief schon, `claude` hat stattdessen eine Kopie gestartet. */
  resumeInBackground(sessionId: string, cwd: string): Promise<Backgrounded & { copy: boolean }>
  stop(attachId: AttachId): Promise<ShellResult>
  remove(attachId: AttachId): Promise<ShellResult>
}
