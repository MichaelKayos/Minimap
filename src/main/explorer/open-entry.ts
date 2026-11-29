import { shell } from 'electron'
import { resolveEntry } from './entries'

/**
 * Öffnet den Eintrag im Standardprogramm. Der Pfad wird dabei neu geprüft; das
 * Ziel eines Verweises nach außen öffnet die App nicht. Gibt zurück, warum es
 * nicht ging.
 */
export async function openEntry(environmentPath: string, entry: unknown): Promise<string | undefined> {
  const target = (await resolveEntry(environmentPath, entry))?.target
  if (!target) return 'Das Ziel fehlt oder liegt außerhalb der Umgebung.'
  return (await shell.openPath(target)) || undefined
}
