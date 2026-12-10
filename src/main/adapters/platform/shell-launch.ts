/**
 * Welche Shell „Neues Terminal“ startet und mit welcher Umgebung (terminal/42,
 * Plan `.scratch/terminal/specs/shell.md`, Entscheidungen 5 und 13). Reine
 * Regeln; das Dateisystem und `process.env` geben die Plattformen hinein
 * (`win32.ts`, `unix.ts`). Fälle in `fixtures/platform/shell-choice.json` und
 * `fixtures/platform/shell-environment.json`.
 */
import type { PlatformId } from '../../ports/host-platform'
import { searchFoldersOf, withoutForeignTerminal } from './win32-launch'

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
 * Windows: `pwsh` aus dem PATH (nur absolute Ordner), sonst aus `Program Files`,
 * sonst Windows PowerShell unter `SystemRoot`. Ohne Argumente, wie VS Code.
 */
export function chooseWindowsShell({
  pathValue,
  programFiles,
  systemRoot,
  isFile
}: {
  pathValue: string
  programFiles: readonly string[]
  systemRoot: string | undefined
  isFile(path: string): boolean
}): ShellChoice {
  const candidates = [
    ...searchFoldersOf(pathValue, '').map((folder) => windowsJoin(folder, 'pwsh.exe')),
    ...programFiles.filter(Boolean).map((root) => windowsJoin(root, 'PowerShell\\7\\pwsh.exe'))
  ]
  const file =
    candidates.find(isFile) ??
    windowsJoin(systemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe')
  return { file, args: [], name: nameOf(file) }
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
 * Die Umgebung einer Shell auf jedem System: die normale, ohne `ELECTRON_*`,
 * `VSCODE_*`, `CLAUDECODE` und fremde Terminal-Kennungen, mit `TERM` und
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
