/**
 * Umgebung und Befehl eines stdio-Servers (ollama-integration/11). Eine unter macOS aus dem Finder gestartete App
 * kennt nur den PATH des Systems; `npx`, `uvx` oder `node` aus Homebrew oder nvm fehlen dort. Darum bekommt der Server
 * den PATH der Login-Shell, und ein bloßer Befehlsname wird in diesem PATH gesucht: `spawn` ohne Shell sucht ihn nicht
 * auf jedem System im PATH des Kindes. Unter Windows bleibt es bei der Umgebung des Prozesses (dort kommt kein PATH).
 */
import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { delimiter, isAbsolute, join } from 'node:path'

/**
 * Was über der sicheren Auswahl des SDK liegt: der PATH der Login-Shell, wenn er gelesen wurde, darüber `env` des
 * Eintrags. Ohne beides `undefined`, dann nimmt das SDK seine Vorgabe.
 */
export function stdioEnvironment(
  loginPath: string | undefined,
  own: Readonly<Record<string, string>> | undefined
): Record<string, string> | undefined {
  if (!loginPath && !own) return undefined
  return { ...(loginPath ? { PATH: loginPath } : {}), ...own }
}

async function executable(file: string): Promise<boolean> {
  try {
    if (!(await stat(file)).isFile()) return false
    await access(file, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/** Der erste ausführbare Treffer eines bloßen Namens in `path`; Pfade und Unbekanntes bleiben, wie sie sind. */
export async function commandOnPath(command: string, path: string | undefined): Promise<string> {
  if (!path || command.includes('/') || command.includes('\\')) return command
  for (const folder of path.split(delimiter)) {
    if (!isAbsolute(folder)) continue
    const candidate = join(folder, command)
    if (await executable(candidate)) return candidate
  }
  return command
}
