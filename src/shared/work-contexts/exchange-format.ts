/**
 * Die Austauschfassung eines Arbeitsstands als Markdown (M15, Ticket 67; D26, ADR 0030), Format 1,
 * beschrieben in `docs/arbeitsstaende-austausch.md`. Schreiben und Lesen stehen beieinander, damit
 * beide Richtungen dieselben Marken kennen; der Abgleich (Ticket 68) liest mit `readExchange`.
 *
 * Marken sind HTML-Kommentare allein am Zeilenanfang. Einträge stehen als Listenpunkt, Folgezeilen
 * mit zwei Leerzeichen eingerückt: Eine Marke im Text eines Eintrags steht so nie am Zeilenanfang.
 * Die Kennungen sind bedeutungsfrei; Überschriften dürfen außerhalb umbenannt werden.
 */
import { textDigest } from './base-context'

const EXCHANGE_FORMAT = 1
/** Der Ordner der Austauschfassungen in einer Arbeitskopie; die Datei heißt nach der ID des Stands. */
export const EXCHANGE_FOLDER = ['.minimap', 'contexts'] as const
export const exchangeFileName = (contextId: string): string => `${contextId}.md`

interface ExchangeEntry {
  id: string
  text: string
}
interface ExchangeSection {
  /** Die bedeutungsfreie Kennung aus `sectionExchangeId`. */
  id: string
  heading: string
  entries: ExchangeEntry[]
}
interface ExchangeDerived {
  id: string
  heading: string
  text: string
}
export interface ExchangeDocument {
  contextId: string
  revision: number
  title: string
  sections: ExchangeSection[]
  derived: ExchangeDerived[]
}

/** Die Kennung eines Abschnitts: eine Prüfsumme aus Stand und Schlüssel, ohne Namen und Art. */
export const sectionExchangeId = (contextId: string, section: string): string =>
  textDigest(`${contextId}\u0000${section}`)

const MARK = /^<!-- minimap:(exchange|section|entry|derived)(?:=([0-9a-zA-Z-]{1,64}))?((?: [a-z]+=[0-9a-zA-Z-]+)*) -->$/
const oneLine = (text: string): string => text.replace(/\s*\r?\n\s*/g, ' ').trim()
const mark = (kind: string, id: string) => `<!-- minimap:${kind}=${id} -->`

/** Ein Eintrag als Listenpunkt; leere Zeilen am Ende fallen weg, sie trennen nur. */
function entryLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\s+$/, '').split('\n')
  return lines.map((line, index) => (index === 0 ? `- ${line}` : line === '' ? '' : `  ${line}`))
}

/** Der Text der Datei; gleicher Inhalt ergibt denselben Text. */
export function writeExchange(doc: ExchangeDocument): string {
  const lines = [
    `<!-- minimap:exchange format=${EXCHANGE_FORMAT} context=${doc.contextId} revision=${doc.revision} -->`,
    `# ${oneLine(doc.title)}`
  ]
  for (const section of doc.sections) {
    lines.push('', mark('section', section.id), `## ${oneLine(section.heading)}`)
    for (const entry of section.entries) lines.push('', mark('entry', entry.id), ...entryLines(entry.text))
  }
  for (const item of doc.derived) {
    const quoted = item.text.replace(/\r\n/g, '\n').replace(/\s+$/, '').split('\n')
    lines.push('', mark('derived', item.id), `## ${oneLine(item.heading)}`, '', ...quoted.map((line) => `> ${line}`))
  }
  return lines.join('\n') + '\n'
}

interface ReadSection extends ExchangeSection {
  /** Text zwischen Überschrift und erstem Eintrag, etwa außerhalb ergänzt; Minimap schreibt keinen. */
  extra: string
}
export interface ReadExchange {
  format: number
  contextId: string
  revision: number
  title: string
  sections: ReadSection[]
  derived: ExchangeDerived[]
  /** Kennungen, die mehrfach vorkommen; dann entscheidet der Nutzer (D26). */
  duplicates: string[]
  /**
   * Inhalt ohne eigene Marke (Ticket 68): Text vor dem ersten Abschnitt außer dem Titel, ein Eintrag vor
   * jedem Abschnitt, Text zwischen Überschrift und erstem Eintrag, ein Listenpunkt oder eine Überschrift am
   * Zeilenanfang mitten in einem Eintrag. Er ließe sich keiner Kennung zuordnen; dann prüft der Nutzer.
   */
  unmarked: number
}
/** Warum eine Datei keine lesbare Austauschfassung ist: ohne Kopfzeile oder mit fremdem Format. */
type ExchangeProblem = { problem: 'no-header' | 'format' }

const BLOCK_KINDS = ['section', 'entry', 'derived'] as const

interface Block {
  kind: (typeof BLOCK_KINDS)[number]
  id: string
  lines: string[]
}

function headerOf(
  line: string | undefined
): Omit<ReadExchange, 'title' | 'sections' | 'derived' | 'duplicates' | 'unmarked'> | ExchangeProblem {
  const found = line === undefined ? null : MARK.exec(line)
  if (!found || found[1] !== 'exchange') return { problem: 'no-header' }
  const fields = Object.fromEntries(
    (found[3] ?? '')
      .trim()
      .split(' ')
      .map((pair): [string, string | undefined] => {
        const [name = '', value] = pair.split('=')
        return [name, value]
      })
  )
  const format = Number(fields['format'])
  const revision = Number(fields['revision'])
  if (format !== EXCHANGE_FORMAT || !fields['context'] || !Number.isSafeInteger(revision)) return { problem: 'format' }
  return { format, contextId: fields['context'], revision }
}

const trimBlank = (lines: string[]): string[] => {
  const copy = [...lines]
  while (copy.length && copy[0]?.trim() === '') copy.shift()
  while (copy.length && copy.at(-1)?.trim() === '') copy.pop()
  return copy
}
const unindent = (line: string, index: number) =>
  index === 0 ? line.replace(/^[-*] ?/, '') : line.startsWith('  ') ? line.slice(2) : line

/** Überschrift `## …` am Anfang eines Blocks und der Rest. */
function headed(lines: string[]): { heading: string; rest: string[] } {
  const body = trimBlank(lines)
  const first = body[0]
  return first?.startsWith('## ')
    ? { heading: first.slice(3).trim(), rest: body.slice(1) }
    : { heading: '', rest: body }
}

/** Listenpunkte und Überschriften am Zeilenanfang nach der ersten Zeile eines Eintrags: Inhalt ohne Marke. */
const UNMARKED_LINE = /^(?:[-*+] |#)/
const looseLines = (lines: readonly string[]): number =>
  trimBlank([...lines])
    .slice(1)
    .filter((line) => UNMARKED_LINE.test(line)).length

/** Die markierten Blöcke und die Zeilen davor (Titel und Unmarkiertes). */
function blocksOf(lines: readonly string[]) {
  const blocks: Block[] = []
  const lead: string[] = []
  for (const line of lines) {
    const found = MARK.exec(line)
    const kind = BLOCK_KINDS.find((item) => item === found?.[1])
    if (found && kind && found[2]) blocks.push({ kind, id: found[2], lines: [] })
    else (blocks.at(-1)?.lines ?? lead).push(line)
  }
  return { blocks, lead }
}

/** Kennungen, die mehr als ein Block trägt. */
function duplicatesOf(blocks: readonly Block[]): string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const block of blocks) {
    if (seen.has(block.id)) duplicates.add(block.id)
    seen.add(block.id)
  }
  return [...duplicates]
}

type Parsed = { sections: ReadSection[]; derived: ExchangeDerived[]; unmarked: number }

function addSection(parsed: Parsed, block: Block) {
  const { heading, rest } = headed(block.lines)
  const extra = trimBlank(rest).join('\n')
  if (extra) parsed.unmarked++
  parsed.sections.push({ id: block.id, heading, entries: [], extra })
}

function addEntry(parsed: Parsed, block: Block) {
  const entry = { id: block.id, text: trimBlank(block.lines).map(unindent).join('\n') }
  parsed.unmarked += looseLines(block.lines)
  const section = parsed.sections.at(-1)
  if (section) section.entries.push(entry)
  else parsed.unmarked++
}

function addDerived(parsed: Parsed, block: Block) {
  const { heading, rest } = headed(block.lines)
  const text = trimBlank(rest)
    .map((line) => line.replace(/^> ?/, ''))
    .join('\n')
  parsed.derived.push({ id: block.id, heading, text })
}

const ADD_BLOCK: Record<Block['kind'], (parsed: Parsed, block: Block) => void> = {
  section: addSection,
  entry: addEntry,
  derived: addDerived
}

/** Liest eine Austauschfassung; Zeilenenden `\r\n` gelten wie `\n`. */
export function readExchange(text: string): ReadExchange | ExchangeProblem {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const header = headerOf(lines[0])
  if ('problem' in header) return header
  const { blocks, lead } = blocksOf(lines.slice(1))
  const [titleLine, ...beforeSections] = trimBlank(lead)
  const parsed: Parsed = { sections: [], derived: [], unmarked: beforeSections.some((line) => line.trim()) ? 1 : 0 }
  for (const block of blocks) ADD_BLOCK[block.kind](parsed, block)
  const title = titleLine?.startsWith('# ') ? titleLine.slice(2).trim() : ''
  return { ...header, title, ...parsed, duplicates: duplicatesOf(blocks) }
}
