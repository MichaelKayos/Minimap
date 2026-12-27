/**
 * Welche Shell „Neues Terminal“ startet und mit welcher Umgebung (terminal/42,
 * Plan `.scratch/terminal/specs/shell.md`, Entscheidungen 5 und 13). Reine
 * Regeln; das Dateisystem und `process.env` geben die Plattformen hinein
 * (`win32.ts`, `unix.ts`). Fälle in `fixtures/platform/shell-choice.json` und
 * `fixtures/platform/shell-environment.json`.
 */
import type { PlatformId } from '../../ports/host-platform'
import { searchFoldersOf, withoutForeignTerminal } from './win32-launch'

/**
 * Was eine Plattform zum Start einer Shell vom System liest: die Umgebung, die
 * Shell des Kontos und ob eine Datei da ist. Die Tests geben es vor.
 */
export interface ShellHost {
  env(): NodeJS.ProcessEnv
  isFile(path: string): boolean
  /**
   * Ob es den Eintrag als Datei oder Verweis gibt, ohne ihm zu folgen: Ein
   * App-Alias aus dem Microsoft Store (`…\Microsoft\WindowsApps\pwsh.exe`) ist
   * ein Verweis, den `stat` nicht lesen kann, der sich aber starten lässt. Ein
   * Ordner zählt nicht.
   */
  exists(path: string): boolean
  /** Die Shell des Kontos aus der Passwortdatei, unter Windows ohne Bedeutung. */
  userShell(): string | undefined
}

/** Die gewählte Shell: immer ein absoluter Pfad; `name` steht in der Kopfzeile. */
interface ShellChoice {
  file: string
  args: string[]
  name: string
}

/** Der Name ohne Ordner und ohne `.exe`, etwa `pwsh` oder `zsh`. */
function nameOf(file: string): string {
  return file
    .split(/[\\/]/)
    .at(-1)!
    .replace(/\.exe$/i, '')
}

const windowsJoin = (folder: string, name: string): string => folder.replace(/[\\/]+$/, '') + '\\' + name

/**
 * Absolut mit Laufwerk, etwa `C:\Tools`. Nicht `\Tools` (hängt vom Laufwerk des
 * Arbeitsordners ab), nicht `C:Tools` und nicht `\\server\…`: Code von einem
 * anderen Rechner startet die App nicht als Shell.
 */
const onDrive = (path: string | undefined): path is string => !!path && /^[A-Za-z]:[\\/]/.test(path)

/** Der Ordner der App-Aliase aus dem Microsoft Store, etwa `…\AppData\Local\Microsoft\WindowsApps`. */
const isAliasFolder = (folder: string): boolean => /[\\/]Microsoft[\\/]WindowsApps[\\/]*$/i.test(folder)

/**
 * Windows: `pwsh` aus dem PATH, sonst aus `Program Files`,
 * sonst als App-Alias aus dem Microsoft Store unter `LOCALAPPDATA`, sonst
 * Windows PowerShell unter `SystemRoot`. Ohne Argumente, wie VS Code. Jeder
 * Ordner zählt nur absolut mit Laufwerk (`onDrive`). Ein App-Alias zählt, wenn
 * es ihn als Datei oder Verweis gibt (`exists`), denn `isFile` kann ihn nicht lesen.
 */
export function chooseWindowsShell({
  pathValue,
  programFiles,
  localAppData,
  systemRoot,
  isFile,
  exists
}: {
  pathValue: string
  programFiles: readonly string[]
  localAppData: string | undefined
  systemRoot: string | undefined
  isFile(path: string): boolean
  exists(path: string): boolean
}): ShellChoice {
  const inFolder = (folder: string) => ({ file: windowsJoin(folder, 'pwsh.exe'), alias: isAliasFolder(folder) })
  const candidates = [
    ...searchFoldersOf(pathValue, '').filter(onDrive).map(inFolder),
    ...programFiles
      .filter(onDrive)
      .map((root) => ({ file: windowsJoin(root, 'PowerShell\\7\\pwsh.exe'), alias: false })),
    ...(onDrive(localAppData) ? [inFolder(windowsJoin(localAppData, 'Microsoft\\WindowsApps'))] : [])
  ]
  const found = candidates.find(({ file, alias }) => (alias ? exists(file) : isFile(file)))
  const file =
    found?.file ??
    windowsJoin(onDrive(systemRoot) ? systemRoot : 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe')
  return { file, args: [], name: nameOf(file) }
}

/** Was `shellTerminal()` unter Windows startet: die Shell aus Entscheidung 5 mit der Umgebung aus 13. */
export function windowsShellCommand(host: ShellHost): ShellChoice & { env: Record<string, string | undefined> } {
  const env = host.env()
  const shell = chooseWindowsShell({
    pathValue: env['PATH'] ?? env['Path'] ?? '',
    programFiles: [env['ProgramW6432'] ?? '', env['ProgramFiles'] ?? ''],
    localAppData: env['LOCALAPPDATA'],
    systemRoot: env['SystemRoot'],
    isFile: host.isFile,
    exists: host.exists
  })
  return { ...shell, env: shellEnvironment(env, undefined) }
}

/** `/bin/false` und `nologin` stehen für Konten ohne Shell. */
const NO_SHELL = /(^|\/)(false|nologin)$/

/**
 * macOS und Linux: `$SHELL`, sonst die Shell aus der Passwortdatei, sonst
 * `/bin/zsh` bzw. `/bin/bash`, als Login-Shell (`-l`). Was nicht absolut ist,
 * fehlt oder nur ein Konto ohne Shell kennzeichnet, gilt als fehlend.
 */
export function chooseUnixShell({
  system,
  shell,
  userShell,
  isFile
}: {
  system: Exclude<PlatformId, 'win32'>
  shell: string | undefined
  userShell: string | undefined
  isFile(path: string): boolean
}): ShellChoice {
  const usable = (path: string | undefined): path is string =>
    !!path && path.startsWith('/') && !NO_SHELL.test(path) && isFile(path)
  const file = [shell, userShell].find(usable) ?? (system === 'darwin' ? '/bin/zsh' : '/bin/bash')
  return { file, args: ['-l'], name: nameOf(file) }
}

/**
 * Was `shellTerminal()` unter macOS und Linux startet. Die Umgebung kommt aus
 * `env`, nicht aus der Auflösung von `claude`: Die Login-Shell liest ihre
 * Startdateien selbst.
 */
export function unixShellCommand(
  flavor: { id: Exclude<PlatformId, 'win32'>; fallbackLocale: string },
  host: ShellHost
): ShellChoice & { env: Record<string, string | undefined> } {
  const env = host.env()
  const shell = chooseUnixShell({
    system: flavor.id,
    shell: env['SHELL'],
    userShell: host.userShell(),
    isFile: host.isFile
  })
  return { ...shell, env: shellEnvironment(env, flavor.fallbackLocale) }
}

/**
 * Die Umgebung einer Shell auf jedem System: die normale, ohne `ELECTRON_*`,
 * `VSCODE_*`, Kennungen einer fremden Claude-Session (`FOREIGN_SESSION`) und fremde Terminal-Kennungen, mit `TERM` und
 * `COLORTERM`, aber ohne die Zusätze für `claude` (`FORCE_HYPERLINK`). Fehlt
 * jede Locale, gilt `fallbackLocale` wie bei den Terminals der Sessions
 * (unter Windows keine).
 */
export function shellEnvironment(
  base: NodeJS.ProcessEnv,
  fallbackLocale: string | undefined
): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {
    ...withoutForeignTerminal(base, (upper) => upper.startsWith('ELECTRON_')),
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor'
  }
  if (fallbackLocale && !env['LANG'] && !env['LC_ALL'] && !env['LC_CTYPE']) env['LC_CTYPE'] = fallbackLocale
  return env
}
