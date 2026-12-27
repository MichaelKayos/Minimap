/**
 * Die Glieder eines JSON-Objekts als Stellen im Text (mcp-server/08): wo ein Schlüssel beginnt und sein Wert endet,
 * damit die Einrichtung genau diese Bytes ersetzt, einfügt oder entfernt und der Rest der Datei bleibt, wie er ist
 * (Einrückung, Reihenfolge, Zeilenenden, fremde Schlüssel). Der Text ist schon als JSON gelesen (`JSON.parse`); der
 * Leser hier prüft nichts mehr und folgt nur Strings, Objekten und Listen.
 */
import { isRecord } from '../../../shared/util/as-object'

export interface JsonMember {
  /** Der Schlüssel, entschlüsselt (`-` wird `-`). */
  key: string
  /** Stelle des `"` vor dem Schlüssel. */
  keyStart: number
  /** Stelle des ersten Zeichens des Werts. */
  valueStart: number
  /** Stelle nach dem letzten Zeichen des Werts. */
  valueEnd: number
}

export interface JsonObjectSpan {
  /** Stelle der `{`. */
  open: number
  /** Stelle der `}`. */
  close: number
  members: JsonMember[]
}

const isSpace = (char: string | undefined): boolean => char === ' ' || char === '\t' || char === '\n' || char === '\r'

function skipSpace(text: string, at: number): number {
  let index = at
  while (index < text.length && isSpace(text[index])) index++
  return index
}

/** Stelle nach dem `"`, das den String bei `at` schließt. */
function stringEnd(text: string, at: number): number {
  let index = at + 1
  while (index < text.length && text[index] !== '"') index += text[index] === '\\' ? 2 : 1
  return index + 1
}

/** Stelle nach einem Wort (Zahl, `true`, `false`, `null`) bei `at`. */
function wordEnd(text: string, at: number): number {
  let index = at
  while (index < text.length && !isSpace(text[index]) && !',]}'.includes(text[index]!)) index++
  return index
}

/** Wie sich die Tiefe an einem Zeichen außerhalb von Strings ändert. */
const depthStep = (char: string): number => (char === '{' || char === '[' ? 1 : char === '}' || char === ']' ? -1 : 0)

/** Stelle nach dem Objekt oder der Liste, die bei `at` beginnt; Klammern in Strings zählen nicht. */
function containerEnd(text: string, at: number): number {
  let depth = 0
  let index = at
  while (index < text.length) {
    if (text[index] === '"') {
      index = stringEnd(text, index)
      continue
    }
    depth += depthStep(text[index]!)
    index++
    if (depth === 0) return index
  }
  return index
}

/** Stelle nach dem Wert bei `at`: String, Objekt, Liste oder ein Wort. */
function valueEnd(text: string, at: number): number {
  const first = text[at]
  if (first === '"') return stringEnd(text, at)
  return first === '{' || first === '[' ? containerEnd(text, at) : wordEnd(text, at)
}

/** Das Objekt, dessen `{` bei `open` steht, mit seinen Gliedern in der Reihenfolge der Datei. */
export function objectAt(text: string, open: number): JsonObjectSpan {
  const members: JsonMember[] = []
  let index = skipSpace(text, open + 1)
  while (text[index] === '"') {
    const keyStart = index
    const keyEnd = stringEnd(text, index)
    const valueStart = skipSpace(text, skipSpace(text, keyEnd) + 1)
    const end = valueEnd(text, valueStart)
    const key: unknown = JSON.parse(text.slice(keyStart, keyEnd))
    if (typeof key !== 'string') break
    members.push({ key, keyStart, valueStart, valueEnd: end })
    index = skipSpace(text, end)
    if (text[index] === ',') index = skipSpace(text, index + 1)
  }
  return { open, close: index, members }
}

/** Das oberste Objekt des Textes; `undefined`, wenn der Text kein Objekt ist (eine BOM davor zählt nicht). */
export function rootObject(text: string): JsonObjectSpan | undefined {
  const start = skipSpace(text, text.startsWith('﻿') ? 1 : 0)
  return text[start] === '{' ? objectAt(text, start) : undefined
}

/** Die Einrückung der Zeile, in der `at` steht, wenn davor nur Leerraum steht; sonst `undefined` (alles in einer Zeile). */
export function indentBefore(text: string, at: number): string | undefined {
  const lineStart = Math.max(text.lastIndexOf('\n', at - 1) + 1, text.startsWith('﻿') ? 1 : 0)
  const before = text.slice(lineStart, at)
  return /^[ \t]*$/.test(before) ? before : undefined
}

/** Die führende Einrückung der Zeile, in der `at` steht, auch wenn danach etwas anderes kommt. */
export function lineIndent(text: string, at: number): string {
  const lineStart = Math.max(text.lastIndexOf('\n', at - 1) + 1, text.startsWith('﻿') ? 1 : 0)
  return /^[ \t]*/.exec(text.slice(lineStart, at))![0]
}

/** Gleich als Wert (aus JSON oder TOML gelesen): Objekte ohne Rücksicht auf die Reihenfolge der Schlüssel. */
export function sameJson(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) return sameList(left, right)
  if (isRecord(left) && isRecord(right)) return sameRecord(left, right)
  return left === right
}

function sameList(left: unknown, right: unknown): boolean {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
  return left.every((item, at) => sameJson(item, right[at]))
}

function sameRecord(left: Record<string, unknown>, right: Record<string, unknown>): boolean {
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  return keys.every((key) => Object.hasOwn(right, key) && sameJson(left[key], right[key]))
}
