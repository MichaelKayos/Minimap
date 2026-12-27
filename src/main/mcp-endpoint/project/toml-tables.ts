/**
 * Die Köpfe der Tabellen einer TOML-Datei als Stellen im Text (mcp-server/10): wo ein Kopf `[a.b]` beginnt und wo die
 * letzte Anweisung seiner Tabelle endet, damit die Einrichtung genau diese Bytes ersetzt oder entfernt und der Rest der
 * Datei bleibt, wie er ist (Kommentare, Leerzeilen, fremde Tabellen). Ob der Text gültiges TOML ist, prüft vorher
 * `smol-toml`; dieser Leser folgt nur Strings (auch mehrzeiligen), Kommentaren und Klammern, damit eine Zeile wie
 * `[1]` in einer mehrzeiligen Liste oder in einem String nicht als Kopf zählt.
 */

export interface TomlTable {
  /** Die Schlüssel des Kopfes, entschlüsselt; `undefined`, wenn der Leser einen nicht sicher liest (Escapes). */
  path: readonly string[] | undefined
  /** `[[…]]`, ein Glied einer Liste von Tabellen. */
  array: boolean
  /** Stelle des Anfangs der Zeile des Kopfes. */
  start: number
  /** Stelle nach dem Zeilenende der letzten Anweisung der Tabelle, ohne Kommentare und Leerzeilen danach. */
  end: number
}

const BARE_KEY = /^[A-Za-z0-9_-]+$/

/** Stelle nach dem nächsten Zeilenende ab `at`, oder das Ende des Textes. */
function afterLine(text: string, at: number): number {
  const newline = text.indexOf('\n', at)
  return newline < 0 ? text.length : newline + 1
}

/** Stelle nach dem mehrzeiligen String bei `at` (`"""` oder `'''`); bis zu zwei Anführungszeichen gehören noch dazu. */
function multilineEnd(text: string, at: number, quote: string): number {
  const fence = quote.repeat(3)
  let index = at + 3
  while (index < text.length && !text.startsWith(fence, index)) index += quote === '"' && text[index] === '\\' ? 2 : 1
  index += 3
  for (let extra = 0; extra < 2 && text[index] === quote; extra++) index++
  return Math.min(index, text.length)
}

/** Stelle nach dem String bei `at`; einzeilige enden spätestens am Zeilenende. */
function stringEnd(text: string, at: number): number {
  const quote = text[at]!
  if (text.startsWith(quote.repeat(3), at)) return multilineEnd(text, at, quote)
  let index = at + 1
  while (index < text.length && text[index] !== quote && text[index] !== '\n')
    index += quote === '"' && text[index] === '\\' ? 2 : 1
  return index + 1
}

const depthStep = (char: string): number => ('[{'.includes(char) ? 1 : ']}'.includes(char) ? -1 : 0)

/** Stelle nach dem Zeilenende der Anweisung `Schlüssel = Wert` ab `at`; Listen dürfen über Zeilen gehen. */
function statementEnd(text: string, at: number): number {
  let depth = 0
  let index = at
  while (index < text.length) {
    const char = text[index]!
    if (char === '"' || char === "'") index = stringEnd(text, index)
    else if (char === '#') index = text.indexOf('\n', index) < 0 ? text.length : text.indexOf('\n', index)
    else if (char === '\n' && depth <= 0) return index + 1
    else {
      depth += depthStep(char)
      index++
    }
  }
  return text.length
}

/** Ein Schlüssel des Kopfes bei `at`: bloß, `"…"` ohne Escapes oder `'…'`; dazu die Stelle danach. */
function keyAt(text: string, at: number): { key: string | undefined; next: number } {
  const quote = text[at]
  if (quote === '"' || quote === "'") {
    const next = stringEnd(text, at)
    const inner = text.slice(at + 1, next - 1)
    return { key: quote === '"' && inner.includes('\\') ? undefined : inner, next }
  }
  let next = at
  while (next < text.length && /[A-Za-z0-9_-]/.test(text[next]!)) next++
  const key = text.slice(at, next)
  return { key: BARE_KEY.test(key) ? key : undefined, next }
}

const skipBlank = (text: string, at: number): number => {
  let index = at
  while (text[index] === ' ' || text[index] === '\t') index++
  return index
}

/** Die Schlüssel des Kopfes, der bei `open` (`[`) beginnt; `undefined`, wenn einer nicht sicher lesbar ist. */
function headerPath(text: string, open: number, array: boolean): readonly string[] | undefined {
  const path: string[] = []
  let index = open + (array ? 2 : 1)
  for (;;) {
    const { key, next } = keyAt(text, skipBlank(text, index))
    if (key === undefined) return undefined
    path.push(key)
    index = skipBlank(text, next)
    if (text[index] !== '.') break
    index++
  }
  return text.startsWith(array ? ']]' : ']', index) ? path : undefined
}

/** Die Tabellen des Textes in der Reihenfolge der Datei. Der Text ist schon als TOML gelesen. */
export function tomlTables(text: string): TomlTable[] {
  const tables: TomlTable[] = []
  let index = text.startsWith('﻿') ? 1 : 0
  while (index < text.length) {
    const lineStart = index
    index = skipBlank(text, index)
    const char = text[index]
    if (char === '[') {
      const array = text[index + 1] === '['
      const end = afterLine(text, index)
      tables.push({ path: headerPath(text, index, array), array, start: lineStart, end })
      index = end
    } else if (char === undefined || char === '\r' || char === '\n' || char === '#') {
      index = afterLine(text, index)
    } else {
      index = statementEnd(text, index)
      const last = tables.at(-1)
      if (last) last.end = index
    }
  }
  return tables
}
