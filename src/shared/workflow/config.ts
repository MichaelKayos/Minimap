/** Die Workflow-Einstellungen je Umgebung: Standard, Prüfen und Ändern der Spalten. */
import * as v from 'valibot'
import type { Language } from '../i18n'
import { isRecord } from '../util/as-object'
import {
  columnColors,
  legacyColumnColors,
  triageStatuses,
  type ColumnColor,
  type LegacyColumnColor,
  type TriageStatus,
  type WorkflowColumn,
  type WorkflowConfig,
  type WorkflowEpic
} from './model'
import { requiredVariables } from '../template-variables/registry'
import { substitute } from '../template-variables/substitute'
import type { TemplateUseId } from '../template-variables/types'
import { relativePath } from './paths'
import { featureIdList } from './priority'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from './prompt'

const DEFAULT_ROOT = '.scratch'
export const MAX_COLUMNS = 12
export const MAX_COLUMN_TITLE = 40
export const MAX_PROMPT_TEMPLATE = 10_000
/** Epics (workflow-board/48, Entscheidung 17): Titel höchstens 80 Zeichen, die Beschreibung ein Satz. */
export const MAX_EPICS = 200
export const MAX_EPIC_TITLE = 80
export const MAX_EPIC_DESCRIPTION = 1_000
/** Der Ort der Worktrees (worktree-management/05), als Pfad. */
export const MAX_WORKTREE_LOCATION = 1_000

/** Die Spalten des Clickdummys. Die Namen kommen aus dem Katalog der Sprache. */
const defaultColumnIds = ['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'] as const
type DefaultColumnId = (typeof defaultColumnIds)[number]

const defaultColors: Record<DefaultColumnId, ColumnColor> = {
  inbox: 'slate',
  clarify: 'violet',
  ready: 'teal',
  build: 'orchid',
  verify: 'moss',
  closed: 'stone'
}

/** Welcher Stufen-Ton eine frühere Status-Farbe ersetzt, solange keine andere Spalte ihn trägt. */
const legacyReplacement: Record<LegacyColumnColor, ColumnColor> = { blue: 'teal', amber: 'orchid', green: 'moss' }

/**
 * Stellt Spalten mit einer Status-Farbe (Blau, Gelb, Grün) auf Stufen-Töne um:
 * auf den passenden Ton, wenn ihn noch keine Spalte trägt, sonst auf den
 * ersten freien in der Folge von `columnColors`. Sind alle vergeben, auf den
 * Ton nach dem zuletzt vergebenen. Unbekannte Farben werden `slate`.
 * Mehrmals angewandt ändert sich nichts mehr.
 */
export function migrateColumnColors(colors: readonly unknown[]): ColumnColor[] {
  const isStage = (color: unknown): color is ColumnColor => columnColors.some((one) => one === color)
  const isLegacy = (color: unknown): color is LegacyColumnColor => legacyColumnColors.some((one) => one === color)
  const used = new Set<ColumnColor>(colors.filter(isStage))
  let last = -1
  return colors.map((color) => {
    if (isStage(color)) return color
    if (!isLegacy(color)) return 'slate'
    const wanted = legacyReplacement[color]
    const next = !used.has(wanted)
      ? wanted
      : (columnColors.find((one) => !used.has(one)) ?? columnColors[(last + 1) % columnColors.length]!)
    used.add(next)
    last = columnColors.indexOf(next)
    return next
  })
}

const defaultMapping: Record<TriageStatus, DefaultColumnId> = {
  'needs-triage': 'inbox',
  'needs-info': 'clarify',
  'ready-for-agent': 'ready',
  'ready-for-human': 'verify',
  wontfix: 'inbox',
  claimed: 'build',
  resolved: 'closed'
}

export function defaultConfig(
  titles: Record<DefaultColumnId, string>,
  prompt: string,
  featurePrompt: string,
  boardPrompt: string
): WorkflowConfig {
  return {
    root: DEFAULT_ROOT,
    columns: defaultColumnIds.map((id) => ({ id, title: titles[id], color: defaultColors[id] })),
    mapping: { ...defaultMapping },
    fallback: 'inbox',
    sessionTarget: 'build',
    prompt,
    ticketSession: true,
    featureSession: true,
    featurePrompt,
    boardPrompt,
    epics: [],
    looseFeatures: [],
    worktreeDefault: false,
    worktreeLocation: ''
  }
}

/** Die Form einer Spalten-ID (und Epic-ID): Kleinbuchstaben, Ziffern, `-` und `_`, höchstens 40 Zeichen. */
export const COLUMN_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/

/** Eine Epic-ID wie eine Spalten-ID: Kleinbuchstaben, Ziffern, `-` und `_`, höchstens 40 Zeichen (Entscheidung 17). */
export const isEpicId = (id: unknown): id is string => typeof id === 'string' && COLUMN_ID.test(id)

type ConfigInput = Partial<Record<keyof WorkflowConfig, unknown>>

/** Die Zuordnung mit dem Wert, den `pick` je Status aus dem bisherigen Wert macht; ohne Umweg über Einträge. */
function mapStatuses(
  base: Record<TriageStatus, string>,
  pick: (status: TriageStatus, column: string) => string
): Record<TriageStatus, string> {
  const mapped = { ...base }
  for (const status of triageStatuses) mapped[status] = pick(status, base[status])
  return mapped
}

/** Eine Spalte aus der Datei: gültige ID; Titel und Farbe prüft erst `normalizeColumns`. */
const columnSchema = v.object({
  id: v.pipe(v.string(), v.regex(COLUMN_ID)),
  title: v.optional(v.fallback(v.string(), ''), ''),
  color: v.optional(v.unknown())
})

/** Die gültigen Spalten aus `raw`: eindeutige IDs, Namen gekürzt, alte Farben umgestellt. */
function normalizeColumns(raw: unknown): WorkflowColumn[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const parsed: { id: string; title: string; color: unknown }[] = []
  for (const entry of raw.slice(0, MAX_COLUMNS)) {
    const column = v.safeParse(columnSchema, entry)
    if (!column.success || seen.has(column.output.id)) continue
    const { id, title, color } = column.output
    seen.add(id)
    parsed.push({ id, title: title.trim() ? title.trim().slice(0, MAX_COLUMN_TITLE) : id, color })
  }
  const colors = migrateColumnColors(parsed.map(({ color }) => color))
  return parsed.map(({ id, title }, index) => ({ id, title, color: colors[index]! }))
}

/**
 * Ein Epic-Eintrag: ID und Titel müssen taugen (Entscheidung 17); eine zu lange Beschreibung wird gekürzt.
 * `features`: die Priorität seiner Features (workflow-board/60), ungültige Einträge fallen weg.
 */
const epicSchema = v.object({
  id: v.pipe(v.string(), v.regex(COLUMN_ID)),
  title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_EPIC_TITLE)),
  description: v.optional(
    v.fallback(
      v.pipe(
        v.string(),
        v.trim(),
        v.transform((text) => text.slice(0, MAX_EPIC_DESCRIPTION))
      ),
      ''
    ),
    ''
  ),
  features: v.optional(v.pipe(v.unknown(), v.transform(featureIdList)), [])
})

/** Ein Epic-Eintrag, wenn ID und Titel taugen. */
function epicOf(entry: unknown): WorkflowEpic | undefined {
  const epic = v.safeParse(epicSchema, entry)
  return epic.success ? epic.output : undefined
}

/**
 * Die gültigen Epics aus `raw` in ihrer Reihenfolge, höchstens `MAX_EPICS`.
 * Ein Eintrag fällt weg, wenn ID oder Titel nicht taugen oder die ID schon
 * vorkam; die übrigen bleiben.
 */
function normalizeEpics(raw: readonly unknown[]): WorkflowEpic[] {
  const byId = new Map<string, WorkflowEpic>()
  for (const epic of raw.map(epicOf)) if (epic && !byId.has(epic.id)) byId.set(epic.id, epic)
  return [...byId.values()].slice(0, MAX_EPICS)
}

/** Ein ausdrücklich leeres Ziel bleibt leer; ohne Angabe gilt die Vorgabe, wenn sie eine offene Spalte ist. */
function sessionTargetOf(value: unknown, otherwise: string, isOpen: (id: unknown) => id is string): string {
  if (isOpen(value)) return value
  return value === undefined && isOpen(otherwise) ? otherwise : ''
}

/** Auffangspalte, Zuordnung und Zielspalte, alle auf vorhandenen Spalten; die geschlossene ist nie Auffang- oder Zielspalte. */
function normalizeMapping(
  input: ConfigInput,
  usable: readonly WorkflowColumn[],
  fallback: WorkflowConfig
): Pick<WorkflowConfig, 'mapping' | 'fallback' | 'sessionTarget'> {
  const has = (id: unknown): id is string => typeof id === 'string' && usable.some((column) => column.id === id)
  const mappingInput = isRecord(input.mapping) ? input.mapping : {}
  const resolved = [mappingInput['resolved'], fallback.mapping.resolved].find(has) ?? usable.at(-1)!.id
  const isOpen = (id: unknown): id is string => has(id) && id !== resolved
  const openId = (id: unknown, otherwise: string): string =>
    [id, otherwise].find(isOpen) ?? usable.find((column) => column.id !== resolved)!.id
  const fallbackColumn = openId(input.fallback, fallback.fallback)
  const mapping = mapStatuses(fallback.mapping, (status, column) =>
    status === 'resolved' ? resolved : openId(mappingInput[status], has(column) ? column : fallbackColumn)
  )
  return {
    mapping,
    fallback: fallbackColumn,
    sessionTarget: sessionTargetOf(input.sessionTarget, fallback.sessionTarget, isOpen)
  }
}

/** Eine Vorlage, wenn sie nicht leer ist, auf `MAX_PROMPT_TEMPLATE` gekürzt; sonst die Vorgabe. */
function templateOf(value: unknown, otherwise: string): string {
  return typeof value === 'string' && value.trim() ? value.slice(0, MAX_PROMPT_TEMPLATE) : otherwise
}

const switchOf = (value: unknown, otherwise: boolean): boolean => (typeof value === 'boolean' ? value : otherwise)

/** Der Ort der Worktrees ohne Leerzeichen am Rand; zu lang oder kein Text: die Vorgabe. */
function locationOf(value: unknown, otherwise: string): string {
  if (typeof value !== 'string') return otherwise
  const trimmed = value.trim()
  return trimmed.length <= MAX_WORKTREE_LOCATION ? trimmed : otherwise
}

/**
 * Übernimmt aus gespeicherten oder geschickten Einstellungen, was gültig ist,
 * und ergänzt den Rest aus `fallback`. Zuordnungen zeigen danach immer auf
 * vorhandene Spalten; die geschlossene Spalte ist nie Auffang- oder Zielspalte.
 */
export function normalizeConfig(value: unknown, fallback: WorkflowConfig): WorkflowConfig {
  const input: ConfigInput = isRecord(value) ? value : {}
  const columns = normalizeColumns(input.columns)
  const usable = columns.length >= 2 ? columns : fallback.columns.map((column) => ({ ...column }))
  const root = typeof input.root === 'string' ? relativePath(input.root) : undefined
  return {
    root: root ?? fallback.root,
    columns: usable,
    ...normalizeMapping(input, usable, fallback),
    prompt: templateOf(input.prompt, fallback.prompt),
    ticketSession: switchOf(input.ticketSession, fallback.ticketSession),
    featureSession: switchOf(input.featureSession, fallback.featureSession),
    featurePrompt: templateOf(input.featurePrompt, fallback.featurePrompt),
    boardPrompt: templateOf(input.boardPrompt, fallback.boardPrompt),
    epics: Array.isArray(input.epics)
      ? normalizeEpics(input.epics)
      : fallback.epics.map((epic) => ({ ...epic, features: [...epic.features] })),
    looseFeatures: Array.isArray(input.looseFeatures)
      ? featureIdList(input.looseFeatures)
      : [...fallback.looseFeatures],
    worktreeDefault: switchOf(input.worktreeDefault, fallback.worktreeDefault),
    worktreeLocation: locationOf(input.worktreeLocation, fallback.worktreeLocation)
  }
}

/**
 * Alle Schlüssel, die die App in der Workflow-Konfiguration kennt, auch die,
 * die sie gerade nicht schreibt (`prompt` ohne Datei-Vorlagen weggelassen),
 * und `version` der Repo-Datei. Alles andere ist unbekannt und bleibt.
 */
const configKeys: Record<keyof WorkflowConfig | 'version', true> = {
  version: true,
  root: true,
  columns: true,
  mapping: true,
  fallback: true,
  sessionTarget: true,
  prompt: true,
  ticketSession: true,
  featureSession: true,
  featurePrompt: true,
  boardPrompt: true,
  epics: true,
  looseFeatures: true,
  worktreeDefault: true,
  worktreeLocation: true
}
const epicKeys: Record<keyof WorkflowEpic, true> = { id: true, title: true, description: true, features: true }
const knownConfigKeys: ReadonlySet<string> = new Set(Object.keys(configKeys))
const knownEpicKeys: ReadonlySet<string> = new Set(Object.keys(epicKeys))

/** Die Einträge von `previous`, deren Schlüssel nicht in `known` stehen, in ihrer Reihenfolge. */
const unknownEntries = (previous: unknown, known: ReadonlySet<string>): [string, unknown][] =>
  isRecord(previous) ? Object.entries(previous).filter(([key]) => !known.has(key)) : []

/**
 * Was geschrieben wird, mit den Schlüsseln aus dem bisherigen Stand
 * `previous`, die die App nicht kennt (workflow-board/48, Entscheidung 4):
 * auf oberster Ebene und in den Einträgen von `epics` (nach gleicher ID),
 * je hinter den bekannten, in ihrer bisherigen Reihenfolge. `written` gibt
 * die bekannten Schlüssel in ihrer Folge vor. Die unbekannten Schlüssel
 * reisen nicht durch die Oberfläche, sie kommen beim Schreiben aus der Datei.
 */
export function withUnknownKeys(written: Record<string, unknown>, previous: unknown): Record<string, unknown> {
  const previousEpics = isRecord(previous) && Array.isArray(previous['epics']) ? previous['epics'].filter(isRecord) : []
  const epicEntries = (epic: unknown): unknown => {
    if (!isRecord(epic)) return epic
    const before = previousEpics.find((one) => one['id'] === epic['id'])
    // `Object.fromEntries` legt auch einen Schlüssel `__proto__` als gewöhnlichen an.
    return Object.fromEntries([...Object.entries(epic), ...unknownEntries(before, knownEpicKeys)])
  }
  const known = Object.entries(written).map(([key, value]): [string, unknown] => [
    key,
    key === 'epics' && Array.isArray(value) ? value.map(epicEntries) : value
  ])
  return Object.fromEntries([...known, ...unknownEntries(previous, knownConfigKeys)])
}

/** Eine neue Spalten-ID, die weder eine Spalte noch ein `stage` eines Tickets schon trägt. */
export function newColumnId(config: WorkflowConfig, usedStages: readonly string[]): string {
  let suffix = 1
  const taken = (id: string): boolean => config.columns.some((column) => column.id === id) || usedStages.includes(id)
  while (taken(`stage-${suffix}`)) suffix++
  return `stage-${suffix}`
}

/**
 * Entfernt eine Spalte. Zuordnungen, die auf sie zeigten, gehen an die
 * Auffangspalte. Die geschlossene Spalte und die letzten zwei bleiben.
 */
export function removeColumn(config: WorkflowConfig, id: string): WorkflowConfig {
  if (id === config.mapping.resolved || config.columns.length <= 2) return config
  const columns = config.columns.filter((column) => column.id !== id)
  const fallback =
    config.fallback === id ? columns.find((column) => column.id !== config.mapping.resolved)!.id : config.fallback
  const mapping = mapStatuses(config.mapping, (_status, column) => (column === id ? fallback : column))
  return {
    ...config,
    columns,
    fallback,
    mapping,
    sessionTarget: config.sessionTarget === id ? '' : config.sessionTarget
  }
}

/** Verschiebt eine Spalte um `by` Plätze. */
export function moveColumn(config: WorkflowConfig, id: string, by: -1 | 1): WorkflowConfig {
  const index = config.columns.findIndex((column) => column.id === id)
  const other = index + by
  if (index < 0 || other < 0 || other >= config.columns.length) return config
  const columns = [...config.columns]
  ;[columns[index], columns[other]] = [columns[other]!, columns[index]!]
  return { ...config, columns }
}

/**
 * Wählt eine andere geschlossene Spalte. Was vorher auf die neue zeigte, zeigt
 * danach auf die bisherige geschlossene.
 */
export function changeResolvedColumn(config: WorkflowConfig, id: string): WorkflowConfig {
  const previous = config.mapping.resolved
  if (id === previous || !config.columns.some((column) => column.id === id)) return config
  const mapping = mapStatuses(config.mapping, (status, column) =>
    status === 'resolved' ? id : column === id ? previous : column
  )
  return {
    ...config,
    mapping,
    fallback: config.fallback === id ? previous : config.fallback,
    sessionTarget: config.sessionTarget === id ? '' : config.sessionTarget
  }
}

/** Die Vorgaben der drei Vorlagen, für „Vorgabe wiederherstellen“. */
type TemplateKey = 'prompt' | 'featurePrompt' | 'boardPrompt'

export function defaultTemplates(language: Language): Record<TemplateKey, string> {
  return {
    prompt: defaultPrompts[language],
    featurePrompt: defaultFeaturePrompts[language],
    boardPrompt: defaultBoardPrompts[language]
  }
}

/**
 * Wo die drei Vorlagen gelten. Ihre Pflichtplatzhalter stehen im Verzeichnis
 * der Variablen (`required` in `uses`). Fehlt `{{auftrag}}`, bekommt eine
 * Session keinen Auftrag nach Phase und Typ, also auch nicht „Triagiere, setze nicht um“.
 */
const templateUses: Record<TemplateKey, TemplateUseId> = {
  prompt: 'ticket-session',
  featurePrompt: 'feature-session',
  boardPrompt: 'board-session'
}

/**
 * Die Platzhalter, die in der Vorlage fehlen, als `{{name}}` in der Sprache
 * `language`. Einer gilt als vorhanden, wenn er in einer der Sprachen steht.
 */
export function missingPlaceholders(key: TemplateKey, template: string, language: Language): string[] {
  const used = new Set(substitute(template, templateUses[key], {}).used)
  return requiredVariables(templateUses[key])
    .filter((variable) => !used.has(variable.id))
    .map((variable) => `{{${variable.names[language]}}}`)
}
