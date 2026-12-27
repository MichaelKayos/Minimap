/**
 * Schreibt einzelne Felder in die Frontmatter einer Release-Datei (Festlegung 9). Neu geschrieben wird nur der
 * Abschnitt eines geänderten Schlüssels, als YAML-Dokument mit seinen Kommentaren; jedes andere Zeichen der Datei
 * bleibt, wie es ist. Rein, ohne Dateizugriff und ohne Prüfung der Werte (`write.ts`).
 */
import { isMap, isScalar, isSeq, parseDocument, visit, type Document, type YAMLSeq } from 'yaml'
import { isRecord } from '../util/as-object'

/** Ein Wert, wie er in der Datei steht: Text, oder eine Liste aus Texten und Einträgen. */
export type HeadValue = string | readonly (string | Readonly<Record<string, string | boolean>>)[]

/** Texte in doppelten Anführungszeichen, damit YAML Version und Daten nicht als Zahl oder Zeitpunkt liest. */
function quotedNode(document: Document, value: HeadValue | HeadValue[number]) {
  const node = document.createNode(value)
  visit(node, {
    Scalar: (key, scalar) => {
      if (key !== 'key' && typeof scalar.value === 'string') scalar.type = 'QUOTE_DOUBLE'
    }
  })
  return node
}

const plain = (node: unknown): unknown => (isSeq(node) || isMap(node) || isScalar(node) ? node.toJSON() : node)

const ENTRY_KEYS = ['epic', 'feature', 'ticket', 'title', 'done'] as const

/** Die bekannten Schlüssel eines Eintrags; ein Kriterium ohne Ticket und ohne `done` ist offen (Festlegung 10). */
const known = (entry: Record<string, unknown>): unknown[] => {
  const open = 'title' in entry && (entry['ticket'] ?? null) === null ? false : null
  return ENTRY_KEYS.map((key) => entry[key] ?? (key === 'done' ? open : null))
}

const sameEntry = (now: unknown, next: unknown): boolean =>
  isRecord(now) && isRecord(next) ? JSON.stringify(known(now)) === JSON.stringify(known(next)) : now === next

/** Setzt ein Kriterium mit demselben Titel an seiner Stelle um; Kommentare und fremde Schlüssel darin bleiben. */
function retargeted(document: Document, node: unknown, next: Readonly<Record<string, string | boolean>>): boolean {
  if (!isMap(node) || next['title'] === undefined || plain(node.get('title')) !== next['title']) return false
  for (const key of ['ticket', 'done']) {
    const value = next[key]
    if (value === undefined) node.delete(key)
    else if (node.get(key) !== value) node.set(key, typeof value === 'string' ? quotedNode(document, value) : value)
  }
  return true
}

/** Die Knoten der neuen Liste: gleiche Einträge behalten ihren Knoten samt Kommentaren. */
function mergedItems(document: Document, seq: YAMLSeq, value: Exclude<HeadValue, string>): unknown[] {
  const free = [...seq.items]
  const take = (fits: (node: unknown) => boolean): unknown => {
    const at = free.findIndex(fits)
    return at < 0 ? undefined : free.splice(at, 1)[0]
  }
  const kept = value.map((next) => take((node) => sameEntry(plain(node), next)))
  return value.map(
    (next, at) =>
      kept[at] ??
      (typeof next === 'string' ? undefined : take((node) => retargeted(document, node, next))) ??
      quotedNode(document, next)
  )
}

function setList(document: Document, key: string, value: Exclude<HeadValue, string>): void {
  const now: unknown = document.get(key, true)
  if (!isSeq(now)) {
    document.set(key, quotedNode(document, value))
    return
  }
  if (now.items.length === 0) now.flow = false
  now.items = mergedItems(document, now, value)
}

function setText(document: Document, key: string, value: string): void {
  const now: unknown = document.get(key, true)
  if (!isScalar(now)) {
    document.set(key, quotedNode(document, value))
    return
  }
  now.value = value
  if (now.type !== 'QUOTE_SINGLE') now.type = 'QUOTE_DOUBLE'
}

/** Ein leerer Wert und ein fehlender Schlüssel. */
const isEmpty = (now: unknown): boolean => (now ?? '') === '' || (Array.isArray(now) && now.length === 0)

/** Steht `value` schon da? Ein leerer Wert und ein fehlender Schlüssel sind gleich, außer mit `explicit`. */
function isSet(now: unknown, value: HeadValue, explicit: boolean): boolean {
  if (value.length === 0 && !explicit) return isEmpty(now)
  if (typeof value === 'string') return now === value
  return Array.isArray(now) && now.length === value.length && value.every((next, at) => sameEntry(now[at], next))
}

/** Wie der Abschnitt seine Liste einrückt, damit ihre Zeilen beim Schreiben an ihrer Stelle bleiben. */
function indentOf(section: string): { indentSeq: boolean; indent: number } {
  const dash = /^( *)- /m.exec(section)?.[1]?.length
  return { indentSeq: dash !== 0, indent: Math.max(2, dash ?? 2) }
}

/** `section` (ohne Zeilenende am Schluss) mit dem neuen Wert. */
function editedSection(section: string, key: string, value: HeadValue): string {
  const document = parseDocument(section)
  if (typeof value === 'string') setText(document, key, value)
  else setList(document, key, value)
  return document.toString({ lineWidth: 0, ...indentOf(section) }).replace(/\n$/, '')
}

/**
 * Wo der Abschnitt von `key` steht: ab seiner Zeile bis vor den nächsten Schlüssel, ohne Leerzeilen und Kommentare,
 * die zu diesem gehören. Lässt sich der Kopf nicht zeilenweise teilen (`{ … }`, eingerückt), ist es der ganze Kopf.
 */
function sectionOf(yaml: string, key: string): { from: number; to: number } | undefined {
  const { contents } = parseDocument(yaml)
  if (!isMap(contents)) return undefined
  const starts = contents.items.map(({ key: name }) => (isScalar(name) ? (name.range?.[0] ?? -1) : -1))
  const at = contents.items.findIndex(({ key: name }) => isScalar(name) && name.value === key)
  const from = starts[at]
  if (from === undefined) return undefined
  if (contents.flow || starts.some((start) => start < 0 || (start > 0 && yaml[start - 1] !== '\n')))
    return { from: 0, to: yaml.length }
  const lines = yaml.slice(from, starts[at + 1] ?? yaml.length).split('\n')
  while (/^(?:#.*|[ \t]*)$/.test(lines.at(-1) ?? 'x')) lines.pop()
  return { from, to: from + lines.join('\n').length }
}

/**
 * Der YAML-Text (Zeilenenden `\n`) mit `value` unter `key`; ein Schlüssel, den es noch nicht gibt, kommt ans Ende. Ist
 * der Wert schon gesetzt, bleibt der Text Zeichen für Zeichen gleich.
 * @param explicit - Auch ein leerer Wert soll dastehen, statt dass der Schlüssel fehlt.
 */
export function withHeadValue(yaml: string, key: string, value: HeadValue, explicit = false): string {
  const data: unknown = parseDocument(yaml).toJS()
  if (isRecord(data) && isSet(data[key], value, explicit)) return yaml
  const section = sectionOf(yaml, key)
  if (section)
    return (
      yaml.slice(0, section.from) +
      editedSection(yaml.slice(section.from, section.to), key, value) +
      yaml.slice(section.to)
    )
  if (yaml.trimStart().startsWith('{')) return editedSection(yaml, key, value)
  return `${yaml}\n${editedSection('', key, value)}`
}
