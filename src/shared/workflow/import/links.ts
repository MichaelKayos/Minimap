/**
 * Elternteile im Import (Spec anforderungen-importieren, Entscheidung 2): Das
 * Elternfeld nennt eine Datei der Quelle als `[[Name]]`, `[[Name|Text]]`,
 * `[[Name#Abschnitt]]` oder als einfachen Text. Gesucht wird der Dateiname
 * ohne `.md`, irgendwo in der Quelle, ohne Groß- und Kleinschreibung (wie in
 * Obsidian) und in NFC (Dateinamen unter macOS kommen in NFD).
 */
import type { ImportEntry } from './source'

const WIKILINK = /\[\[([^\]]*)\]\]/

/**
 * Der Name, auf den ein Elternfeld zeigt, ohne Ordner, Abschnitt, Anzeigetext
 * und `.md`; `undefined` ohne Namen.
 */
export function linkTarget(value: string): string | undefined {
  const inner = WIKILINK.exec(value)?.[1] ?? value
  const name = (inner.split('|')[0] ?? '').split('#')[0] ?? ''
  const last = (name.split('/').at(-1) ?? '')
    .replace(/^\[\[|\]\]$/g, '')
    .trim()
    .replace(/\.md$/i, '')
    .trim()
  return last || undefined
}

/** Der Schlüssel, unter dem ein Name gesucht wird. */
export const nameKey = (name: string): string => name.normalize('NFC').trim().toLowerCase()

/** Die Dateien der Quelle nach Namen; ein Name kann mehrere tragen. */
export function nameIndex(entries: readonly ImportEntry[]): Map<string, ImportEntry[]> {
  const index = new Map<string, ImportEntry[]>()
  for (const entry of entries) {
    const key = nameKey(entry.name)
    const same = index.get(key) ?? []
    same.push(entry)
    index.set(key, same)
  }
  return index
}

/**
 * Wohin ein Elternfeld zeigt: `none` ohne Wert, `found` mit genau einer Datei,
 * `missing` ohne Datei dieses Namens, `ambiguous`, wenn mehrere Dateien den
 * Namen tragen (dann ist der Elternteil nicht eindeutig zu finden).
 */
export type ParentLink =
  | { kind: 'none' }
  | { kind: 'found'; entry: ImportEntry }
  | { kind: 'missing' }
  | { kind: 'ambiguous' }

export function parentLink(value: string, index: ReadonlyMap<string, readonly ImportEntry[]>): ParentLink {
  const target = linkTarget(value)
  if (!target) return { kind: 'none' }
  const found = index.get(nameKey(target)) ?? []
  if (found.length > 1) return { kind: 'ambiguous' }
  const [entry] = found
  return entry ? { kind: 'found', entry } : { kind: 'missing' }
}
