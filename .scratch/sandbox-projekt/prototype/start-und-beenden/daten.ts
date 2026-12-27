/**
 * Erfundene Ordner und Sandbox-Projekte für den Clickdummy. Die Pfade folgen Entscheidung 4 der Spec (eigener Ordner von
 * Minimap, nicht der Temp-Ordner des Systems). Nichts davon kommt aus dem falschen Transport: Die Startseite des
 * Clickdummys ist ein Entwurf und liest ihre Liste von hier.
 */
import type { RecentEnvironment } from '@src/shared/environment'
import type { useClickdummy } from '@clickdummy/kit'

type HostId = ReturnType<typeof useClickdummy>['host']

/** Was die Startseite über ein Sandbox-Projekt weiß (sandbox-projekt/03, 06). */
export interface SandboxEntry extends RecentEnvironment {
  id: string
  /** Offen: hält ein Fenster dieser Instanz. Verwaist: keine laufende Instanz hält es (nach einem Absturz). */
  held: 'open' | 'orphaned' | 'not-deleted'
  changes: number
  worktrees: number
  /** Sessions, die Minimap selbst gestartet hat und stoppen darf. */
  sessions: number
  /** Ein Prozess außerhalb von Minimap schreibt darin; dann löscht Minimap nicht. */
  outside?: true
}

const MINUTE = 60_000

export function sandboxRoot(host: HostId): string {
  if (host === 'win32') return 'C:\\Users\\alex\\AppData\\Local\\Minimap\\Sandboxes'
  if (host === 'darwin') return '/Users/alex/Library/Application Support/Minimap/Sandboxes'
  return '/home/alex/.local/share/minimap/sandboxes'
}

const join = (host: HostId, root: string, name: string): string => root + (host === 'win32' ? '\\' : '/') + name

export function folders(host: HostId, now: number, many: boolean): RecentEnvironment[] {
  const home = host === 'win32' ? 'C:\\Projekte' : host === 'darwin' ? '/Users/alex/Projekte' : '/home/alex/projekte'
  const names = many
    ? ['nordlicht', 'minimap', 'werkstatt', 'atlas-api', 'kassenbuch', 'fahrplan', 'gartenplaner', 'notizen']
    : ['nordlicht', 'minimap']
  return names.map((name, index) => ({ name, path: join(host, home, name), openedAt: now - (index + 1) * 47 * MINUTE }))
}

export function sandbox(
  host: HostId,
  now: number,
  id: string,
  when: string,
  rest: Omit<SandboxEntry, 'id' | 'name' | 'path' | 'openedAt'>,
  name = `Sandbox · ${when}`
): SandboxEntry {
  return { id, name, path: join(host, sandboxRoot(host), `sandbox-${id}`), openedAt: now - 12 * MINUTE, ...rest }
}
