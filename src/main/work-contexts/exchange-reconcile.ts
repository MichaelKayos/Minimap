/**
 * Die drei Fassungen für den Abgleich einer Austauschfassung lesen (M15, Ticket 68; D27, ADR 0030): die
 * lokal für den Export freigegebenen Inhalte, die Datei und die letzte bestätigte gemeinsame Fassung. Die
 * Basis kennt der Bestand nur als Prüfsummen; ihren Text liest der Dienst aus ihrer Revision, gefiltert nach
 * den heutigen Rechten. Fassungen aus Ticket 67 ohne Prüfsummen erhalten sie aus dieser Revision.
 *
 * Ein offener Versuch, dessen Text in der Datei steht, ist der eigene Export: Er gilt als Basis, damit er
 * nicht als fremde Änderung erscheint.
 */
import { messages } from '../../shared/i18n/current'
import { textDigest } from '../../shared/work-contexts/base-context'
import type {
  BaseState,
  ExchangeMaterial,
  ExchangePreview,
  ExchangeRecord,
  ExchangeStop
} from '../../shared/work-contexts/exchange'
import {
  agreedOf,
  compareExchange,
  decideExport,
  normalize,
  type CompareItem,
  type ExchangeComparison,
  type ExchangeDecision
} from '../../shared/work-contexts/exchange-compare'
import {
  readExchange,
  sectionExchangeId,
  writeExchange,
  type ExchangeDocument
} from '../../shared/work-contexts/exchange-format'
import type { CompareRow } from '../../shared/work-contexts/exchange-import'
import type { TextVersion } from '../ports/environment-files'
import type { AccessScope } from '../ports/work-context-access'
import type { WorkContextStore } from '../ports/work-context-store'
import type { Refusal, Target } from './exchange-target'

type Base = Pick<NonNullable<ExchangeRecord['base']>, 'revision' | 'sections' | 'agreed'>

/** Die Basis für den Vergleich: ein angekommener eigener Versuch, sonst die zuletzt bestätigte Fassung. */
export function baseFor(record: ExchangeRecord | undefined, file: TextVersion): Base | undefined {
  if (record?.pending && textDigest(file.text) === record.pending.digest) return record.pending
  return record?.base
}

interface Where {
  projectId: string
  id: string
}

/** Die Texte der Basis aus ihrer Revision, nur aus Abschnitten, die damals in der Datei standen. */
async function baseTexts(store: WorkContextStore, where: Where, base: Base, scope: () => AccessScope) {
  const read = await store.revision(where.projectId, where.id, base.revision, scope())
  if (!('value' in read)) return undefined
  const kept = read.value.entries.filter((entry) => base.sections.includes(entry.section))
  const bySection = new Map<string, { id: string; text: string }[]>()
  for (const entry of kept) bySection.set(entry.section, [...(bySection.get(entry.section) ?? []), entry])
  const sections = [...bySection].map(([section, entries]) => ({ section, entries }))
  return normalize(where.id, read.value.title, sections)
}

/**
 * Vergleicht Basis, lokale Fassung und Datei. Eine unlesbare Datei oder ein fremdes Format verlangt eine
 * manuelle Prüfung; Inhalte zurückgehaltener Abschnitte verlassen diese Funktion nicht.
 */
export async function reconcileOf(
  store: WorkContextStore,
  where: Where,
  material: ExchangeMaterial,
  file: TextVersion,
  at: () => number
): Promise<ExchangeComparison | Refusal> {
  const parsed = readExchange(file.text)
  if ('problem' in parsed) return { manual: 'format' }
  const scope = (): AccessScope => ({ recipient: { kind: 'user' }, at: at() })
  const current = await store.read(where.projectId, where.id, scope())
  if (!('value' in current)) return current
  const withheldKeys = material.withheld.map((item) => item.section)
  const withheldIds = current.value.entries.filter((entry) => withheldKeys.includes(entry.section)).map((e) => e.id)
  // Ausgeschlossene Einträge (Ticket 67.2) behandelt der Vergleich wie zurückgehaltene: nie als Löschung.
  withheldIds.push(...(material.masked ?? []).map((item) => item.id))
  const base = baseFor(material.record, file)
  const texts = base && (await baseTexts(store, where, base, scope))
  const agreed = base?.agreed ?? (texts && agreedOf(texts))
  return compareExchange({
    contextId: where.id,
    local: normalize(where.id, material.title, material.sections),
    admitted: [...material.sections.map((section) => section.section), ...(material.empty ?? [])],
    withheld: { sections: withheldKeys, entries: new Set(withheldIds) },
    agreed,
    baseTexts:
      texts && new Map([['title', texts.title], ...[...texts.entries].map(([id, entry]) => [id, entry.text] as const)]),
    file: parsed
  })
}

/** Die Überschrift eines Abschnitts in der Datei: eigener Name, sonst der Name seiner Art. */
export function sectionHeading(section: Pick<ExchangeMaterial['sections'][number], 'name' | 'kind' | 'section'>) {
  const words = messages().workContextStructure
  const kinds: Record<string, string> = words.kinds
  return section.name ?? kinds[section.kind] ?? kinds[section.section] ?? words.structure.own
}

/** Die Zeilen mit dem Namen ihres lokalen Abschnitts; zurückgehaltene Inhalte kommen nicht vor. */
export function namedRows(items: readonly CompareItem[], material: ExchangeMaterial): CompareRow[] {
  const names = new Map(material.sections.map((section) => [section.section, sectionHeading(section)]))
  return items.map((item) => ({
    ...item,
    name: names.get(item.section) ?? sectionHeading({ section: item.section, kind: 'custom' })
  }))
}

interface ExportSide {
  material: ExchangeMaterial
  file: TextVersion | undefined
  base: BaseState
  key: Target['key']
}

/** Wie viele Abschnitte der Datei inzwischen zurückgehalten sind; ihre Entfernung bestätigt der Nutzer gesondert. */
function withdrawnIn(id: string, material: ExchangeMaterial, file: TextVersion | undefined): number {
  const parsed = file && readExchange(file.text)
  if (!parsed || 'problem' in parsed) return 0
  const withheld = new Set(material.withheld.map((item) => sectionExchangeId(id, item.section)))
  return parsed.sections.filter((section) => withheld.has(section.id)).length
}

/**
 * Der Abgleich vor einem Export (Ticket 68): Ist die Datei seit der Basis außerhalb geändert oder fremd,
 * vergleicht der Dienst die drei Fassungen; jede Änderung der Datei braucht dann eine Entscheidung.
 */
export async function reconcileExport(
  store: WorkContextStore,
  where: Where,
  { material, file, base, key }: ExportSide,
  at: () => number
): Promise<{ preview: Partial<ExchangePreview>; items: CompareItem[] } | Refusal> {
  const withdrawn = withdrawnIn(where.id, material, file)
  const plain = { preview: withdrawn ? { withdrawn } : {}, items: [] }
  if (base.kind !== 'protected' || key.kind === 'link' || !file) return plain
  const result = await reconcileOf(store, where, material, file, at)
  if ('reason' in result) return result
  if ('manual' in result) return { ...plain, preview: { ...plain.preview, manual: result.manual } }
  const reconcile = namedRows(result.items, material)
  return { preview: { ...plain.preview, state: 'reconcile', reconcile }, items: result.items }
}

interface DecidedInput {
  preview: ExchangePreview
  text: string
  base: BaseState
  doc: ExchangeDocument
  file: TextVersion | undefined
  items: readonly CompareItem[]
}

/**
 * Der Text, den der Export schreibt: unverändert, oder nach dem Abgleich mit den Entscheidungen.
 * `sections` nennt die Kennungen der Abschnitte, die danach in der Datei stehen, auch behaltene.
 */
export function decidedWrite(
  computed: DecidedInput,
  decisions: readonly ExchangeDecision[]
): { text: string; base: BaseState; sections: string[] } | { stop: ExchangeStop } {
  const { base, preview } = computed
  const sections = computed.doc.sections.map((section) => section.id)
  if (base.kind !== 'protected') return { text: computed.text, base, sections }
  const parsed = computed.file && readExchange(computed.file.text)
  if (preview.state !== 'reconcile' || !parsed || 'problem' in parsed) return { stop: 'protected' }
  const decided = decideExport(computed.doc, computed.items, decisions, parsed)
  if (!decided) return { stop: 'undecided' }
  // Ein ungewisser früherer Versuch ist mit diesem Abgleich erledigt; er wird verworfen.
  const ready: BaseState = base.cause === 'uncertain' ? { kind: 'ready', settle: 'drop' } : { kind: 'ready' }
  return { text: writeExchange(decided), base: ready, sections: decided.sections.map((section) => section.id) }
}
