/** Die Workflow-Einstellungen je Umgebung: Standard, Prüfen und Ändern der Spalten. */
import type { Language } from '../i18n'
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
import { relativePath } from './paths'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from './prompt'

const DEFAULT_ROOT = '.scratch'
export const MAX_COLUMNS = 12
export const MAX_COLUMN_TITLE = 40
export const MAX_PROMPT_TEMPLATE = 10_000
/** Epics (workflow-board/48, Entscheidung 17): Titel höchstens 80 Zeichen, die Beschreibung ein Satz. */
export const MAX_EPICS = 200
export const MAX_EPIC_TITLE = 80
export const MAX_EPIC_DESCRIPTION = 1_000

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
    epics: []
  }
}

const COLUMN_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/

/** Eine Epic-ID wie eine Spalten-ID: Kleinbuchstaben, Ziffern, `-` und `_`, höchstens 40 Zeichen (Entscheidung 17). */
export const isEpicId = (id: unknown): id is string => typeof id === 'string' && COLUMN_ID.test(id)

type ConfigInput = Partial<Record<keyof WorkflowConfig, unknown>>

/** Die gültigen Spalten aus `raw`: eindeutige IDs, Namen gekürzt, alte Farben umgestellt. */
function normalizeColumns(raw: unknown): WorkflowColumn[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const columns: WorkflowColumn[] = []
  for (const entry of raw.slice(0, MAX_COLUMNS) as unknown[]) {
    const column = (entry ?? {}) as Partial<Record<keyof WorkflowColumn, unknown>>
    if (typeof column.id !== 'string' || !COLUMN_ID.test(column.id) || seen.has(column.id)) continue
    seen.add(column.id)
    const title =
      typeof column.title === 'string' && column.title.trim()
        ? column.title.trim().slice(0, MAX_COLUMN_TITLE)
        : column.id
    columns.push({ id: column.id, title, color: column.color as ColumnColor })
  }
  const colors = migrateColumnColors(columns.map(({ color }) => color))
  columns.forEach((column, index) => (column.color = colors[index]!))
  return columns
}

/** Ein Epic-Eintrag, wenn ID und Titel taugen (Entscheidung 17); eine zu lange Beschreibung wird gekürzt. */
function epicOf(entry: unknown): WorkflowEpic | undefined {
  const epic = (entry && typeof entry === 'object' ? entry : {}) as Partial<Record<keyof WorkflowEpic, unknown>>
  const title = typeof epic.title === 'string' ? epic.title.trim() : ''
  if (!isEpicId(epic.id) || !title || title.length > MAX_EPIC_TITLE) return undefined
  const description = typeof epic.description === 'string' ? epic.description.trim().slice(0, MAX_EPIC_DESCRIPTION) : ''
  return { id: epic.id, title, description }
}

/**
 * Die gültigen Epics aus `raw` in ihrer Reihenfolge, höchstens `MAX_EPICS`.
 * Ein Eintrag fällt weg, wenn ID oder Titel nicht taugen oder die ID schon
 * vorkam; die übrigen bleiben.
 */
function normalizeEpics(raw: unknown[]): WorkflowEpic[] {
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
  const mappingInput = (input.mapping && typeof input.mapping === 'object' ? input.mapping : {}) as Record<
    string,
    unknown
  >
  const resolved = [mappingInput['resolved'], fallback.mapping.resolved].find(has) ?? usable.at(-1)!.id
  const isOpen = (id: unknown): id is string => has(id) && id !== resolved
  const openId = (id: unknown, otherwise: string): string =>
    [id, otherwise].find(isOpen) ?? usable.find((column) => column.id !== resolved)!.id
  const fallbackColumn = openId(input.fallback, fallback.fallback)
  const mapping = Object.fromEntries(
    triageStatuses.map((status) => [
      status,
      status === 'resolved'
        ? resolved
        : openId(mappingInput[status], has(fallback.mapping[status]) ? fallback.mapping[status] : fallbackColumn)
    ])
  ) as Record<TriageStatus, string>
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

/**
 * Übernimmt aus gespeicherten oder geschickten Einstellungen, was gültig ist,
 * und ergänzt den Rest aus `fallback`. Zuordnungen zeigen danach immer auf
 * vorhandene Spalten; die geschlossene Spalte ist nie Auffang- oder Zielspalte.
 */
export function normalizeConfig(value: unknown, fallback: WorkflowConfig): WorkflowConfig {
  const input = (value && typeof value === 'object' ? value : {}) as ConfigInput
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
      ? normalizeEpics(input.epics as unknown[])
      : fallback.epics.map((epic) => ({ ...epic }))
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
  epics: true
}
const epicKeys: Record<keyof WorkflowEpic, true> = { id: true, title: true, description: true }
const knownConfigKeys: ReadonlySet<string> = new Set(Object.keys(configKeys))
const knownEpicKeys: ReadonlySet<string> = new Set(Object.keys(epicKeys))

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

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
  const previousEpics =
    isRecord(previous) && Array.isArray(previous['epics']) ? (previous['epics'] as unknown[]).filter(isRecord) : []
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
  const mapping = Object.fromEntries(
    Object.entries(config.mapping).map(([status, column]) => [status, column === id ? fallback : column])
  ) as Record<TriageStatus, string>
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
  const mapping = Object.fromEntries(
    Object.entries(config.mapping).map(([status, column]) => [
      status,
      status === 'resolved' ? id : column === id ? previous : column
    ])
  ) as Record<TriageStatus, string>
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
 * Platzhalter, ohne die eine Vorlage ihren Zweck verliert, je in beiden
 * Sprachen. Fehlt `{{auftrag}}`, bekommt eine Session keinen Auftrag nach
 * Phase und Typ, also auch nicht „Triagiere, setze nicht um“.
 */
const requiredPlaceholders: Record<TemplateKey, readonly { de: string; en: string }[]> = {
  prompt: [
    { de: 'datei', en: 'file' },
    { de: 'auftrag', en: 'task' }
  ],
  featurePrompt: [{ de: 'ordner', en: 'folder' }],
  boardPrompt: [{ de: 'ordner', en: 'folder' }]
}

/**
 * Die Platzhalter, die in der Vorlage fehlen, als `{{name}}` in der Sprache
 * `language`. Einer gilt als vorhanden, wenn er in einer der Sprachen steht.
 */
export function missingPlaceholders(key: TemplateKey, template: string, language: Language): string[] {
  return requiredPlaceholders[key]
    .filter((names) => !template.includes(`{{${names.de}}}`) && !template.includes(`{{${names.en}}}`))
    .map((names) => `{{${names[language]}}}`)
}
