/** Die Workflow-Einstellungen je Umgebung: Standard, Prüfen und Ändern der Spalten. */
import { columnColors, triageStatuses, type ColumnColor, type TriageStatus, type WorkflowColumn, type WorkflowConfig } from './model'
import { relativePath } from './paths'

export const DEFAULT_ROOT = '.scratch'
export const MAX_COLUMNS = 12
export const MAX_COLUMN_TITLE = 40
export const MAX_PROMPT_TEMPLATE = 10_000

/** Die Spalten des Clickdummys. Die Namen kommen aus dem Katalog der Sprache. */
export const defaultColumnIds = ['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'] as const
export type DefaultColumnId = (typeof defaultColumnIds)[number]

const defaultColors: Record<DefaultColumnId, ColumnColor> = {
  inbox: 'slate', clarify: 'violet', ready: 'blue', build: 'amber', verify: 'teal', closed: 'green'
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

export function defaultConfig(titles: Record<DefaultColumnId, string>, prompt: string, featurePrompt: string, boardPrompt: string): WorkflowConfig {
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
    boardPrompt
  }
}

const COLUMN_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/

/**
 * Übernimmt aus gespeicherten oder geschickten Einstellungen, was gültig ist,
 * und ergänzt den Rest aus `fallback`. Zuordnungen zeigen danach immer auf
 * vorhandene Spalten; die geschlossene Spalte ist nie Auffang- oder Zielspalte.
 */
export function normalizeConfig(value: unknown, fallback: WorkflowConfig): WorkflowConfig {
  const input = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof WorkflowConfig, unknown>>
  const seen = new Set<string>()
  const columns: WorkflowColumn[] = []
  if (Array.isArray(input.columns)) {
    for (const raw of input.columns.slice(0, MAX_COLUMNS) as unknown[]) {
      const column = (raw ?? {}) as Partial<Record<keyof WorkflowColumn, unknown>>
      if (typeof column.id !== 'string' || !COLUMN_ID.test(column.id) || seen.has(column.id)) continue
      seen.add(column.id)
      const title = typeof column.title === 'string' && column.title.trim() ? column.title.trim().slice(0, MAX_COLUMN_TITLE) : column.id
      const color = columnColors.find((one) => one === column.color) ?? 'slate'
      columns.push({ id: column.id, title, color })
    }
  }
  const usable = columns.length >= 2 ? columns : fallback.columns.map((column) => ({ ...column }))
  const has = (id: unknown): id is string => typeof id === 'string' && usable.some((column) => column.id === id)
  const mappingInput = (input.mapping && typeof input.mapping === 'object' ? input.mapping : {}) as Record<string, unknown>

  const resolved = has(mappingInput.resolved) ? mappingInput.resolved
    : has(fallback.mapping.resolved) ? fallback.mapping.resolved : usable.at(-1)!.id
  const open = usable.filter(({ id }) => id !== resolved)
  const openId = (id: unknown, otherwise: string): string =>
    has(id) && id !== resolved ? id : has(otherwise) && otherwise !== resolved ? otherwise : open[0]!.id
  const fallbackColumn = openId(input.fallback, fallback.fallback)
  const mapping = Object.fromEntries(triageStatuses.map((status) => [
    status,
    status === 'resolved' ? resolved : openId(mappingInput[status], has(fallback.mapping[status]) ? fallback.mapping[status] : fallbackColumn)
  ])) as Record<TriageStatus, string>
  const target = input.sessionTarget === '' ? '' : has(input.sessionTarget) && input.sessionTarget !== resolved
    ? input.sessionTarget
    : input.sessionTarget === undefined && has(fallback.sessionTarget) && fallback.sessionTarget !== resolved ? fallback.sessionTarget : ''
  const root = typeof input.root === 'string' ? relativePath(input.root) : undefined
  const prompt = typeof input.prompt === 'string' && input.prompt.trim() ? input.prompt.slice(0, MAX_PROMPT_TEMPLATE) : fallback.prompt
  const featurePrompt = typeof input.featurePrompt === 'string' && input.featurePrompt.trim()
    ? input.featurePrompt.slice(0, MAX_PROMPT_TEMPLATE)
    : fallback.featurePrompt
  const boardPrompt = typeof input.boardPrompt === 'string' && input.boardPrompt.trim()
    ? input.boardPrompt.slice(0, MAX_PROMPT_TEMPLATE)
    : fallback.boardPrompt
  const featureSession = typeof input.featureSession === 'boolean' ? input.featureSession : fallback.featureSession
  const ticketSession = typeof input.ticketSession === 'boolean' ? input.ticketSession : fallback.ticketSession
  return {
    root: root ?? fallback.root, columns: usable, mapping, fallback: fallbackColumn, sessionTarget: target,
    prompt, ticketSession, featureSession, featurePrompt, boardPrompt
  }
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
  const fallback = config.fallback === id ? columns.find((column) => column.id !== config.mapping.resolved)!.id : config.fallback
  const mapping = Object.fromEntries(
    Object.entries(config.mapping).map(([status, column]) => [status, column === id ? fallback : column])
  ) as Record<TriageStatus, string>
  return { ...config, columns, fallback, mapping, sessionTarget: config.sessionTarget === id ? '' : config.sessionTarget }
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
    Object.entries(config.mapping).map(([status, column]) => [status, status === 'resolved' ? id : column === id ? previous : column])
  ) as Record<TriageStatus, string>
  return {
    ...config,
    mapping,
    fallback: config.fallback === id ? previous : config.fallback,
    sessionTarget: config.sessionTarget === id ? '' : config.sessionTarget
  }
}
