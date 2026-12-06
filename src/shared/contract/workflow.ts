/** Vertrag für den Bereich Workflow-Board (.scratch/ai-workflow/spec.md). */
import * as v from 'valibot'
import { MAX_COLUMN_TITLE, MAX_COLUMNS, MAX_PROMPT_TEMPLATE } from '../workflow/config'
import {
  columnColors,
  triageStatuses,
  type BoardPreferences,
  type CreateResult,
  type FeatureEditResult,
  type SunsetResult,
  type RootProblem,
  type TicketChange,
  type TicketWriteResult,
  type WorkflowConfig,
  type WorkflowSnapshot
} from '../workflow/model'
import { event, message, none, request, type } from './define'
import { filledPath, MAX_NAME, path, sessionId } from './values'

/** So viele Referenzen schickt die Oberfläche höchstens auf einmal. */
export const MAX_REFERENCE_PATHS = 200

const columnId = v.pipe(v.string(), v.maxLength(40))
const text = (max: number): v.GenericSchema<string> => v.pipe(v.string(), v.maxLength(max))

const config: v.GenericSchema<WorkflowConfig> = v.object({
  root: path,
  columns: v.pipe(
    v.array(v.object({ id: columnId, title: text(MAX_COLUMN_TITLE), color: v.picklist(columnColors) })),
    v.maxLength(MAX_COLUMNS)
  ),
  mapping: v.object(Object.fromEntries(triageStatuses.map((status) => [status, columnId])) as Record<(typeof triageStatuses)[number], typeof columnId>),
  fallback: columnId,
  sessionTarget: columnId,
  prompt: text(MAX_PROMPT_TEMPLATE),
  ticketSession: v.boolean(),
  featureSession: v.boolean(),
  featurePrompt: text(MAX_PROMPT_TEMPLATE),
  boardPrompt: text(MAX_PROMPT_TEMPLATE)
})

const index = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000))
/** Wie die Datei es nennt; kann leer sein. */
const criterionLabel = v.pipe(v.string(), v.maxLength(5_000))

const change: v.GenericSchema<TicketChange> = v.variant('kind', [
  v.object({ kind: v.literal('stage'), stage: columnId }),
  v.object({ kind: v.literal('criterion'), index, label: criterionLabel, checked: v.boolean() }),
  v.object({ kind: v.literal('addCriterion'), label: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(500)) }),
  v.object({ kind: v.literal('removeCriterion'), index, label: criterionLabel }),
  v.object({ kind: v.literal('resolve') }),
  v.object({ kind: v.literal('archive') }),
  v.object({ kind: v.literal('restore') }),
  v.object({ kind: v.literal('addReference'), path: filledPath }),
  v.object({ kind: v.literal('removeReference'), path: filledPath }),
  v.object({ kind: v.literal('linkSession'), sessionId, stage: v.optional(columnId) })
])

export type SaveConfigResult = { kind: 'saved'; config: WorkflowConfig } | { kind: 'invalid'; problem: RootProblem }

export const workflow = {
  /**
   * Das Fenster zeigt den Workflow seiner Umgebung. Der Stand kommt über
   * `snapshot`, danach bei jeder Änderung im Basisordner. Dort vorher anmelden.
   */
  show: message('workflow.show', { in: none }),
  snapshot: event('workflow.snapshot', type<WorkflowSnapshot>()),
  /** Die Einstellungen der Umgebung dieses Fensters. */
  config: request('workflow.config', { in: none, out: type<WorkflowConfig>() }),
  /** Speichert sie, wenn der Basisordner taugt; sonst kommt der Grund. */
  saveConfig: request('workflow.save-config', { in: config, out: type<SaveConfigResult>() }),
  /** Die Einstellungen haben sich geändert, auch aus einem anderen Fenster derselben Umgebung. */
  configChanged: event('workflow.config-changed', type<WorkflowConfig>()),
  /** „Nur offene“ und Board oder Liste: gilt für alle Boards, gemerkt in den Einstellungen des Nutzers. */
  preferences: request('workflow.preferences', { in: none, out: type<BoardPreferences>() }),
  setPreferences: message('workflow.set-preferences', {
    in: v.partial(v.object({ openOnly: v.boolean(), layout: v.picklist(['board', 'list']) }))
  }),
  /** Die Wahl hat sich geändert, auch in einem anderen Fenster. */
  preferencesChanged: event('workflow.preferences-changed', type<BoardPreferences>()),
  /** Prüft einen Basisordner, ohne zu speichern. `undefined`: taugt. */
  checkRoot: request('workflow.check-root', { in: path, out: type<RootProblem | undefined>() }),
  /** Ändert ein Ticket, wenn die Datei noch den Stand `hash` hat. */
  update: request('workflow.update', {
    in: v.object({ path: filledPath, hash: text(128), change }),
    out: type<TicketWriteResult>()
  }),
  createTicket: request('workflow.create-ticket', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200)),
      type: v.pipe(v.string(), v.regex(/^[a-z][a-z-]{0,30}$/)),
      description: text(5_000),
      /** Die Angaben eines Bugs: je ein Abschnitt im Ticket, dazu Kriterien für die Behebung. */
      bug: v.optional(v.object({ actual: text(5_000), expected: text(5_000), steps: text(5_000) }))
    }),
    out: type<CreateResult>()
  }),
  /** `complete`: Einen vorhandenen Ordner nur um Fehlendes ergänzen. */
  createFeature: request('workflow.create-feature', {
    in: v.object({
      slug: v.pipe(v.string(), v.maxLength(60)),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_NAME)),
      description: text(2_000),
      complete: v.optional(v.boolean())
    }),
    out: type<CreateResult>()
  }),
  /** Name und Beschreibung eines Features in `spec.md`, wenn sie noch den Stand `hash` hat. */
  editFeature: request('workflow.edit-feature', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      hash: text(128),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_NAME)),
      description: text(2_000)
    }),
    out: type<FeatureEditResult>()
  }),
  /**
   * Stellt ein Feature ein (`reason`, auch leer) oder belebt es wieder (ohne):
   * Offene Tickets werden dabei `wontfix`, `spec.md` bekommt den Status.
   */
  sunsetFeature: request('workflow.sunset-feature', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      reason: v.optional(text(500))
    }),
    out: type<SunsetResult>()
  }),
  /** Gibt es diese Dateien? Für Referenzen, deren Datei fehlt. */
  existing: request('workflow.existing', {
    in: v.pipe(v.array(path), v.maxLength(MAX_REFERENCE_PATHS)),
    out: type<Record<string, boolean>>()
  })
}
