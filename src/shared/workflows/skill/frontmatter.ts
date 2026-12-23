/**
 * Liest die Frontmatter einer `SKILL.md` in der kleinen Form, die `assembleSkill` schreibt und ein
 * Skill von Hand üblicherweise hat: Schlüssel oberster Ebene mit einem Wert in einer Zeile und
 * Abschnitte (etwa `metadata:`) mit Kindern, eingerückt um zwei Leerzeichen. Werte in doppelten
 * Anführungszeichen (JSON), in einfachen, ohne Anführungszeichen, `true` und `false`. Alles andere
 * (Blockwerte, Listen, tiefere Ebenen, doppelte Schlüssel) gilt als unlesbar: lieber sperren als raten.
 * Bewusst ohne `yaml`: Nach dem Parsen sieht ein Schema Blockwerte, Tags und erratene Typen nicht mehr.
 */
import { normalised, splitFrontmatter } from './document'

type FrontmatterValue = string | boolean | ReadonlyMap<string, string | boolean>

export interface Frontmatter {
  /** Die Schlüssel oberster Ebene in ihrer Reihenfolge, mit ihrem Wert. */
  entries: ReadonlyMap<string, FrontmatterValue>
}

const TOP = /^([A-Za-z0-9_-]+):(?: +(.*))?$/
const CHILD = /^ {2}([A-Za-z0-9_.-]+): +(.+)$/
/** Ein Wert ohne Anführungszeichen darf nicht wie eine andere YAML-Form beginnen. */
const PLAIN_START = /^[[\]{}|>*&!%@`'",#?:-]/

function doubleQuoted(text: string): string | undefined {
  if (!/^"(?:[^"\\]|\\.)*"$/.test(text)) return undefined
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'string' ? value : undefined
  } catch {
    return undefined
  }
}

function singleQuoted(text: string): string | undefined {
  return /^'(?:[^']|'')*'$/.test(text) ? text.slice(1, -1).replace(/''/g, "'") : undefined
}

function plainValue(text: string): string | undefined {
  return PLAIN_START.test(text) || / #|: /.test(text) ? undefined : text
}

/** Ein Wert in einer Zeile; `undefined`, wenn er sich nicht lesen lässt. */
function scalar(raw: string): string | boolean | undefined {
  const text = raw.trim()
  if (text === 'true' || text === 'false') return text === 'true'
  if (text.startsWith('"')) return doubleQuoted(text)
  if (text.startsWith("'")) return singleQuoted(text)
  return plainValue(text)
}

const skipped = (line: string) => line.trim() === '' || /^\s*#/.test(line)

interface Reader {
  entries: Map<string, FrontmatterValue>
  section?: Map<string, string | boolean> | undefined
}

function readTop(reader: Reader, key: string, raw: string | undefined): boolean {
  if (reader.entries.has(key)) return false
  if (raw === undefined || raw.trim() === '') {
    reader.section = new Map()
    reader.entries.set(key, reader.section)
    return true
  }
  const value = scalar(raw)
  reader.section = undefined
  if (value === undefined) return false
  reader.entries.set(key, value)
  return true
}

function readChild(reader: Reader, key: string, raw: string): boolean {
  const value = scalar(raw)
  if (!reader.section || reader.section.has(key) || value === undefined) return false
  reader.section.set(key, value)
  return true
}

function readLine(reader: Reader, line: string): boolean {
  if (skipped(line)) return true
  const top = TOP.exec(line)
  if (top?.[1]) return readTop(reader, top[1], top[2])
  const child = CHILD.exec(line)
  return child?.[1] !== undefined && child[2] !== undefined && readChild(reader, child[1], child[2])
}

/** Die Frontmatter am Anfang von `SKILL.md`; `undefined`, wenn keine da ist oder sie sich nicht lesen lässt. */
export function readFrontmatter(skillMd: string): Frontmatter | undefined {
  const split = splitFrontmatter(normalised(skillMd))
  if (!split) return undefined
  const reader: Reader = { entries: new Map() }
  for (const line of split.head) if (!readLine(reader, line)) return undefined
  return { entries: reader.entries }
}
