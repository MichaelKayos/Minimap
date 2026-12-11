/** Welche Einträge vorhandene Dateien der Umgebung sind, für Dateipfade im Terminal (terminal/59). */
import * as v from 'valibot'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { filledEntry } from '../../shared/contract/values'
import { entryInside, type PathPlatform } from '../../shared/path-containment'
import type { EnvironmentFiles } from '../ports/environment-files'

type Files = Pick<EnvironmentFiles, 'kind' | 'resolve'>

/** Ob zwei Einträge dieselbe Stelle meinen, nur anders geschrieben; unter Linux nur gleich geschrieben. */
function samePlace(asked: string, found: string, platform: PathPlatform): boolean {
  const loose = (entry: string): string => (platform === 'posix' ? entry : entry.normalize('NFC').toLowerCase())
  return loose(asked) === loose(found)
}

/**
 * Der Eintrag einer vorhandenen Datei in der Schreibung der Platte, sonst
 * `null`. Einem Verweis am Ende folgt die Schreibung nicht (sein Ziel ist ein
 * anderer Eintrag); führt ein Verweis in einem Ordner des Pfads woandershin,
 * bleibt der Eintrag, wie er gefragt war.
 */
async function existingFile(
  files: Files,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  platform: PathPlatform
): Promise<EntryPath | null> {
  if ((await files.kind(environmentPath, entry)) !== 'file') return null
  const [resolved, unfollowed] = await Promise.all([
    files.resolve(environmentPath, entry),
    files.kind(environmentPath, entry, { follow: false })
  ])
  if (resolved.kind !== 'entry') return null
  const isLink = unfollowed === 'link'
  const found = entryInside(environmentPath, isLink ? resolved.path : resolved.target, platform)
  // Wie gefragt, nur mit aufgelöstem `.` und `..`.
  const asked = entryInside(environmentPath, `${environmentPath}/${entry}`, platform)
  if (!asked) return null
  const parsed = v.safeParse(filledEntry, found !== undefined && samePlace(asked, found, platform) ? found : asked)
  return parsed.success ? parsed.output : null
}

/**
 * Je Eintrag der Eintrag einer Datei in der Umgebung, so geschrieben wie auf
 * der Platte (`Src/Foo.ts` wird unter Windows `src/foo.ts`, damit dieselbe
 * Datei nicht in zwei Feldern aufgeht), auch über einen Verweis, dessen Ziel
 * darin liegt (`EnvironmentFiles.kind`). Ein Ordner, ein fehlender Eintrag
 * und jeder Grund des Ports sind `null`.
 */
export function existingFiles(
  files: Files,
  environmentPath: AbsolutePath,
  entries: readonly EntryPath[],
  platform: PathPlatform
): Promise<(EntryPath | null)[]> {
  return Promise.all(entries.map((entry) => existingFile(files, environmentPath, entry, platform)))
}
