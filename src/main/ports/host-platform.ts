/**
 * Naht „Plattform“: nur das, was sich je System wirklich unterscheidet.
 * Texte und Kürzel für Oberfläche und Menü stehen dort, nach `id`.
 * Umgesetzt in `adapters/platform/` (`darwin.ts`, `linux.ts`, `win32.ts`).
 */
import type { FoundProgram } from './agent-cli'
import type { ClaudeProcess } from './claude-cli'
import type { GitRun } from './git-cli'
import type { GitInstallation } from '../../shared/git/git-requirement'

/** Wie `git` laufen soll. */
interface GitRunOptions {
  /** Die Versionsprüfung liest den tatsächlich verwendeten Programmpfad. */
  inspect?: (file: string) => void
  refresh?: boolean
  expectedFile?: string
  /** Gilt nur bis zum Start. Eine schon begonnene Änderung darf sich abschließen. */
  beforeStart?: { current(): boolean; validate(): Promise<boolean> }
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
  gitSupport?: {
    check(refresh?: boolean): Promise<GitInstallation>
    ready(): boolean
    onChange?(listener: (status: GitInstallation) => void): { dispose(): void }
  }
  /** Für die wenigen Stellen, die je System anders aussehen, etwa das Menü. */
  readonly id: PlatformId
  /**
   * Sucht Claude Code neu (Start der App, „Erneut prüfen“; ADR 0007), nur für die Programmsuche `AgentPrograms`
   * (cli-aufrufe/07). Mit `chosen` startet die Plattform danach diesen Pfad statt des gefundenen, bis zur nächsten Suche
   * ohne. `undefined`: nicht gefunden.
   */
  locateClaude(chosen?: string): Promise<FoundProgram | undefined>
  /**
   * Startet `git` aus dem PATH der Benutzerumgebung, ohne Shell und ohne Rückfrage
   * nach Zugangsdaten. Nur die Adapter von `GitCli` und `NativeIndex` rufen das mit den
   * Befehlen aus ADR 0016, 0017, 0020 und 0021 auf. Unter macOS zählt `/usr/bin/git` nur mit den Command Line Tools.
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
  /** Der Hostname dieses Rechners, so wie das System ihn nennt; für die Momentaufnahme fürs Team (kosten/09). */
  machineName(): string
  /** Befehl, den der Nutzer selbst eintippt, um Claude Code zu installieren. */
  claudeInstallCommand: string
  /**
   * Die Shell des Systems für „Neues Terminal“, ohne Claude (terminal/42, Plan
   * `.scratch/terminal/specs/shell.md`, Entscheidungen 5 und 13).
   */
  shellTerminal(): ShellCommand
  /**
   * Wie `git` sichtbar in einem Terminal startet, für Fetch, Pull und Push
   * (ADR 0022, I6): dasselbe `git` wie bei `runGit`, mit der Umgebung einer
   * Shell (ssh-agent, Credential-Helper des Systems); anders als dort darf es
   * nach Zugangsdaten fragen. `args` ist leer. `undefined` ohne nutzbares `git`.
   */
  gitTerminal(): Promise<ShellCommand | undefined>
}
