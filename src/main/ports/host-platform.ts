/**
 * Naht „Plattform“: nur das, was sich je System wirklich unterscheidet.
 * Texte und Kürzel für Oberfläche und Menü stehen dort, nach `id`.
 * Umgesetzt in `adapters/platform/` (`darwin.ts`, `linux.ts`, `win32.ts`).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { FoundProgram, ProgramSearch } from './agent-cli'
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
   * Wo Claude Code liegt (ADR 0007), nur für die Programmsuche `AgentPrograms` (cli-aufrufe/07): das Gemerkte, mit
   * `fresh` neu gesucht (Start der App, „Erneut prüfen“). Ein gemerktes Fehlen oder eine verschwundene Datei gilt nicht. Einen gewählten Pfad kennt die Plattform nicht; ein Start
   * nennt ihn als `program` (cli-aufrufe/48). `undefined`: nicht gefunden.
   */
  locateClaude(search?: ProgramSearch): Promise<FoundProgram | undefined>
  /**
   * Ob Claude Code sicher fehlt: Dort, wo Minimap es sucht, liegt nichts mit seinem Namen. `false` auch bei jedem
   * Zweifel, etwa wenn etwas da ist, aber nicht startet, oder die Suche scheitert. Strenger als `locateClaude`, denn
   * das Löschen einer Sandbox schließt daraus, dass dort keine Session läuft (ADR 0048). Einen gewählten Pfad kennt es
   * nicht: Danach fragt der Aufrufer die Programmsuche.
   */
  claudeMissing(): Promise<boolean>
  /**
   * Startet `git` aus dem PATH der Benutzerumgebung, ohne Shell und ohne Rückfrage
   * nach Zugangsdaten. Nur die Adapter von `GitCli`, `NativeIndex` und `SandboxGit` rufen das mit den
   * Befehlen aus ADR 0016, 0017, 0020, 0021 und 0048 auf, dazu `hooksFoldersOn` lesend für die Hook-Ordner (agent-inbox/61). Unter macOS zählt `/usr/bin/git` nur mit den Command Line Tools.
   */
  runGit(args: readonly string[], options: GitRunOptions): Promise<GitRun>
  /** Ob Claude Code die lokale Einstellungsdatei an der Wurzel des Repositorys sucht. */
  readsLocalSettingsAtRepositoryRoot: boolean
  /**
   * Die Werte genau dieser Variablen, so wie Claude Code sie bekommt.
   * Was nicht gesetzt ist, fehlt.
   */
  shellVariables<Name extends string>(names: readonly Name[]): Promise<Partial<Record<Name, string>>>
  /**
   * Die Grundumgebung, mit der jeder Agent startet, dieselbe wie bei Claude Code (cli-aufrufe/52): unter macOS und Linux
   * die der Login-Shell (ADR 0007), mit `terminal` dazu Farben und eine Locale; scheitert die Login-Shell, die der App.
   */
  agentEnvironment(terminal: boolean): Promise<Record<string, string | undefined>>
  /** Ordner mit den Einstellungen, die eine Firma für Claude Code vorgibt. */
  managedSettingsDir(): string
  /** Ordner, in dem Claude Code seine Daten ablegt. */
  claudeDir(): string
  /** Ordner, in denen die Claude-Desktop-App je Code-Session einen Datensatz ablegt. */
  desktopSessionsDirs(): string[]
  /**
   * Die Ordner des Standardprofils (ADR 0048): `userData`, den die App ohne `--user-data-dir` benutzt, und
   * `sandboxes`, der Sandbox-Ordner dazu, lokal und nie im Temp-Ordner des Systems. Keiner davon muss da sein.
   */
  defaultProfileDirs(): { userData: AbsolutePath; sandboxes: AbsolutePath }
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
