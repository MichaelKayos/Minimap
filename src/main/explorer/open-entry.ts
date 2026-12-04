import { shell } from 'electron'
import { messages } from '../messages'
import { resolveEntry } from './entries'

/**
 * Öffnet den Eintrag im Standardprogramm. Der Pfad wird dabei neu geprüft; das
 * Ziel eines Verweises nach außen öffnet die App nicht. Gibt zurück, warum es
 * nicht ging.
 */
export async function openEntry(environmentPath: string, entry: unknown): Promise<string | undefined> {
  const target = (await resolveEntry(environmentPath, entry))?.target
  if (!target) return messages().failures.explorer.outside
  return (await shell.openPath(target)) || undefined
}
