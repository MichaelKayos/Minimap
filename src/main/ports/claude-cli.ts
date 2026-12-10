/**
 * Naht „Claude-CLI“: was die App von `claude` will, und was der Adapter dafür
 * von der Plattform braucht. Umgesetzt in `adapters/claude-cli/`.
 */
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/claude/claude-cli'

// Die Formen der Ein- und Ausgabe stehen rein in `src/shared/claude/claude-cli.ts`.
export type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/claude/claude-cli'

interface ClaudeRunOptions {
  cwd?: string
  /** Unter diesem Namen misst die Plattform, wo sie es kann, die Teile des Starts. */
  timing?: string
  /** Kommt zu den Variablen dazu, mit denen die Plattform `claude` startet (worktree-management/07). */
  env?: Readonly<Record<string, string>> | undefined
}

export interface TerminalCommand {
  file: string
  args: string[]
  env: Record<string, string | undefined>
  /**
   * Startet der Befehl über die Login-Shell, gibt die Shell diese Marke aus, kurz
   * bevor Claude Code beginnt; was davor kommt, sind ihre Startdateien. `null`:
   * Die Ausgabe beginnt direkt bei Claude Code. Den Filter dazu baut der Aufrufer
   * (`startFilter` in `src/shared/terminal/terminal-output.ts`).
   */
  startMarker: string | null
}

/** Wie `claude` als Prozess läuft. Das stellt die Plattform. */
export interface ClaudeProcess {
  /** Führt Claude Code mit einzelnen Argumenten aus. Ein Exit-Code ungleich 0 ist ein Ergebnis. */
  runClaude(args: readonly string[], options?: ClaudeRunOptions): Promise<ShellResult>
  /** Wie Claude Code in einem Terminal läuft. */
  claudeTerminal(args: readonly string[]): TerminalCommand
}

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
  /** `env` kommt zu den Variablen der Plattform dazu, etwa die des Worktrees (worktree-management/07). */
  startInBackground(input: StartInput, cwd: string, env?: Readonly<Record<string, string>>): Promise<Backgrounded>
  /**
   * `copy`: Die Session lief schon, `claude` hat stattdessen eine Kopie gestartet.
   * `env` wie bei `startInBackground`: Eine Session im Worktree behält ihre Variablen.
   */
  resumeInBackground(
    sessionId: string,
    cwd: string,
    env?: Readonly<Record<string, string>>
  ): Promise<Backgrounded & { copy: boolean }>
  stop(attachId: AttachId): Promise<ShellResult>
  remove(attachId: AttachId): Promise<ShellResult>
}
