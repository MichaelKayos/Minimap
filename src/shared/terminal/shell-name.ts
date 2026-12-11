export const SHELL_NAME_MAX = 120

/** Ein benutzerdefinierter Titel ist eine Zeile, ohne Steuerzeichen. */
export function cleanShellName(raw: string): string {
  return raw
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
    .trim()
    .slice(0, SHELL_NAME_MAX)
    .replace(/[\ud800-\udbff]$/, '')
    .trimEnd()
}
