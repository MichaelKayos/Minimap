/**
 * Clickdummies nach der Konvention `.scratch/<bereich>/prototype/<thema>/clickdummy.html`
 * (Q7): Das Studio zeigt sie als „nicht eingerichtet“, bis es einen Prototyp mit
 * dieser Datei als Quelle gibt; beim ersten Öffnen entsteht er.
 */
import type { Prototype } from './prototype-file'

export const CLICKDUMMY_ROOT = '.scratch'
export const CLICKDUMMY_FOLDER = 'prototype'
export const CLICKDUMMY_FILE = 'clickdummy.html'

/** Ein Clickdummy: Pfad, Bereich und Thema. */
export interface Clickdummy {
  path: string
  area: string
  topic: string
}

const PATTERN = /^\.scratch\/([^/]+)\/prototype\/([^/]+)\/clickdummy\.html$/

/** Der Clickdummy zu einem Pfad nach der Konvention, sonst `undefined`. */
export function clickdummyAt(path: string): Clickdummy | undefined {
  const match = PATTERN.exec(path)
  if (!match || [match[1], match[2]].some((part) => part === '.' || part === '..')) return undefined
  return { path, area: match[1]!, topic: match[2]! }
}

/** Der Bereich (Feature-Ordner) einer Dateiquelle unter `.scratch/<bereich>/`, sonst `undefined`. */
export function areaOfSource(source: Prototype['source']): string | undefined {
  if (source?.kind !== 'file') return undefined
  const match = /^\.scratch\/([^/]+)\//.exec(source.path)
  return match?.[1]
}

/** Die Clickdummies, zu denen es noch keinen Prototyp gibt, nach Pfad sortiert. */
export function unsetClickdummies(
  found: readonly Clickdummy[],
  prototypes: readonly Pick<Prototype, 'source'>[]
): Clickdummy[] {
  const taken = new Set(prototypes.flatMap(({ source }) => (source?.kind === 'file' ? [source.path] : [])))
  return found.filter(({ path }) => !taken.has(path)).sort((a, b) => a.path.localeCompare(b.path))
}

/** Der vorgeschlagene Name eines neuen Prototyps aus einem Clickdummy: das Thema. */
export function clickdummyName(clickdummy: Clickdummy): string {
  return clickdummy.topic
}
