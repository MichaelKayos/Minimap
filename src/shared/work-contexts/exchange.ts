/**
 * Export eines Arbeitsstands als Austauschfassung (M15, Ticket 67; D15, D17, D26, D27, D29, ADR 0030).
 * Reine Entscheidungen: was der Export je Abschnitt aufnehmen darf (zentrale Prüfung, Zweck `export`),
 * welche gewählten Teile in die Datei gehen, wie die Vorschau gegenüber der Datei aussieht und ob eine
 * vorhandene Datei überschrieben werden darf. Das Format steht in `exchange-format.ts`.
 *
 * Gemeinsame Basis (für den Abgleich, Ticket 68): Je Stand und Arbeitskopie merkt sich der Bestand die
 * zuletzt bestätigte Fassung (Revision, gewählte Abschnitte und Ableitungen, Prüfsumme des Texts,
 * Dateiversion), nie den Text. Vor dem Schreiben steht der Versuch als `pending` daneben; nach einem
 * ungewissen Ausgang entscheidet `baseState` vor jeder Wiederholung anhand der Datei.
 */
import * as v from 'valibot'
import { FILE_REASONS } from '../file-problem'
import { allowed, checkAccess, type AccessState } from './access'
import { textDigest } from './base-context'
import type { WorkContextEntry } from './entries'
import { agreedSchema, MANUAL_CAUSES } from './exchange-compare'
import { compareItemSchema } from './exchange-import'
import { sectionExchangeId, type ExchangeDocument, type ReadExchange } from './exchange-format'
import { idSchema, revisionSchema } from './model'
import type { SectionLayout } from './structure'

const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const sectionKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))
const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))
const version = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const EXCHANGE_LIMITS = { sections: 200, derivations: 50 } as const
const sectionKeys = v.pipe(v.array(sectionKey), v.maxLength(EXCHANGE_LIMITS.sections))
const derivationIds = v.pipe(v.array(idSchema), v.maxLength(EXCHANGE_LIMITS.derivations))

/** Was der Nutzer ausdrücklich wählt: Abschnitte und Ableitungen. Nichts sonst geht in die Datei. */
export const exchangeSelectionSchema = v.object({ sections: sectionKeys, derivations: derivationIds })
export type ExchangeSelection = v.InferOutput<typeof exchangeSelectionSchema>

/** Ein Abschnitt, den der Export heute aufnehmen darf, mit seinen Einträgen. */
const exchangeSectionSchema = v.object({
  section: sectionKey,
  kind: v.string(),
  name: v.optional(v.string()),
  entries: v.array(v.object({ id: idSchema, text: v.string() }))
})
type ExchangeSectionMaterial = v.InferOutput<typeof exchangeSectionSchema>

/** Warum ein Abschnitt nicht in den Export geht; sein Inhalt verlässt den Bestand nicht. */
const WITHHELD = ['private', 'not-exported'] as const
const withheldSchema = v.object({ section: sectionKey, cause: v.picklist(WITHHELD) })

/** Eine gemerkte Fassung: Revision, Auswahl und Prüfsumme des Texts; ohne Text. */
const exchangedSchema = v.object({
  revision: revisionSchema,
  sections: sectionKeys,
  derivations: derivationIds,
  digest,
  /** Je Eintrag die Prüfsumme des Texts in der Datei (Ticket 68); fehlt bei Fassungen aus Ticket 67. */
  agreed: v.optional(agreedSchema)
})
/** Die Dateiversion vor dem Versuch; `absent`: es gab keine Datei. */
const pendingSchema = v.object({ ...exchangedSchema.entries, previous: version })
export const exchangeRecordSchema = v.object({
  checkoutId: idSchema,
  base: v.optional(v.object({ ...exchangedSchema.entries, version })),
  pending: v.optional(pendingSchema),
  updated: stamp
})
export type ExchangeRecord = v.InferOutput<typeof exchangeRecordSchema>
export type ExchangeAttempt = v.InferOutput<typeof pendingSchema>

/** Was der Bestand für den Export liefert: zulässige Abschnitte, zurückgehaltene Schlüssel, die Basis. */
export const exchangeMaterialSchema = v.object({
  title: v.string(),
  revision: revisionSchema,
  sections: v.array(exchangeSectionSchema),
  withheld: v.array(withheldSchema),
  /** Leere Abschnitte, die der Export aufnehmen dürfte; der Abgleich (68) kennt so auch ihre Kennung. */
  empty: v.optional(v.array(sectionKey)),
  /** Einträge mit Zugangsdaten oder internen Pfaden (Ticket 67.2): nur Kennung, Abschnitt und Grund. */
  masked: v.optional(
    v.array(v.object({ id: idSchema, section: sectionKey, cause: v.picklist(['credential', 'internal-path']) }))
  ),
  record: v.optional(exchangeRecordSchema)
})
export type ExchangeMaterial = v.InferOutput<typeof exchangeMaterialSchema>

/**
 * Die Abschnitte, die der Export heute aufnehmen darf: je Abschnitt die zentrale Prüfung für den Nutzer
 * mit Zweck `export`. Ausblenden filtert nicht (D17). Leere Abschnitte entfallen; zurückgehaltene nennen
 * nur Schlüssel und Grund.
 */
export function admitForExport(
  entries: readonly WorkContextEntry[],
  layouts: readonly SectionLayout[],
  state: AccessState,
  at: number
): Pick<ExchangeMaterial, 'sections' | 'withheld' | 'empty'> {
  const filled = entries.filter((entry) => entry.text.trim())
  const laid = new Set(layouts.map((layout) => layout.section))
  const loose = [...new Set(filled.map((entry) => entry.section))].filter((key) => !laid.has(key))
  const order = [...layouts, ...loose.map((section) => ({ section, kind: 'custom', name: undefined }))]
  const sections: ExchangeSectionMaterial[] = []
  const withheld: v.InferOutput<typeof withheldSchema>[] = []
  const empty: string[] = []
  for (const layout of order) {
    const own = filled.filter((entry) => entry.section === layout.section)
    const decision = checkAccess({ recipient: { kind: 'user' }, purpose: 'export', at, section: layout.section, state })
    if (!own.length) {
      if (allowed(decision)) empty.push(layout.section)
      continue
    }
    if (!allowed(decision)) {
      withheld.push({ section: layout.section, cause: decision.cause === 'private' ? 'private' : 'not-exported' })
      continue
    }
    const items = own.map(({ id, text }) => ({ id, text }))
    sections.push({
      section: layout.section,
      kind: layout.kind,
      ...(layout.name && { name: layout.name }),
      entries: items
    })
  }
  return { sections, withheld, empty }
}

/** Eine gewählte Ableitung mit dem Text, den ihre Prüfung für den Export freigab. */
export interface ExportedDerivation {
  id: string
  heading: string
  text: string
}

/** Die Datei aus den gewählten zulässigen Abschnitten; `heading` nennt den Namen eines Abschnitts. */
export function exchangeDocument(
  contextId: string,
  material: Pick<ExchangeMaterial, 'title' | 'revision' | 'sections'>,
  selection: ExchangeSelection,
  derived: readonly ExportedDerivation[],
  heading: (section: ExchangeSectionMaterial) => string
): ExchangeDocument {
  const chosen = material.sections.filter((section) => selection.sections.includes(section.section))
  return {
    contextId,
    revision: material.revision,
    title: material.title,
    sections: chosen.map((section) => ({
      id: sectionExchangeId(contextId, section.section),
      heading: heading(section),
      entries: section.entries
    })),
    derived: derived.filter((item) => selection.derivations.includes(item.id))
  }
}

/** Was mit einer vorhandenen Datei geschehen darf, nach der gemerkten Basis und einem offenen Versuch. */
export type BaseState =
  | { kind: 'ready'; settle?: 'promote' | 'drop' }
  | { kind: 'protected'; cause: 'foreign' | 'changed' | 'uncertain' }

/**
 * Ein offener Versuch wird erst abgeglichen: Enthält die Datei den beabsichtigten Text, gilt er als
 * geschrieben (`promote`); ist sie unverändert, entfällt er (`drop`); sonst bleibt sie geschützt. Ohne
 * Versuch darf nur eine fehlende oder die zuletzt bestätigte Datei ersetzt werden; eine fremde oder
 * außerhalb geänderte bleibt bis zum Abgleich (Ticket 68) geschützt.
 */
export function baseState(
  record: ExchangeRecord | undefined,
  file: { text: string; version: string } | undefined
): BaseState {
  const pending = record?.pending
  if (pending) {
    if (file && textDigest(file.text) === pending.digest) return { kind: 'ready', settle: 'promote' }
    if ((file?.version ?? 'absent') === pending.previous) return { kind: 'ready', settle: 'drop' }
    return { kind: 'protected', cause: 'uncertain' }
  }
  if (!file || record?.base?.version === file.version) return { kind: 'ready' }
  // Gleicher Text unter neuer Version (etwa nach einem Checkout) ist kein fremder Stand.
  if (record?.base && textDigest(file.text) === record.base.digest) return { kind: 'ready' }
  return { kind: 'protected', cause: record?.base ? 'changed' : 'foreign' }
}

/** Was die Vorschau gegenüber der Datei je Teil zeigt; Kennungen stehen eingeklappt dabei. */
const ROW_CHANGES = ['added', 'changed', 'same', 'removed'] as const
const exchangeRowSchema = v.object({
  id: v.string(),
  part: v.picklist(['title', 'section', 'derived']),
  name: v.string(),
  change: v.picklist(ROW_CHANGES),
  /** Nur bei zulässigen Teilen; ein entfernter Teil zeigt nie Inhalt. */
  before: v.optional(v.array(v.string())),
  after: v.optional(v.array(v.string()))
})
export type ExchangeRow = v.InferOutput<typeof exchangeRowSchema>

const textsOf = (entries: readonly { text: string }[]) => entries.map((entry) => entry.text)
const same = (a: readonly string[], b: readonly string[]) => JSON.stringify(a) === JSON.stringify(b)
type Change = (typeof ROW_CHANGES)[number]
const changeOf = (before: readonly string[] | undefined, after: readonly string[]): Change =>
  before === undefined ? 'added' : same(before, after) ? 'same' : 'changed'

/**
 * Die Zeilen der Vorschau: neue Fassung gegen die Datei. Teile der Datei, die nicht mehr in die neue
 * Fassung gehen (Recht entzogen, nicht gewählt), erscheinen nur als Entfernung ohne Inhalt; ihren Namen
 * nennt `localName`, sonst bleibt er leer. Auch der Text der Datei geht so nur für zulässige Teile hinaus.
 */
export function exchangeRows(
  next: ExchangeDocument,
  file: ReadExchange | undefined,
  localName: (id: string) => string | undefined
): ExchangeRow[] {
  const rows: ExchangeRow[] = []
  if (file?.title !== next.title)
    rows.push({ id: '', part: 'title', name: next.title, change: file ? 'changed' : 'added', after: [next.title] })
  const before = new Map(file?.sections.map((section) => [section.id, textsOf(section.entries)]))
  for (const section of next.sections) {
    const after = textsOf(section.entries)
    const old = before.get(section.id)
    const change = changeOf(old, after)
    rows.push({ id: section.id, part: 'section', name: section.heading, change, ...(old && { before: old }), after })
  }
  const derived = new Map(file?.derived.map((item) => [item.id, [item.text]]))
  for (const item of next.derived) {
    const old = derived.get(item.id)
    rows.push({
      id: item.id,
      part: 'derived',
      name: item.heading,
      change: changeOf(old, [item.text]),
      ...(old && { before: old }),
      after: [item.text]
    })
  }
  const kept = new Set([...next.sections, ...next.derived].map((item) => item.id))
  const gone = (id: string, part: 'section' | 'derived'): ExchangeRow => ({
    id,
    part,
    name: localName(id) ?? '',
    change: 'removed'
  })
  for (const section of file?.sections ?? []) if (!kept.has(section.id)) rows.push(gone(section.id, 'section'))
  for (const item of file?.derived ?? []) if (!kept.has(item.id)) rows.push(gone(item.id, 'derived'))
  return rows
}

/**
 * Was die Vorschau bindet und die Bestätigung unverändert zurückgibt: lokale Revision, Prüfsumme des
 * Texts, Dateiversion oder `absent` und eine Prüfsumme des aufgelösten Ziels. Weicht beim Schreiben ein
 * Teil ab, bricht der Versuch ab; Text und Pfad schickt die Oberfläche nie.
 */
export const exchangeExpectSchema = v.object({ revision: revisionSchema, digest, file: version, target: digest })
export type ExchangeExpect = v.InferOutput<typeof exchangeExpectSchema>

/**
 * `new` keine Datei, `update` Unterschiede, `same` gleicher Text, `protected` geschützt, `reconcile` außerhalb
 * geändert: erst je Änderung der Datei entscheiden (Ticket 68).
 */
const PREVIEW_STATES = ['new', 'update', 'same', 'protected', 'reconcile'] as const
export const exchangePreviewSchema = v.object({
  /** Relativ zur Arbeitskopie, mit `/`. */
  path: v.string(),
  checkoutId: idSchema,
  state: v.picklist(PREVIEW_STATES),
  /** `link`: das Ziel ist ein Verweis; Minimap schreibt nie über einen Verweis. */
  cause: v.optional(v.picklist(['foreign', 'changed', 'uncertain', 'link'])),
  rows: v.array(exchangeRowSchema),
  /** Zahl der zurückgehaltenen Abschnitte je Grund; ohne Namen und Inhalt. */
  withheld: v.object({
    private: v.number(),
    notExported: v.number(),
    /** Einträge mit Zugangsdaten oder internen Pfaden (Ticket 67.2), nur gezählt. */
    credential: v.optional(v.number()),
    internalPath: v.optional(v.number())
  }),
  /** Die zulässigen Abschnitte zur Wahl, mit Namen. */
  choices: v.array(v.object({ section: sectionKey, name: v.string(), entries: v.number() })),
  /** Gewählte Ableitungen, die ihre Prüfung für den Export nicht freigibt. */
  refused: v.array(v.object({ id: idSchema, cause: v.string() })),
  /** Ticket 68: Teile, die die Datei seit der Basis änderte; jeder braucht eine Entscheidung. */
  reconcile: v.optional(v.array(compareItemSchema)),
  /** Ticket 68: Warum die Datei erst von Hand zu prüfen ist. */
  manual: v.optional(v.picklist(MANUAL_CAUSES)),
  /** Ticket 68: Abschnitte der Datei, die inzwischen zurückgehalten sind; ihre Entfernung gesondert bestätigen. */
  withdrawn: v.optional(v.number()),
  expect: exchangeExpectSchema
})
export type ExchangePreview = v.InferOutput<typeof exchangePreviewSchema>

/** Warum ein bestätigter Schreibversuch abbrach: Ziel, Datei, Inhalt oder Rechte, oder geschützte Datei. */
const EXCHANGE_STOPS = ['target', 'file', 'content', 'protected', 'undecided', 'withdraw'] as const
export type ExchangeStop = (typeof EXCHANGE_STOPS)[number]

/**
 * Der Ausgang eines bestätigten Schreibversuchs. `uncertain`: Ob die Datei den Text enthält, ist offen;
 * die nächste Vorschau gleicht sie vor jeder Wiederholung ab. `failed`: nicht geschrieben, mit Grund.
 */
export const exchangeOutcomeSchema = v.variant('kind', [
  v.object({ kind: v.literal('written'), revision: revisionSchema, path: v.string() }),
  v.object({ kind: v.literal('stopped'), cause: v.picklist(EXCHANGE_STOPS) }),
  v.object({ kind: v.literal('uncertain') }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(FILE_REASONS) })
])
export type ExchangeOutcome = v.InferOutput<typeof exchangeOutcomeSchema>
