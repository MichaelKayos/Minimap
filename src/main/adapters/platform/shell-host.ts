/**
 * Was die Plattformen beim Start einer Shell vom System lesen (terminal/42):
 * `process.env`, die Shell des Kontos und das Dateisystem. Die Regeln stehen
 * rein in `shell-launch.ts`; Tests geben statt dieser einen eigenen `ShellHost`.
 */
import { lstatSync, type Stats } from 'node:fs'
import { userInfo } from 'node:os'
import { isFile } from './git-launch'
import type { ShellHost } from './shell-launch'

/**
 * Ob es `path` als Datei oder Verweis gibt, ohne ihm zu folgen. Ein Verweis,
 * der ins Leere zeigt, zählt auch: Ein App-Alias sieht für `lstat` genauso aus.
 */
export function isFileOrLink(path: string, lstat: (path: string) => Stats = lstatSync): boolean {
  try {
    const entry = lstat(path)
    return entry.isFile() || entry.isSymbolicLink()
  } catch {
    return false
  }
}

export const systemShellHost: ShellHost = {
  env: () => process.env,
  isFile,
  exists: (path) => isFileOrLink(path),
  userShell() {
    try {
      return userInfo().shell ?? undefined
    } catch {
      return undefined
    }
  }
}
