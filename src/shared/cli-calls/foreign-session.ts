/**
 * Die Kennungen der Claude-Code-Session, aus der Minimap selbst gestartet wurde (security/12): Sitzung, Einstieg und
 * die Nachrichtenverbindung mit ihrem Token. Sie gehören nicht zu den Sessions, die Minimap startet, und fallen auf
 * jeder Plattform weg. Anmeldung und Einstellungen (`ANTHROPIC_*`, `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_USE_*`) bleiben.
 *
 * Die eine Liste und die eine Regel (`withoutForeignSession`): `launchEnvironment` wendet sie auf jedem Weg an, die
 * Plattform (`adapters/platform/`) und `setup-shell` für ihre Prozesse; für `claude` unter Windows filtert
 * `withoutForeignTerminal` die Liste mit. Eigene Datei ohne Importe: `win32-launch.ts` lädt sie, und die Mess-Skripte unter
 * `scripts/measure/` laden jene mit Node direkt.
 */
export const FOREIGN_SESSION: readonly string[] = [
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CODE_MESSAGING_SOCKET',
  'CLAUDE_CODE_MESSAGING_TOKEN'
]

/**
 * `base` ohne diese Kennungen, in jeder Schreibweise: Windows unterscheidet sie nicht, und auf den anderen Systemen
 * hat eine anders geschriebene keine eigene Bedeutung.
 */
export function withoutForeignSession<T extends string | undefined>(
  base: Readonly<Record<string, T>>
): Record<string, T> {
  return Object.fromEntries(Object.entries(base).filter(([name]) => !FOREIGN_SESSION.includes(name.toUpperCase())))
}
