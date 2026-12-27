/**
 * „~“ am Anfang eines Ordners (mehrere-konten/06), rein: Eingetippt wird er zum Heimatordner, gezeigt steht der
 * Heimatordner wieder als „~“. Gespeichert ist immer der volle Pfad.
 */
import { entryInside, type PathPlatform } from '../path-containment'

/**
 * Der volle Pfad zu `~` und `~/…`, unter Windows auch `~\…` und dann mit `\`; jeder andere bleibt, wie er ist, auch
 * `~name`.
 */
export function fromHome(folder: string, home: string, platform: PathPlatform): string {
  if (platform !== 'win32') return folder.replace(/^~(?=$|\/)/, () => home)
  return /^~(?:$|[\\/])/.test(folder) ? home + folder.slice(1).replaceAll('/', '\\') : folder
}

/** Der Ordner für die Anzeige: im Heimatordner mit `~` davor. */
export function shortFolder(folder: string, home: string, platform: PathPlatform): string {
  const inside = entryInside(home, folder, platform)
  if (inside === undefined) return folder
  const separator = platform === 'win32' ? '\\' : '/'
  return ['~', ...inside.split('/').filter(Boolean)].join(separator)
}
