/** Das mitgelieferte Programm der Inbox-Werkzeuge (`minimap-inbox`) für Turns in V2, gleich für jeden Anbieter. */
import { lstat } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import type { PlatformId } from '../ports/host-platform'

/** Der Pfad neben der gepackten App; `undefined` ohne Paket oder ohne die Datei. */
export async function inboxProgram(platform: PlatformId | undefined): Promise<string | undefined> {
  const base = process.resourcesPath
  if (!platform || !base || !isAbsolute(base)) return undefined
  const file = join(base, 'bin', platform === 'win32' ? 'minimap-inbox.exe' : 'minimap-inbox')
  const info = await lstat(file).catch(() => undefined)
  return info?.isFile() ? file : undefined
}
