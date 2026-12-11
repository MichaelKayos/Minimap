/**
 * Naht „Claude-CLI“: was die App von `claude` will, und was der Adapter dafür
 * von der Plattform braucht. Umgesetzt in `adapters/claude-cli/`.
 */
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/claude/claude-cli'
import type { SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { Backgrounded, SessionListingOptions, TerminalCommand } from './agent-provider'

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
  cwd?: string | undefined
  stdin: string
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

export interface ClaudeCli {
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
  /** `env` kommt zu den Variablen der Plattform dazu, etwa die des Worktrees (worktree-management/07). */
  startInBackground(input: StartInput, cwd: string, env?: Readonly<Record<string, string>>): Promise<Backgrounded>
  /**
   * `copy`: Die Session lief schon, `claude` hat stattdessen eine Kopie gestartet.
   * `env` wie bei `startInBackground`: Eine Session im Worktree behält ihre Variablen.
   */
  resumeInBackground(
    sessionId: SessionId,
    cwd: string,
    env?: Readonly<Record<string, string>>
  ): Promise<Backgrounded & { copy: boolean }>
  stop(attachId: AttachId): Promise<ShellResult>
  remove(attachId: AttachId): Promise<ShellResult>
}
