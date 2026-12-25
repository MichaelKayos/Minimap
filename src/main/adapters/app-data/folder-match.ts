/** Woran ein Eintrag in den Daten der App als der eines Ordners zu erkennen ist (ADR 0048). */
import { containsPath, folderKey, type PathPlatform } from '../../../shared/path-containment'
import { isRecord } from '../../../shared/util/as-object'

/** Ein Behälter in der Datei, Objekt oder Liste, mit den Einträgen des Ordners. */
export interface Place {
  /** Der Weg zum Behälter; leer für die Datei selbst. */
  at: readonly string[]
  /**
   * Die Felder eines Eintrags, die seinen Ordner nennen. Bei einem Objekt zählt immer auch der Schlüssel: der Pfad
   * (auch als `folder:<Pfad>`, `last:<Pfad>`, `account:<Pfad>` und `accounts:<Pfad>`), sein SHA-256 oder eine Liste als JSON mit dem Pfad darin.
   */
  owner?: readonly string[]
  /** Der Eintrag selbst ist ein Pfad. */
  isPath?: true
  /** Der Eintrag wird `null` statt zu verschwinden. */
  empties?: true
  /** Felder in jeder Tiefe eines Eintrags, die den Ordner noch einmal nennen; beim Behalten ziehen sie mit um. */
  nested?: readonly string[]
  /** Dort darf auch etwas anderes als ein Behälter stehen. Sonst gilt die Datei dann als unlesbar. */
  loose?: true
}

/** Ob ein Text einen der Ordner nennt: als Pfad, als Schlüssel mit Pfad darin oder als Hash. */
export interface Matcher {
  isPath(text: string): boolean
  isKey(key: string): boolean
}

/** Ein Schlüssel wie `["<Umgebung>","<Ticket>"]`. */
export function tupleOf(key: string): unknown[] {
  if (!key.startsWith('[')) return []
  try {
    const parsed: unknown = JSON.parse(key)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function pathMatcher(folders: readonly string[], platform: PathPlatform): Matcher['isPath'] {
  // `folderKey` faltet unter Windows mehr als A bis Z; darum zählt auch der Vergleich der gefalteten Pfade.
  const folded = folders.map((folder) => folderKey(folder, platform))
  return (text) =>
    folders.some((folder) => containsPath(folder, text, platform)) ||
    folded.some((folder) => containsPath(folder, folderKey(text, platform), platform))
}

/** Der Pfad in einem Schlüssel wie `folder:<Pfad>` und was davor steht. */
export function ownKeyPath(key: string): { prefix: string; path: string } {
  const prefix = /^(?:folder|last|accounts?):/.exec(key)?.[0] ?? ''
  return { prefix, path: key.slice(prefix.length) }
}

export const keyMatcher = (isPath: Matcher['isPath'], hashes: ReadonlySet<string>): Matcher => ({
  isPath,
  isKey: (key) =>
    hashes.has(key) ||
    isPath(ownKeyPath(key).path) ||
    tupleOf(key).some((part) => typeof part === 'string' && isPath(part))
})

/** Die Einträge eines Behälters, in einer Liste unter ihrer Stelle; `undefined`: Es ist keiner. */
export const entriesIn = (container: unknown): [string, unknown][] | undefined =>
  Array.isArray(container) || isRecord(container) ? Object.entries(container) : undefined

/** Die Einträge des Ordners in einem Behälter: Ihr Schlüssel nennt ihn oder sie selbst. */
export function ownEntries(
  container: unknown,
  { owner = [], isPath }: Place,
  matcher: Matcher
): [string, unknown][] | undefined {
  const isOwned = (entry: unknown): boolean =>
    isPath && typeof entry === 'string'
      ? matcher.isPath(entry)
      : isRecord(entry) && owner.some((field) => typeof entry[field] === 'string' && matcher.isPath(entry[field]))
  return entriesIn(container)?.filter(
    ([key, entry]) => (!Array.isArray(container) && matcher.isKey(key)) || isOwned(entry)
  )
}
