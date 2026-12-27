/**
 * Regeln des Abschnitts „Workflow › Board“ der Seite Einstellungen ohne Vue (app-rahmen/90, früher der Dialog
 * „Workflow konfigurieren“): die Änderungen am Entwurf (Name, Farbe, neue Spalte, Zuordnung), die Prüfung des
 * Basisordners, ob gespeichert werden kann und ob jetzt geschrieben wird, das Zustandswort des Abschnitts und was ein
 * neuer Stand der Konfiguration bei geändertem Entwurf heißt.
 */
import { changeResolvedColumn, newColumnId } from '../../../shared/workflow/config'
import type { ColumnColor, RootProblem, Ticket, TriageStatus, WorkflowConfig } from '../../../shared/workflow/model'
import { columnColors } from '../../../shared/workflow/model'
import { relativePath } from '../../../shared/workflow/paths'
import type { SettingsPageMessages } from '../../../shared/i18n/de/settings-page'
import { isDirty } from './config-form'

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
 * der Abschnitt es gleich zeigt), sonst fragt `check`; ein Fehler dabei heißt `unreadable`.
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
 * Warum der Entwurf nicht geschrieben wird. Nur Anzeige: Die Regeln stehen in `canSaveConfig`. Während der Prüfung
 * des Ordners schweigt es, sonst flackert es.
 */
function saveBlocker(
  draft: WorkflowConfig | undefined,
  rootChecked: boolean,
  problem: RootProblem | undefined
): 'root' | 'title' | undefined {
  if (!draft || !rootChecked) return undefined
  if (isRootError(problem)) return 'root'
  if (!titled(draft)) return 'title'
  return undefined
}

/** Was über das Schreiben des Entwurfs entscheidet (`shouldWrite`). */
interface WriteState {
  draft: WorkflowConfig | undefined
  /** Der Stand, von dem der Entwurf ausging. */
  base: WorkflowConfig | undefined
  /** Eine offene Wahl zwischen „Neu laden“ und „Weiter bearbeiten“: Die trifft nur der Nutzer. */
  conflict: boolean
  rootChecked: boolean
  problem: RootProblem | undefined
  /** Der Abschnitt wird verlassen: Ein noch ungeprüfter Ordner hält nicht auf, der Hauptprozess prüft ihn ohnehin. */
  leaving: boolean
}

/** Ob der Abschnitt den Entwurf jetzt schreibt: geändert, ohne offene Wahl und gültig (Entscheidung 4). */
export function shouldWrite(state: WriteState): boolean {
  if (!state.draft || state.conflict || !isDirty(state.draft, state.base)) return false
  const checked = state.rootChecked || state.leaving
  return canSaveConfig(state.draft, checked, state.rootChecked ? state.problem : undefined)
}

/**
 * Das Zustandswort des Abschnitts Board, leer, wenn alles gespeichert ist: der Fehler des letzten Schreibens, sonst
 * „Nicht gespeichert“, solange ein ungültiger Wert eine Änderung aufhält. Wo der Wert ungültig ist, sagt das Feld.
 */
export function boardStateOf(
  state: { failure: string | undefined; dirty: boolean } & Pick<WriteState, 'draft' | 'rootChecked' | 'problem'>,
  words: Pick<SettingsPageMessages, 'notSaved' | 'saveFailed'>
): { word: string; failed: boolean } | undefined {
  if (state.failure) return { word: words.saveFailed(state.failure), failed: true }
  const held = state.dirty && !!saveBlocker(state.draft, state.rootChecked, state.problem)
  return held ? { word: words.notSaved, failed: false } : undefined
}

/**
 * Ein neuer Stand der Konfiguration, während der Abschnitt zu sehen ist:
 * - `ignore`: derselbe Stand;
 * - `rebase`: gleicher Inhalt (etwa nach „Im Repository speichern“) oder während des eigenen Schreibens (`writing`):
 *   nur der Stand wechselt. Traf das Schreiben auf einen fremden Stand, sagt es das selbst (`saveEffect`);
 * - `reload`: der Entwurf ist unverändert und lädt still neu;
 * - `conflict`: der Entwurf ist geändert; der Abschnitt fragt.
 */
type ConfigArrival = 'ignore' | 'rebase' | 'reload' | 'conflict'

export function arrivalOf(
  next: WorkflowConfig | undefined,
  before: WorkflowConfig | undefined,
  draftDirty: boolean,
  writing = false
): ConfigArrival {
  if (!next || next === before) return 'ignore'
  if (writing || !isDirty(next, before)) return 'rebase'
  return draftDirty ? 'conflict' : 'reload'
}

/** Was das Ergebnis des Speicherns dem Abschnitt sagt. */
type SaveEffect =
  | { kind: 'saved' }
  | { kind: 'rootProblem'; problem: RootProblem }
  | { kind: 'conflict' }
  | { kind: 'failure'; message: string }

export function saveEffect(
  outcome:
    | { kind: 'saved' }
    | { kind: 'invalid'; problem: RootProblem }
    | { kind: 'changed' | 'failed'; message: string }
): SaveEffect {
  if (outcome.kind === 'saved') return { kind: 'saved' }
  if (outcome.kind === 'invalid') return { kind: 'rootProblem', problem: outcome.problem }
  if (outcome.kind === 'changed') return { kind: 'conflict' }
  return { kind: 'failure', message: outcome.message }
}
