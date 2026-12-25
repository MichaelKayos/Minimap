import { startOf } from '../util/cut-text'

export const SHELL_NAME_MAX = 120

/** Ein benutzerdefinierter Titel ist eine Zeile, ohne Steuerzeichen. */
export function cleanShellName(raw: string): string {
  const oneLine = raw.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim()
  return startOf(oneLine, SHELL_NAME_MAX).trimEnd()
}
