/**
 * Naht „Plattform“: nur das, was sich je System wirklich unterscheidet.
 * Texte und Kürzel für Oberfläche und Menü stehen dort, nach `id`.
 * Umgesetzt in `adapters/platform/` (`darwin.ts`, `linux.ts`, `win32.ts`).
 */
import type { ClaudeProcess, ShellResult } from './claude-cli'

export type PlatformId = 'darwin' | 'win32' | 'linux'

export interface HostPlatform extends ClaudeProcess {
  /** Für die wenigen Stellen, die je System anders aussehen, etwa das Menü. */
  readonly id: PlatformId
  /** Prüft, ob Claude Code in der Benutzerumgebung erreichbar ist. */
  findClaude(): Promise<ShellResult>
  /** Ob Claude Code die lokale Einstellungsdatei an der Wurzel des Repositorys sucht. */
  readsLocalSettingsAtRepositoryRoot: boolean
  /** Ob sich einem Terminal-Prozess ein Signal wie SIGKILL schicken lässt. */
  canSignalTerminalProcess: boolean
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
}
