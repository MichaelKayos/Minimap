/**
 * Regeln von „Workflow konfigurieren“ ohne Vue (Reiter „Workflow“): die
 * Änderungen am Entwurf (Name, Farbe, neue Spalte, Zuordnung), die Prüfung des
 * Basisordners, ob und warum gespeichert werden kann, was ein neuer Stand der
 * Konfiguration bei geändertem Entwurf heißt und die Pfeiltasten der Reiter.
 */
import { changeResolvedColumn, newColumnId } from '../../../../shared/workflow/config'
import type { ColumnColor, RootProblem, Ticket, TriageStatus, WorkflowConfig } from '../../../../shared/workflow/model'
import { columnColors } from '../../../../shared/workflow/model'
import { relativePath } from '../../../../shared/workflow/paths'
import { isDirty } from './config-form'

export type ConfigTab = 'workflow' | 'templates'
export const configTabs: readonly ConfigTab[] = ['workflow', 'templates']

/** Die Spalte, die eine Pfeil-, Pos1- oder Ende-Taste meint; `undefined`: keine Reiter-Taste. */
export function tabAfterKey(
  key: string,
  current: ConfigTab,
  tabs: readonly ConfigTab[] = configTabs
): ConfigTab | undefined {
  const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0
  if (!step && key !== 'Home' && key !== 'End') return undefined
  const at =
    key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (tabs.indexOf(current) + step + tabs.length) % tabs.length
  return tabs[at] ?? 'workflow'
}

/** Spalten, in denen offene Tickets per `stage` stehen: Sie lassen sich nicht entfernen. */
export function usedStagesOf(tickets: readonly Pick<Ticket, 'status' | 'stage'>[]): string[] {
  return [
    ...new Set(
      tickets
        .filter(({ status }) => status !== 'resolved')
        .map(({ stage }) => stage)
        .filter(Boolean)
    )
  ]
}

/** Alle Spalten außer der geschlossenen. */
export function openColumnsOf(config: WorkflowConfig | undefined): WorkflowConfig['columns'] {
  return config?.columns.filter(({ id }) => id !== config.mapping.resolved) ?? []
}

/** Die Spalten zur Wahl für einen Status: Die geschlossene nimmt nur `resolved` auf, darum kann nur dieser Status jede wählen. */
export function mappingColumnsOf(config: WorkflowConfig | undefined, status: TriageStatus): WorkflowConfig['columns'] {
  return status === 'resolved' ? (config?.columns ?? []) : openColumnsOf(config)
}

export function setColumnTitle(config: WorkflowConfig, id: string, title: string): WorkflowConfig {
  return { ...config, columns: config.columns.map((column) => (column.id === id ? { ...column, title } : column)) }
}

/** Nur bekannte Töne; sonst bleibt der Entwurf, wie er ist. */
export function setColumnColor(config: WorkflowConfig, id: string, color: ColumnColor): WorkflowConfig {
  const found = columnColors.find((one) => one === color)
  if (!found) return config
  return {
    ...config,
    columns: config.columns.map((column) => (column.id === id ? { ...column, color: found } : column))
  }
}

/** Eine neue Spalte, vor der geschlossenen, wenn sie die letzte ist; `title` ist der Name der Vorgabe. */
export function addColumnTo(config: WorkflowConfig, stagesInUse: readonly string[], title: string): WorkflowConfig {
  const id = newColumnId(config, stagesInUse)
  const columns = [...config.columns]
  const closedAt = columns.findIndex((column) => column.id === config.mapping.resolved)
  const at = closedAt === columns.length - 1 ? closedAt : columns.length
  columns.splice(at, 0, { id, title, color: 'slate' })
  return { ...config, columns }
}

/** Der Status wandert in eine Spalte; „erledigt“ ändert dabei die geschlossene Spalte. */
export function setMappingOf(config: WorkflowConfig, status: TriageStatus, column: string): WorkflowConfig {
  if (status === 'resolved') return changeResolvedColumn(config, column)
  return { ...config, mapping: { ...config.mapping, [status]: column } }
}

/** Ein fehlender Ordner hält das Speichern nicht auf: „Neues Feature“ legt ihn an. */
export const isRootError = (problem: RootProblem | undefined): boolean => !!problem && problem !== 'missing'

/**
 * Prüft den Basisordner: ohne gültigen Pfad sofort `invalid` (ohne Warten, damit
 * der Dialog es gleich zeigt), sonst fragt `check`; ein Fehler dabei heißt `unreadable`.
 */
export function checkedRoot(
  root: string,
  check: (relative: string) => Promise<RootProblem | undefined>
): RootProblem | Promise<RootProblem | undefined> {
  const relative = relativePath(root)
  if (relative === undefined) return 'invalid'
  return check(relative).catch(() => 'unreadable' as const)
}

/** Der Pfad, wie er gespeichert wird: relativ, sonst wie getippt. */
export const savedRoot = (root: string): string => relativePath(root) ?? root

/** Alle Spalten haben einen Namen. */
const titled = (config: WorkflowConfig): boolean => config.columns.every(({ title }) => title.trim())

/** Darf gespeichert werden? Erst, wenn der Ordner geprüft ist und taugt (oder fehlt). */
export function canSaveConfig(
  draft: WorkflowConfig | undefined,
  rootChecked: boolean,
  problem: RootProblem | undefined
): boolean {
  return !!draft && rootChecked && !isRootError(problem) && titled(draft)
}

/**
 * Warum „Speichern“ nicht geht, neben dem Knopf. Nur Anzeige: Die Regeln stehen
 * in `canSaveConfig`. Während der Prüfung des Ordners schweigt es, sonst flackert es beim Tippen.
 */
export function saveBlocker(
  draft: WorkflowConfig | undefined,
  rootChecked: boolean,
  problem: RootProblem | undefined
): 'root' | 'title' | undefined {
  if (!draft || !rootChecked) return undefined
  if (isRootError(problem)) return 'root'
  if (!titled(draft)) return 'title'
  return undefined
}

/**
 * Ein neuer Stand der Konfiguration, während der Dialog offen ist:
 * - `ignore`: derselbe Stand;
 * - `rebase`: gleicher Inhalt (etwa nach „Im Repository speichern“): nur der Stand wechselt;
 * - `reload`: der Entwurf ist unverändert und lädt still neu;
 * - `conflict`: der Entwurf ist geändert; der Dialog fragt.
 */
type ConfigArrival = 'ignore' | 'rebase' | 'reload' | 'conflict'

export function arrivalOf(
  next: WorkflowConfig | undefined,
  before: WorkflowConfig | undefined,
  draftDirty: boolean
): ConfigArrival {
  if (!next || next === before) return 'ignore'
  if (!isDirty(next, before)) return 'rebase'
  return draftDirty ? 'conflict' : 'reload'
}

/** Was das Ergebnis des Speicherns dem Dialog sagt. */
type SaveEffect =
  | { kind: 'close' }
  | { kind: 'rootProblem'; problem: RootProblem }
  | { kind: 'conflict' }
  | { kind: 'failure'; message: string }

export function saveEffect(
  outcome:
    | { kind: 'saved' }
    | { kind: 'invalid'; problem: RootProblem }
    | { kind: 'changed' | 'failed'; message: string }
): SaveEffect {
  if (outcome.kind === 'saved') return { kind: 'close' }
  if (outcome.kind === 'invalid') return { kind: 'rootProblem', problem: outcome.problem }
  if (outcome.kind === 'changed') return { kind: 'conflict' }
  return { kind: 'failure', message: outcome.message }
}
