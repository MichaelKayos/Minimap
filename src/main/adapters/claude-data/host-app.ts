/**
 * Aus welcher App eine laufende interaktive Session kommt. Claude Code legt je
 * laufendem Prozess `sessions/<PID>.json` an. Das Format ist undokumentiert und
 * enthält Privates: Die App liest daraus nur zwei Felder, gibt nichts davon aus
 * und ändert nichts. Die übrigen Dateien im Ordner öffnet sie nie.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { HostApp } from '../../../shared/session'
import type { SessionId } from '../../../shared/brands'

/** Die Werte von `entrypoint`, bei denen kein Terminal dahintersteht. */
const hostApps = new Map<unknown, HostApp>([
  ['claude-desktop', 'desktop'],
  ['claude-desktop-3p', 'desktop'],
  ['claude-vscode', 'vscode']
])

/**
 * `null`: ein anderer Ursprung, etwa ein Terminal. `undefined`: Es ließ sich
 * nicht lesen.
 */
export async function readHostApp(
  claudeDir: string,
  pid: number,
  sessionId: SessionId
): Promise<HostApp | null | undefined> {
  try {
    const file = join(claudeDir, 'sessions', `${pid}.json`)
    const record = JSON.parse(await readFile(file, 'utf8')) as {
      sessionId?: unknown
      entrypoint?: unknown
    } | null
    // Die PID kann inzwischen zu einer anderen Session gehören.
    if (record?.sessionId !== sessionId) return undefined
    return hostApps.get(record.entrypoint) ?? null
  } catch {
    // Ohne Meldung: Der Fehlertext von `JSON.parse` zitiert den Inhalt.
    return undefined
  }
}
