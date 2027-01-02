import { startOf } from '../util/cut-text'

export const SHELL_NAME_MAX = 120

/** Ein benutzerdefinierter Titel ist eine Zeile, ohne Steuerzeichen. */
export function cleanShellName(raw: string): string {
  const oneLine = raw.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim()
  return startOf(oneLine, SHELL_NAME_MAX).trimEnd()
}

/** Auch nach Exit 0 bleibt der Puffer einer Cloud-CLI bis zum Schließen lesbar. */
export const CLOUD_SHELL_PREFIX = 'agent-cloud-'
