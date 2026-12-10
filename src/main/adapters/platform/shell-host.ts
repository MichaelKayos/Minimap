/**
 * Was die Plattformen beim Start einer Shell vom System lesen (terminal/42):
 * `process.env`, die Shell des Kontos und das Dateisystem. Die Regeln stehen
 * rein in `shell-launch.ts`; Tests geben statt dieser einen eigenen `ShellHost`.
 */
import { lstatSync } from 'node:fs'
import { userInfo } from 'node:os'
import { isFile } from './git-launch'
import type { ShellHost } from './shell-launch'

export const systemShellHost: ShellHost = {
  env: () => process.env,
  isFile,
  exists(path) {
    try {
      lstatSync(path)
      return true
    } catch {
      return false
    }
  },
  userShell() {
    try {
      return userInfo().shell ?? undefined
    } catch {
      return undefined
    }
  }
}
