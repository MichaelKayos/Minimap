/**
 * Naht „Plattform“: nur das, was sich je System wirklich unterscheidet.
 * Texte und Kürzel für Oberfläche und Menü stehen dort, nach `id`.
 * Umgesetzt in `adapters/platform/` (`darwin.ts`, `linux.ts`, `win32.ts`).
 */
import type { ClaudeProcess, ShellResult } from './claude-cli'
import type { GitRun } from './git-cli'

/** Wie `git` laufen soll. */
interface GitRunOptions {
  cwd?: string
  /** Danach wird der Prozess beendet; das Ergebnis ist dann `timeout`. */
  timeoutMs: number
  /**
   * Bricht ab (worktree-management/19): Der Prozess wird beendet, unter
   * Windows samt allem, was er startete; das Ergebnis ist dann `failed`.
   */
  signal?: AbortSignal | undefined
}

export type PlatformId = 'darwin' | 'win32' | 'linux'

/** Wie eine Shell für „Neues Terminal“ startet (terminal/42). */
export interface ShellCommand {
  /** Immer ein absoluter Pfad. */
  file: string
  args: string[]
  /** Bereinigt wie für `claude`, ohne dessen Zusätze; was fehlt, ist nicht gesetzt. */
  env: Record<string, string | undefined>
  /** Für die Kopfzeile, etwa `pwsh` oder `zsh`. */
  name: string
}

export interface HostPlatform extends ClaudeProcess {
  /** Für die wenigen Stellen, die je System anders aussehen, etwa das Menü. */
  readonly id: PlatformId
  /** Prüft, ob Claude Code in der Benutzerumgebung erreichbar ist. */
  findClaude(): Promise<ShellResult>
  /**
   * Startet `git` aus dem PATH der Benutzerumgebung, ohne Shell und ohne Rückfrage
   * nach Zugangsdaten. Nur der Adapter des Ports `GitCli` ruft das, mit den Befehlen
   * aus ADR 0016 und 0017. Unter macOS zählt `/usr/bin/git` nur mit den Command Line Tools.
   */
  runGit(args: readonly string[], options: GitRunOptions): Promise<GitRun>
  /** Ob Claude Code die lokale Einstellungsdatei an der Wurzel des Repositorys sucht. */
  readsLocalSettingsAtRepositoryRoot: boolean
  /**
   * Die Werte genau dieser Variablen, so wie Claude Code sie bekommt.
   * Was nicht gesetzt ist, fehlt.
   */
  shellVariables<Name extends string>(names: readonly Name[]): Promise<Partial<Record<Name, string>>>
  /** Ordner mit den Einstellungen, die eine Firma für Claude Code vorgibt. */
  managedSettingsDir(): string
  /** Ordner, in dem Claude Code seine Daten ablegt. */
  claudeDir(): string
  /** Ordner, in denen die Claude-Desktop-App je Code-Session einen Datensatz ablegt. */
  desktopSessionsDirs(): string[]
  /** Befehl, den der Nutzer selbst eintippt, um Claude Code zu installieren. */
  claudeInstallCommand: string
  /**
   * Die Shell des Systems für „Neues Terminal“, ohne Claude (terminal/42, Plan
   * `.scratch/terminal/specs/shell.md`, Entscheidungen 5 und 13).
   */
  shellTerminal(): ShellCommand
}
