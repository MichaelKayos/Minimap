/**
 * Wo ein Pfad nach dem Umzug von Ordnern liegt (ADR 0048). Rein, ohne Dateisystem, wie `path-containment.ts`.
 */
import { entryInside, folderKey, type PathPlatform } from './path-containment'

/** `from` zieht nach `to`, Stelle für Stelle. */
export interface FolderMove {
  from: readonly string[]
  to: readonly string[]
}

/** Der Teil unter `folder`; unter Windows auch, wenn nur die Schreibweise von `folderKey` passt. */
const restIn = (folder: string, path: string, platform: PathPlatform): string | undefined =>
  entryInside(folder, path, platform) ?? entryInside(folderKey(folder, platform), folderKey(path, platform), platform)

/**
 * Der Pfad am neuen Ort, in der Schreibweise des alten: Ein Speicher findet seinen Eintrag nur so wieder. `undefined`:
 * Er liegt in keinem der Ordner.
 */
export function movedPath(path: string, { from, to }: FolderMove, platform: PathPlatform): string | undefined {
  for (const [index, folder] of from.entries()) {
    const target = to[index]
    const rest = restIn(folder, path, platform)
    if (target === undefined || rest === undefined) continue
    const separator = platform === 'win32' ? '\\' : '/'
    const moved = rest === '' ? target : [target, ...rest.split('/')].join(separator)
    if (platform !== 'win32' || !path.includes('/') || path.includes('\\')) return moved
    return path === folderKey(path, platform) ? folderKey(moved, platform) : moved.replaceAll('\\', '/')
  }
  return undefined
}
