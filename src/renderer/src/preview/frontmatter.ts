/**
 * Liest den Kopf einer Markdown-Datei (Frontmatter, YAML zwischen zwei `---`)
 * und stellt ihn als Eigenschaften dar, wie Obsidian es tut. Die App versteht
 * nur einfaches YAML: Schlüssel mit Text, Zahl, Wahrheitswert oder Liste. Was
 * darüber hinausgeht, erscheint als YAML-Code, damit nichts verloren geht.
 */
import { splitHead } from '../../../shared/frontmatter'

type PropertyValue = string | number | boolean | null | string[]

interface Property {
  key: string
  value: PropertyValue
}

export interface Frontmatter {
  /** Der YAML-Text zwischen den Linien. */
  yaml: string
  /** Undefiniert: Der Kopf geht über das einfache YAML hinaus. */
  properties: Property[] | undefined
  /** Der Rest der Datei, ohne den Kopf. */
  body: string
}

/** Trennt den Kopf ab. Ohne geschlossenen Kopf: `undefined`. */
export function splitFrontmatter(source: string): Frontmatter | undefined {
  const head = splitHead(source)
  return head && { ...head, properties: parseProperties(head.yaml) }
}

const KEY_LINE = /^([^\s#\-[\]{},:&*!|>'"%@`][^:]*?|"[^"]*"|'[^']*'):(?:[ \t]+(.*))?$/
const LIST_ITEM = /^[ \t]*-(?:[ \t]+(.*))?$/

/** Die einfachen Fälle von YAML; sonst `undefined`. */
export function parseProperties(yaml: string): Property[] | undefined {
  const properties: Property[] = []
  const lines = yaml.split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    if (!line.trim() || /^\s*#/.test(line)) continue
    const parsed = parseProperty(lines, index)
    if (!parsed) return undefined
    properties.push(parsed.property)
    index = parsed.end - 1
  }
  return properties
}

/** Die Eigenschaft in Zeile `index`, samt einer Liste darunter. `end`: die erste Zeile danach. */
function parseProperty(lines: string[], index: number): { property: Property; end: number } | undefined {
  const keyMatch = KEY_LINE.exec(lines[index]!)
  if (!keyMatch) return undefined
  const key = unquote(keyMatch[1]!.trim())
  const rest = stripComment(keyMatch[2] ?? '').trim()
  if (rest) {
    const value = parseInline(rest)
    return value === undefined ? undefined : { property: { key, value }, end: index + 1 }
  }
  // Ohne Wert in der Zeile: Es folgt eine Liste oder nichts.
  const list = parseBlockList(lines, index + 1)
  return list && { property: { key, value: list.items.length ? list.items : null }, end: list.end }
}

/**
 * Die Liste ab Zeile `start`, Leerzeilen dazwischen eingeschlossen. `end`: die
 * erste Zeile danach. `undefined`, wenn ein Eintrag oder das Danach über das
 * einfache YAML hinausgeht.
 */
function parseBlockList(lines: string[], start: number): { items: string[]; end: number } | undefined {
  const items: string[] = []
  let end = start
  for (; end < lines.length; end++) {
    const line = lines[end]!
    if (!line.trim()) continue
    const item = LIST_ITEM.exec(line)
    if (!item) break
    const scalar = parseListItem(item[1] ?? '')
    if (scalar === undefined) return undefined
    if (scalar !== null) items.push(String(scalar))
  }
  // Eingerückt, aber keine Liste: eine Unterebene, die die App nicht kennt.
  if (end < lines.length && /^[ \t]+\S/.test(lines[end]!)) return undefined
  return { items, end }
}

/** Ein Eintrag einer Liste; `null`, wenn er leer ist. */
function parseListItem(raw: string): Exclude<PropertyValue, string[]> | undefined {
  const text = stripComment(raw).trim()
  if (/^[[{]|^[|>]/.test(text)) return undefined
  return text ? parseScalar(text) : null
}

function parseInline(text: string): PropertyValue | undefined {
  if (text.startsWith('[')) {
    if (!text.endsWith(']')) return undefined
    const inner = text.slice(1, -1).trim()
    if (!inner) return []
    const items: string[] = []
    for (const part of splitList(inner)) {
      const scalar = parseScalar(part.trim())
      if (scalar === undefined || scalar === null) return undefined
      items.push(String(scalar))
    }
    return items
  }
  if (/^[{|>&*!]/.test(text)) return undefined
  return parseScalar(text)
}

/** Teilt `a, "b, c", d` an den Kommas außerhalb von Anführungszeichen. */
function splitList(text: string): string[] {
  const parts: string[] = []
  let current = ''
  let quote: string | undefined
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ',') {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  parts.push(current)
  return parts
}

function parseScalar(text: string): string | number | boolean | null | undefined {
  if (/^".*"$|^'.*'$/.test(text)) return unquote(text)
  if (/^["']/.test(text)) return undefined
  if (/^(~|null)$/i.test(text)) return null
  if (/^true$/i.test(text)) return true
  if (/^false$/i.test(text)) return false
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(text)) return Number(text)
  return text
}

function unquote(text: string): string {
  if (/^".*"$/.test(text)) {
    return text
      .slice(1, -1)
      .replace(/\\(["\\nt])/g, (_, char: string) => (char === 'n' ? '\n' : char === 't' ? '\t' : char))
  }
  if (/^'.*'$/.test(text)) return text.slice(1, -1).replace(/''/g, "'")
  return text
}

/** Ein `#` nach Leerraum beginnt einen Kommentar, außer in Anführungszeichen. */
function stripComment(text: string): string {
  let quote: string | undefined
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!
    if (quote) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '#' && (index === 0 || /\s/.test(text[index - 1]!))) {
      return text.slice(0, index)
    }
  }
  return text
}

// --- Darstellung ---

type Kind = 'status' | 'text' | 'list' | 'tags' | 'number' | 'checkbox' | 'date' | 'link'

const ICONS: Record<Kind, string> = {
  status: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM6 10l3 3 5-6',
  text: 'M4 5h12M4 10h12M4 15h8',
  list: 'M7 5h9M7 10h9M7 15h9M3.5 5h.01M3.5 10h.01M3.5 15h.01',
  tags: 'M3.5 10.5V4a.5.5 0 0 1 .5-.5h6.5l6 6-7 7-6-6Zm3.5-4h.01',
  number: 'M8 3.5 6.5 16.5M13.5 3.5 12 16.5M4 7.5h12.5M3.5 12.5H16',
  checkbox: 'M4.5 3.5h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Zm2.5 7 2 2 4-4.5',
  date: 'M4 5.5h12v11H4zM4 9h12M7.5 3.5v3m5-3v3',
  link: 'M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.8.8m1.2 3a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l.8-.8'
}

const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?/

function kindOf({ key, value }: Property, isLink: (text: string) => boolean): Kind {
  // Wie in Obsidian: Diese Schlüssel sind immer Listen, `tags` mit Schlagworten.
  if (/^tags?$/i.test(key) && value !== null && typeof value !== 'boolean') return 'tags'
  if (/^(aliases|cssclasses)$/i.test(key) && typeof value === 'string') return 'list'
  if (Array.isArray(value)) return 'list'
  if (typeof value === 'boolean') return 'checkbox'
  if (typeof value === 'number') return 'number'
  if (typeof value === 'string' && DATE.test(value)) return 'date'
  if (typeof value === 'string' && isLink(value)) return 'link'
  return 'text'
}

interface RawYaml {
  label: string
  yaml: string
}

export function renderRawYaml(raw: RawYaml, escape: (text: string) => string, open: boolean): string {
  return (
    '<details class="raw-yaml"' +
    (open ? ' open' : '') +
    '><summary>' +
    escape(raw.label) +
    '</summary><pre><code>' +
    escape(raw.yaml) +
    '</code></pre></details>'
  )
}

interface PropertyHtml {
  raw?: RawYaml
  escape: (text: string) => string
  isWebAddress: (address: string) => boolean
  /** Überschrift und „Leer“ in der Sprache der Oberfläche. Die Schlüssel bleiben, wie sie in der Datei stehen. */
  texts: { properties: string; empty: string }
}

function displayedKind(property: Property, isWebAddress: PropertyHtml['isWebAddress'], raw: RawYaml | undefined): Kind {
  const type = kindOf(property, isWebAddress)
  return raw && type === 'text' && /^status$/i.test(property.key) ? 'status' : type
}

/** Die Eigenschaften als HTML; alles aus der Datei ist maskiert. */
export function renderProperties(properties: Property[], { escape, isWebAddress, texts, raw }: PropertyHtml): string {
  const link = (address: string): string =>
    `<a href="${escape(address)}" title="${escape(address)}">${escape(address)}</a>`
  const pill = (text: string, tag: boolean): string =>
    `<span class="property-pill${tag ? ' tag' : ''}">${escape(tag ? text.replace(/^#/, '') : text)}</span>`
  const empty = `<span class="property-empty">${escape(texts.empty)}</span>`

  const rows = properties.map((property) => {
    const kind = displayedKind(property, isWebAddress, raw)
    const { value } = property
    let shown: string
    if (value === null || value === '' || (Array.isArray(value) && !value.length)) {
      shown = empty
    } else if (kind === 'checkbox') {
      shown = `<input type="checkbox" disabled${value ? ' checked' : ''}>`
    } else if (kind === 'tags' || kind === 'list') {
      const items = Array.isArray(value)
        ? value
        : String(value)
            .split(kind === 'tags' ? /[\s,]+/ : /,\s*/)
            .filter(Boolean)
      shown = items.map((item) => (isWebAddress(item) ? link(item) : pill(item, kind === 'tags'))).join('')
    } else if (kind === 'link') {
      shown = link(String(value))
    } else {
      shown = escape(String(value))
    }
    return (
      `<div class="property" data-kind="${kind}">` +
      `<div class="property-key"><svg class="line-icon small" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[kind]}"/></svg>` +
      `<span>${escape(property.key)}</span></div>` +
      `<div class="property-value">${shown}</div></div>`
    )
  })
  return (
    `<details class="properties" open><summary>${escape(texts.properties)}</summary>` +
    `<div class="property-list">${rows.join('')}</div>` +
    (raw ? renderRawYaml(raw, escape, false) : '') +
    '</details>\n'
  )
}
