/**
 * Abgleich der Austauschfassung in beide Richtungen (M15, Ticket 68; D04, D15, D23, D26, D27, D44, ADR 0030).
 * Rein: Drei Fassungen je Kennung vergleichen, die letzte bestätigte gemeinsame Fassung (Basis), die lokal
 * für den Export freigegebenen Inhalte und die Datei. Die Basis kennt der Bestand nur als Prüfsummen je
 * Eintrag (`agreed`), nie als Text; ihren Text zeigt der Vergleich nur, wenn die Revision ihn noch hat.
 *
 * - Zugeordnet wird allein über die Kennungen. Umbenannte Überschriften und verschobene Einträge bleiben
 *   dieselben; ein Eintrag behält seinen lokalen Abschnitt, auch wenn die Datei ihn anderswo führt.
 * - Fremder Stand, doppelte, fehlende oder unbekannte Kennungen verlangen eine manuelle Prüfung: Dann
 *   gibt es keinen Abgleich und nichts wird überschrieben.
 * - Einträge zurückgehaltener Abschnitte (privat, ohne Exportfreigabe) berührt die Datei nie; sie zählen
 *   nur als übergangen, ohne Inhalt.
 * - Ohne Basis gibt es keine Richtung: Jeder Unterschied verlangt eine Entscheidung, nichts gilt als gelöscht.
 */
import * as v from 'valibot'
import { textDigest } from './base-context'
import type { EntryChange } from './entries'
import {
  readExchange,
  sectionExchangeId,
  writeExchange,
  type ExchangeDocument,
  type ReadExchange
} from './exchange-format'

const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))
const uuid = v.pipe(v.string(), v.uuid())
const AGREED_LIMIT = 2_000

/** Die bestätigte gemeinsame Fassung als Prüfsummen: Titel und je Eintrag der Text in der Datei. */
export const agreedSchema = v.object({
  title: digest,
  entries: v.pipe(
    v.record(uuid, digest),
    v.check((entries) => Object.keys(entries).length <= AGREED_LIMIT)
  )
})
export type Agreed = v.InferOutput<typeof agreedSchema>

/** Warum ohne manuelle Prüfung kein Abgleich möglich ist. */
export const MANUAL_CAUSES = ['format', 'other-context', 'duplicate', 'unmarked', 'unknown'] as const
type ManualCause = (typeof MANUAL_CAUSES)[number]

/** Was die Datei gegenüber der Basis an einem Teil tat; `conflict`: beide Seiten oder ohne Basis. */
export const COMPARE_CHANGES = ['added', 'changed', 'removed', 'conflict'] as const

/** Ein Teil mit Unterschied; `null` heißt: auf dieser Seite nicht vorhanden. */
export interface CompareItem {
  /** Die Kennung des Eintrags, beim Titel `title`. */
  key: string
  part: 'title' | 'entry'
  /** Der lokale Abschnitt; beim Titel leer. */
  section: string
  change: (typeof COMPARE_CHANGES)[number]
  /** Text der Basis; `undefined`, wenn er unbekannt oder nicht mehr vorhanden ist. */
  base?: string | null | undefined
  local: string | null
  file: string | null
}

export type ExchangeComparison = { manual: ManualCause } | { items: CompareItem[]; ignored: number; agreed: Agreed }

/** Eine geglättete Fassung: Titel und je Eintrag Abschnitt und Text. */
interface Normalized {
  title: string
  entries: ReadonlyMap<string, { section: string; text: string }>
}

interface Section {
  section: string
  entries: readonly { id: string; text: string }[]
}

/**
 * Schreibt die Abschnitte als Austauschfassung und liest sie wieder: Beide Seiten sind dann gleich geglättet
 * (Leerraum am Ende, Zeilenenden), so wie die Datei sie zeigt.
 */
export function normalize(contextId: string, title: string, sections: readonly Section[]): Normalized {
  const doc: ExchangeDocument = {
    contextId,
    revision: 1,
    title,
    sections: sections.map((section) => ({
      id: sectionExchangeId(contextId, section.section),
      heading: section.section,
      entries: section.entries.map(({ id, text }) => ({ id, text }))
    })),
    derived: []
  }
  const read = readExchange(writeExchange(doc))
  const keys = new Map(sections.map((section) => [sectionExchangeId(contextId, section.section), section.section]))
  const entries = new Map<string, { section: string; text: string }>()
  if ('problem' in read) return { title, entries }
  for (const section of read.sections)
    for (const entry of section.entries)
      entries.set(entry.id, { section: keys.get(section.id) ?? '', text: entry.text })
  return { title: read.title, entries }
}

/** Die Prüfsummen einer geglätteten Fassung; so merkt sich der Bestand die neue Basis. */
export function agreedOf(version: Normalized): Agreed {
  const entries: Record<string, string> = {}
  for (const [id, entry] of version.entries) entries[id] = textDigest(entry.text)
  return { title: textDigest(version.title), entries }
}

/** Die Prüfsummen eines geschriebenen Texts; so wird ein Export zur neuen Basis. */
export function agreedOfText(text: string): Agreed | undefined {
  const read = readExchange(text)
  if ('problem' in read) return undefined
  const entries = new Map<string, { section: string; text: string }>()
  for (const section of read.sections)
    for (const entry of section.entries) entries.set(entry.id, { section: '', text: entry.text })
  return agreedOf({ title: read.title, entries })
}

export interface CompareInput {
  contextId: string
  /** Lokal, nur die Abschnitte, die der Export heute aufnehmen darf, geglättet. */
  local: Normalized
  /** Abschnitte, die der Export heute aufnehmen darf, auch leere. */
  admitted: readonly string[]
  /** Zurückgehaltene Abschnitte und die IDs ihrer Einträge; die Datei berührt sie nicht. */
  withheld: { sections: readonly string[]; entries: ReadonlySet<string> }
  /** Die Basis als Prüfsummen; fehlt sie, gibt es keine Richtung. */
  agreed?: Agreed | undefined
  /** Texte der Basis aus ihrer Revision, nur zur Anzeige. */
  baseTexts?: ReadonlyMap<string, string> | undefined
  file: ReadExchange
}

const digestOf = (text: string | null) => (text === null ? undefined : textDigest(text))

/** Der Dreiwegevergleich eines Teils; `undefined`: kein Unterschied, den die Datei brachte. */
function threeWay(
  local: string | null,
  file: string | null,
  agreed: string | undefined,
  known: boolean
): CompareItem['change'] | undefined {
  if (local === file) return undefined
  if (!known) return file === null ? undefined : 'conflict'
  const fileChanged = digestOf(file) !== agreed
  if (!fileChanged) return undefined
  if (digestOf(local) === agreed) return local === null ? 'added' : file === null ? 'removed' : 'changed'
  return 'conflict'
}

/** Die Einträge der Datei je Kennung, ohne zurückgehaltene; sonst der Grund der manuellen Prüfung. */
type FileEntry = { section: string; text: string }

function fileEntries(input: CompareInput): { entries: Map<string, FileEntry>; ignored: number } | ManualCause {
  const { contextId, file, withheld } = input
  const keys = new Map([...input.admitted, ...withheld.sections].map((key) => [sectionExchangeId(contextId, key), key]))
  const entries = new Map<string, FileEntry>()
  let ignored = 0
  for (const section of file.sections) {
    const key = keys.get(section.id)
    if (!key) return 'unknown'
    for (const entry of section.entries) {
      if (!v.is(uuid, entry.id)) return 'unknown'
      const local = input.local.entries.get(entry.id)
      // Ein Eintrag eines zurückgehaltenen Abschnitts, auch ein neuer dort, bleibt unberührt.
      if (withheld.entries.has(entry.id) || (!local && withheld.sections.includes(key))) {
        ignored++
        continue
      }
      entries.set(entry.id, { section: local?.section ?? key, text: entry.text })
    }
  }
  return { entries, ignored }
}

/** Warum sich eine Datei nur von Hand abgleichen lässt; `undefined`, wenn sie vergleichbar ist. */
function fileProblem({ file, contextId }: CompareInput): ManualCause | undefined {
  if (file.contextId !== contextId) return 'other-context'
  if (file.duplicates.length) return 'duplicate'
  return file.unmarked ? 'unmarked' : undefined
}

/** Der Text der Basis zu einer Prüfsumme: `null` ohne Eintrag in der Basis, `undefined`, wenn unbekannt. */
function baseTextOf(input: CompareInput, key: string, digestValue: string | undefined): string | null | undefined {
  if (input.agreed === undefined) return undefined
  if (digestValue === undefined) return null
  const text = input.baseTexts?.get(key)
  return text !== undefined && textDigest(text) === digestValue ? text : undefined
}

function titleItem(input: CompareInput): CompareItem | undefined {
  const { local, file, agreed } = input
  const change = threeWay(local.title, file.title, agreed?.title, agreed !== undefined)
  if (!change) return undefined
  const base = baseTextOf(input, 'title', agreed?.title)
  return { key: 'title', part: 'title', section: '', change, base, local: local.title, file: file.title }
}

function entryItem(input: CompareInput, id: string, theirs: FileEntry | undefined): CompareItem | undefined {
  const mine = input.local.entries.get(id)
  const agreedText = input.agreed?.entries[id]
  const sides = { local: mine?.text ?? null, file: theirs?.text ?? null }
  const change = threeWay(sides.local, sides.file, agreedText, input.agreed !== undefined)
  if (!change) return undefined
  const section = mine?.section ?? theirs?.section ?? ''
  return { key: id, part: 'entry', section, change, base: baseTextOf(input, id, agreedText), ...sides }
}

/** Vergleicht Basis, lokale Fassung und Datei je Kennung. */
export function compareExchange(input: CompareInput): ExchangeComparison {
  const problem = fileProblem(input)
  if (problem) return { manual: problem }
  const found = fileEntries(input)
  if (typeof found === 'string') return { manual: found }
  const title = titleItem(input)
  const ids = new Set([...input.local.entries.keys(), ...found.entries.keys()])
  const entries = [...ids].flatMap((id) => entryItem(input, id, found.entries.get(id)) ?? [])
  const agreedNow = agreedOf({ title: input.file.title, entries: found.entries })
  return { items: title ? [title, ...entries] : entries, ignored: found.ignored, agreed: agreedNow }
}

/** Die Wahl je Teil: lokale Fassung, Dateifassung oder eine Kombination mit eigenem Text. */
const exchangeDecisionSchema = v.union([
  v.object({ key: v.pipe(v.string(), v.maxLength(64)), choice: v.picklist(['local', 'file']) }),
  v.object({
    key: v.pipe(v.string(), v.maxLength(64)),
    choice: v.literal('combined'),
    text: v.pipe(v.string(), v.maxLength(1_000_000))
  })
])
export type ExchangeDecision = v.InferOutput<typeof exchangeDecisionSchema>
export const exchangeDecisionsSchema = v.pipe(v.array(exchangeDecisionSchema), v.maxLength(AGREED_LIMIT + 1))

export type Direction = 'import' | 'export'

/** Ob ein Teil eine Entscheidung braucht: beim Import nur Konflikte, beim Export jede Änderung der Datei. */
export const needsDecision = (item: CompareItem, direction: Direction): boolean =>
  direction === 'export' || item.change === 'conflict'

/** Das Ergebnis eines Teils; `undefined`: Entscheidung fehlt oder Kombination ist leer. */
function resultOf(
  item: CompareItem,
  decisions: readonly ExchangeDecision[],
  direction: Direction
): { text: string | null } | undefined {
  const own = direction === 'import' ? item.file : item.local
  if (!needsDecision(item, direction)) return { text: own }
  const decision = decisions.find((entry) => entry.key === item.key)
  if (!decision) return undefined
  if (decision.choice === 'combined') return decision.text.trim() ? { text: decision.text } : undefined
  return { text: decision.choice === 'local' ? item.local : item.file }
}

/** Wie viele Teile noch eine Entscheidung brauchen; erst bei null lässt sich bestätigen. */
export const openDecisions = (
  items: readonly CompareItem[],
  decisions: readonly ExchangeDecision[],
  direction: Direction
): number => items.filter((item) => !resultOf(item, decisions, direction)).length

/**
 * Die Änderungen eines bestätigten Imports für den normalen Weg (`update`, D23): je Eintrag gegen die
 * Revision, die die Vorschau zeigte. Ein neuer Eintrag aus der Datei erhält eine eigene ID, nie die der Datei.
 * `undefined`, solange eine Entscheidung fehlt.
 */
export function importChanges(
  items: readonly CompareItem[],
  decisions: readonly ExchangeDecision[],
  revision: number,
  newId: () => string
): { changes: EntryChange[]; title?: string } | undefined {
  if (openDecisions(items, decisions, 'import')) return undefined
  const changes: EntryChange[] = []
  let title: string | undefined
  for (const item of items) {
    const text = resultOf(item, decisions, 'import')?.text ?? null
    if (text === item.local) continue
    if (item.part === 'title') {
      // Ein leerer Titel aus der Datei ersetzt den lokalen nicht.
      if (text?.trim()) title = text
    } else if (item.local === null && text !== null)
      changes.push({ kind: 'add', entry: { id: newId(), section: item.section, text } })
    else if (text === null) changes.push({ kind: 'remove', id: item.key, base: revision })
    else changes.push({ kind: 'edit', id: item.key, text, base: revision })
  }
  return { changes, ...(title !== undefined && { title }) }
}

/** Der Abschnitt der Datei, der einen Eintrag führt; `undefined`, wenn die Datei ihn nicht hat. */
const fileSectionOf = (file: Pick<ReadExchange, 'sections'>, key: string) =>
  file.sections.find((section) => section.entries.some((entry) => entry.id === key))

/**
 * Die Datei eines bestätigten Exports mit Entscheidungen: Gewählte Dateifassungen und Kombinationen
 * ersetzen die lokale Fassung nur in der Datei. Steht ein entschiedener Eintrag in einem nicht gewählten
 * Abschnitt, bleibt er mit der Überschrift der Datei in ihr, sobald die Wahl nicht die lokale Fassung ist:
 * Eine gewählte Fassung der Datei verschwindet nie aus ihr. Lokaler Text nicht gewählter Abschnitte geht
 * nie hinaus. `undefined`, solange eine Entscheidung fehlt.
 */
export function decideExport(
  doc: ExchangeDocument,
  items: readonly CompareItem[],
  decisions: readonly ExchangeDecision[],
  file: Pick<ReadExchange, 'sections'>
): ExchangeDocument | undefined {
  if (openDecisions(items, decisions, 'export')) return undefined
  let title = doc.title
  const sections = doc.sections.map((section) => ({ ...section, entries: [...section.entries] }))
  for (const item of items) {
    const text = resultOf(item, decisions, 'export')?.text ?? null
    if (text === item.local) continue
    if (item.part === 'title') title = text ?? title
    else applyEntry({ sections, file, contextId: doc.contextId }, item.key, item.section, text)
  }
  return { ...doc, title, sections }
}

type ExportSections = { id: string; heading: string; entries: { id: string; text: string }[] }[]

/** Setzt, ersetzt oder entfernt einen entschiedenen Eintrag in den Abschnitten der neuen Datei. */
function applyEntry(
  target: { sections: ExportSections; file: Pick<ReadExchange, 'sections'>; contextId: string },
  key: string,
  localSection: string,
  text: string | null
) {
  const { sections, file, contextId } = target
  const section = sections.find((one) => one.id === sectionExchangeId(contextId, localSection))
  if (!section) {
    if (text !== null) keepFromFile(sections, file, key, text)
    return
  }
  const at = section.entries.findIndex((entry) => entry.id === key)
  if (text === null) {
    if (at >= 0) section.entries.splice(at, 1)
  } else if (at >= 0) section.entries[at] = { id: key, text }
  else section.entries.push({ id: key, text })
}

/** Ein entschiedener Eintrag eines nicht gewählten Abschnitts bleibt im Abschnitt, der ihn in der Datei führt. */
function keepFromFile(sections: ExportSections, file: Pick<ReadExchange, 'sections'>, key: string, text: string) {
  const origin = fileSectionOf(file, key)
  if (!origin) return
  let section = sections.find((one) => one.id === origin.id)
  if (!section) {
    section = { id: origin.id, heading: origin.heading, entries: [] }
    sections.push(section)
  }
  section.entries.push({ id: key, text })
}
