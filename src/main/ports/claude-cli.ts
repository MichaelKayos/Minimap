/**
 * Naht „Claude-CLI“: was die App von `claude` will, und was der Adapter dafür
 * von der Plattform braucht. Umgesetzt in `adapters/claude-cli/`.
 */
import type { AttachId, ListedAgent, ShellResult } from '../../shared/claude/claude-cli'
import type { SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { AgentSessions, SessionListingOptions, TerminalCommand } from './agent-provider'

export type { Backgrounded, TerminalCommand } from './agent-provider'

// Die Formen der Ein- und Ausgabe gehören zum Session-Modell der App.
export type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/claude/claude-cli'

interface ClaudeRunOptions {
  cwd?: string
  /** Unter diesem Namen misst die Plattform, wo sie es kann, die Teile des Starts. */
  timing?: string
  /** Kommt zu den Variablen dazu, mit denen die Plattform `claude` startet (worktree-management/07). */
  env?: Readonly<Record<string, string>> | undefined
}

export interface ClaudePrintOptions {
  /** Vor dem ersten Byte auf stdin muss die schreibende CLI ihre Belegung nachweisen.
   * Nur das Ende des Kindes bestätigt die Freigabe, nicht der Verlust des Workers. */
  beforeInput?: (pid: number | undefined, exited: Promise<void>) => Promise<boolean>
  inboxTurn?: string | undefined
  /** Kommt nach dem Filter zu den Variablen, mit denen die Plattform `claude -p` startet (mcp-server/03, Q9). */
  env?: Readonly<Record<string, string>> | undefined
  cwd?: string | undefined
  /** Die Session dieses Turns (Claude nativ): Daran bindet der Zusammenbau ihr Token je Session (agenten-zugriff/15). */
  agentSession?: SessionId | undefined
  stdin: string
  /** Hält stdin nach der ersten Eingabe offen. Eine Zeile enthält ihr Zeilenende, null schließt.
   * true heißt zur Übertragung angenommen, nicht von der CLI bestätigt. */
  onInput?: (write: (line: string | null) => boolean) => void
  deadline: number
  signal: AbortSignal
}

export type ClaudePrintResult =
  | { exitCode: number; stderr: string }
  | Refused<'not-installed' | 'unsupported' | 'canceled' | 'timeout' | 'failed' | 'unclear'>

/** Wie `claude` als Prozess läuft. Das stellt die Plattform. */
export interface ClaudeProcess {
  /** Führt Claude Code mit einzelnen Argumenten aus. Ein Exit-Code ungleich 0 ist ein Ergebnis. */
  runClaude(args: readonly string[], options?: ClaudeRunOptions): Promise<ShellResult>
  /** Nur die direkt aufgelöste CLI. Die Plattform begrenzt die Laufzeit und filtert die Umgebung. */
  printClaude?(
    args: readonly string[],
    options: ClaudePrintOptions,
    stdout: (text: string) => void
  ): Promise<ClaudePrintResult>
  /** Wie Claude Code in einem Terminal läuft. */
  claudeTerminal(args: readonly string[]): TerminalCommand
}

export interface ClaudeCli extends Pick<AgentSessions, 'startInBackground' | 'resumeInBackground'> {
  /** `claude agents --json` ungelesen, für die Prüfung beim Start. */
  probeList(): Promise<ShellResult>
  /** `claude attach --help` ungelesen, für die Prüfung beim Start. */
  probeAttach(): Promise<ShellResult>
  /** `claude --version`: die Nummer, oder `undefined`, wenn sie sich nicht lesen ließ. Fragt kein Modell an. */
  version(): Promise<string | undefined>
  /**
   * Die laufenden Sessions; mit `includeStopped` auch gestoppte im Hintergrund.
   * `onUnreadable` hört die Zahl der Einträge, die sich nicht lesen ließen.
   */
  listAgents(options?: SessionListingOptions): Promise<ListedAgent[]>
  stop(attachId: AttachId): Promise<ShellResult>
  remove(attachId: AttachId): Promise<ShellResult>
}
