/**
 * Naht „Claude-CLI“: was die App von `claude` will, und was der Adapter dafür
 * von der Plattform braucht. Umgesetzt in `adapters/claude-cli/`.
 */
import type { ProjectStop } from '../../shared/cli-calls/types'
import type { AttachId, ListedAgent, ShellResult } from '../../shared/claude/claude-cli'
import type { AgentCliOptions, AgentCliResult } from './agent-cli'
import type { AgentSessions, SessionListingOptions, TerminalCommand } from './agent-provider'

export type { Backgrounded, TerminalCommand } from './agent-provider'

// Die Formen der Ein- und Ausgabe gehören zum Session-Modell der App.
export type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/claude/claude-cli'

interface ClaudeRunOptions {
  cwd?: string
  /** Unter diesem Namen misst die Plattform, wo sie es kann, die Teile des Starts. */
  timing?: string
  /** Das gewählte Programm (cli-aufrufe/48); ohne es das von der Plattform gefundene. Nie ein Ersatz dafür. */
  program?: string | undefined
  /** Kommt zu den Variablen dazu, mit denen die Plattform `claude` startet (worktree-management/07). */
  env?: Readonly<Record<string, string>> | undefined
}

export interface ClaudePrintOptions extends AgentCliOptions {
  /** Kommt nach dem Filter zu den Variablen, mit denen die Plattform `claude -p` startet (mcp-server/03, Q9). */
  env?: Readonly<Record<string, string>> | undefined
  /** Das gewählte Programm (cli-aufrufe/48), wie bei `runClaude`. */
  program?: string | undefined
  stdin: string
}

/** Wie `claude` als Prozess läuft. Das stellt die Plattform. */
export interface ClaudeProcess {
  /** Führt Claude Code mit einzelnen Argumenten aus. Ein Exit-Code ungleich 0 ist ein Ergebnis. */
  runClaude(args: readonly string[], options?: ClaudeRunOptions): Promise<ShellResult>
  /** Nur die direkt aufgelöste CLI. Die Plattform begrenzt die Laufzeit und filtert die Umgebung. */
  printClaude?(
    args: readonly string[],
    options: ClaudePrintOptions,
    stdout: (text: string) => void
  ): Promise<AgentCliResult>
  /**
   * Wie Claude Code in einem Terminal läuft; `program` wie bei `runClaude`. `variables`: die des Aufrufs, die auch
   * nach den Startdateien einer Login-Shell gelten (cli-aufrufe/61); in die Umgebung legt sie der Aufrufer.
   */
  claudeTerminal(
    args: readonly string[],
    program?: string,
    variables?: Readonly<Record<string, string>>
  ): TerminalCommand
}

export interface ClaudeCli extends Pick<AgentSessions, 'startInBackground' | 'resumeInBackground' | 'noteStarted'> {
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
  /**
   * Ob das Konto vor einem Start dagegen spricht, der nicht über `startInBackground` läuft (mehrere-konten/04), etwa
   * `claude attach`, das eine gestoppte Session weckt. Ein Fehler heißt: nicht starten.
   */
  checkStart?: AgentSessions['checkStart']
  /** Konto und ID, unter denen die CLI eine Session kennt; die Route bereitet damit das Anhängen vor (mehrere-konten/04). */
  attachPlace?: AgentSessions['attachPlace']
  /** Das Konto einer gelisteten Session (mehrere-konten/03). */
  accountOf?: AgentSessions['accountOf']
  /**
   * Warum das Konto im Projekt `root` nicht gilt (mehrere-konten/18), sonst nichts. Start und Fortsetzen fragen es selbst, damit kein Weg es
   * vergisst; ohne Angabe gibt es keine Auswahl.
   */
  accountStop?(root: string, account: string, cwd?: string): ProjectStop | undefined
  stop(attachId: AttachId): Promise<ShellResult>
  remove(attachId: AttachId): Promise<ShellResult>
}
