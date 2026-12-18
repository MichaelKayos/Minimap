/**
 * Der Reiter „Einstellungen“ im Dialog „Autopilot“ (always-on-agents/08, Spec
 * Q3, Q15, Q16, Q26, Q31, Q35, Q39): der Entwurf, der erst mit „Übernehmen“
 * gilt, die Auswahl der Auslöserspalte, Features und Epics, Vorlagen und der
 * Berechtigungsmodus. Der Schalter gehört nicht zum Entwurf: „Einschalten“ und
 * „Ausschalten“ wirken sofort (Q39), und „Übernehmen“ ändert ihn nie.
 * Reine Funktionen.
 */
import {
  isFeaturePicked,
  isTriggerColumn,
  targetRefusal,
  triggerColumn,
  type TargetRefusal,
  type AutopilotConfig,
  type AutopilotScope
} from '../../../shared/autopilot/config'
import { autopilotQueue, type QueueInput } from '../../../shared/autopilot/queue'
import {
  acceptsAutopilotTemplate,
  autopilotPermissionModes,
  type AutopilotPermissionMode,
  type AutopilotEntry
} from '../../../shared/autopilot/unattended-start'
import { efforts, modelAliases, models, type Effort, type Model } from '../../../shared/new-session'
import { unlistedEpicIds } from '../../../shared/workflow/epics'
import type { Feature, WorkflowConfig, WorkflowEpic } from '../../../shared/workflow/model'
import { templateOrigins, type SessionTemplate, type TemplateOrigin } from '../../../shared/workflow/templates'
import { m } from '../composables/use-i18n'
import { columnTitleOf } from './autopilot-view'

/** Alles, was der Reiter „Einstellungen“ einstellt: die Konfiguration ohne Schalter. */
export type AutopilotDraft = Omit<AutopilotConfig, 'on'>

export function draftOf({ on: _on, ...settings }: AutopilotConfig): AutopilotDraft {
  return structuredClone(settings)
}

/** Gleich ist gleich, egal in welcher Folge die Features gewählt wurden. */
function normalized(draft: AutopilotDraft): string {
  const { scope, templates, model, effort, permissionMode, trigger, concurrency } = draft
  return JSON.stringify({
    trigger,
    provider: draft.provider,
    concurrency,
    scope:
      scope.kind === 'all' ? scope : { ...scope, features: [...scope.features].sort(), epics: [...scope.epics].sort() },
    ticket: templates['auto-ticket'],
    bug: templates['auto-bug-ticket'],
    model,
    effort,
    permissionMode
  })
}

/** Ob der Entwurf von der gespeicherten Konfiguration abweicht; der Schalter zählt nicht. */
export function isDraftDirty(draft: AutopilotDraft, saved: AutopilotConfig): boolean {
  return normalized(draft) !== normalized(draftOf(saved))
}

/** Was „Übernehmen“ speichert: der Entwurf mit dem Schalter, wie er gespeichert ist. */
export function appliedConfig(draft: AutopilotDraft, saved: AutopilotConfig): AutopilotConfig {
  return { ...draft, on: saved.on }
}

/** Die Spalten, die als Auslöserspalte taugen (Q35): links der Zielspalte, ohne Triage. */
export function triggerChoices(workflow: WorkflowConfig): WorkflowConfig['columns'] {
  return workflow.columns.filter(({ id }) => isTriggerColumn(id, workflow))
}

/** Die Spalte, die die Auswahl zeigt: die geltende (`triggerColumn`), `''` ohne. */
export function shownTrigger(wanted: string, workflow: WorkflowConfig): string {
  const found = triggerColumn(wanted, workflow)
  return found.kind === 'none' ? '' : found.column
}

/**
 * Was der Wächter mit dem Entwurf aus der Auslöserspalte holen würde, neben
 * „n ausgewählt“ („· 3 in Ready“): die abholbaren Tickets der Warteschlange
 * (`autopilotQueue`) ohne die, deren Start gerade läuft. Ohne geltende
 * Auslöserspalte `undefined`.
 */
export function draftWaiting(
  draft: Pick<AutopilotDraft, 'trigger' | 'scope'>,
  board: Omit<QueueInput, 'autopilot'>,
  starting: readonly string[] = []
): { count: number; column: string } | undefined {
  const queue = autopilotQueue({ ...board, autopilot: draft })
  if (queue.trigger.kind === 'none') return undefined
  const { column } = queue.trigger
  const count = queue.pickable.filter(({ ticket }) => !starting.includes(ticket.path)).length
  return { count, column: columnTitleOf(column, board.workflow.columns) }
}

interface Named {
  id: string
  title: string
}

/** Eine Gruppe der Auswahl: ein Epic mit seinen Features, ohne Epic `epic: undefined`. */
interface PickGroup {
  epic: Named | undefined
  features: Named[]
}

const byTitle = (a: Named, b: Named): number => a.title.localeCompare(b.title)

type PickFeature = Pick<Feature, 'id' | 'title' | 'epic' | 'sunset'>

/** Eingestellte Features holt der Autopilot nie; sie stehen nicht zur Wahl. */
const choosable = (features: readonly PickFeature[]): PickFeature[] => features.filter(({ sunset }) => !sunset)

/**
 * Die Auswahl, nach Epic gruppiert: die eingetragenen Epics in ihrer Folge, die
 * nur über `epic:` bekannten nach ID, zuletzt die Features ohne Epic. Die Suche
 * trifft Titel und ID; trifft sie ein Epic, steht es auch ohne passende Features da.
 */
export function pickGroups(
  features: readonly PickFeature[],
  epics: readonly WorkflowEpic[],
  search: string
): PickGroup[] {
  const query = search.trim().toLowerCase()
  const matches = ({ id, title }: Named): boolean =>
    !query || id.toLowerCase().includes(query) || title.toLowerCase().includes(query)
  const open = choosable(features)
  const named = ({ id, title }: Named): Named => ({ id, title })
  const unlisted = unlistedEpicIds(open, epics)
  const groups: PickGroup[] = [...epics.map(named), ...unlisted.map((id) => ({ id, title: id }))].flatMap((epic) => {
    const members = open
      .filter((one) => one.epic === epic.id && matches(one))
      .map(named)
      .sort(byTitle)
    return members.length || (query && matches(epic)) ? [{ epic, features: members }] : []
  })
  const known = new Set([...epics.map(({ id }) => id), ...unlisted])
  const loose = open
    .filter((one) => !known.has(one.epic) && matches(one))
    .map(named)
    .sort(byTitle)
  return loose.length ? [...groups, { epic: undefined, features: loose }] : groups
}

const pickedOf = (scope: AutopilotScope): { features: string[]; epics: string[] } =>
  scope.kind === 'picked' ? scope : { features: [], epics: [] }

export const isEpicPicked = (scope: AutopilotScope, epic: string): boolean =>
  scope.kind === 'all' || scope.epics.includes(epic)

/** Wie viele Features gewählt sind, direkt oder über ihr Epic; eingestellte zählen nicht. */
export function pickedCount(scope: AutopilotScope, features: readonly PickFeature[]): number {
  return choosable(features).filter((one) => isFeaturePicked(scope, one)).length
}

/**
 * Ein Feature wählen oder abwählen. Abwählen in einem gewählten Epic macht das
 * Epic zur Auswahl seiner übrigen Features.
 */
export function pickFeature(
  scope: AutopilotScope,
  id: string,
  checked: boolean,
  features: readonly PickFeature[]
): AutopilotScope {
  const current = pickedOf(scope)
  const epic = features.find((one) => one.id === id)?.epic
  if (checked) {
    const direct = current.features.includes(id) ? current.features : [...current.features, id]
    return { kind: 'picked', features: direct, epics: current.epics }
  }
  if (epic && current.epics.includes(epic)) {
    const others = choosable(features)
      .filter((one) => one.epic === epic && one.id !== id && !current.features.includes(one.id))
      .map((one) => one.id)
    return {
      kind: 'picked',
      features: [...current.features, ...others],
      epics: current.epics.filter((one) => one !== epic)
    }
  }
  return { kind: 'picked', features: current.features.filter((one) => one !== id), epics: current.epics }
}

/** Ein Epic als Ganzes wählen oder abwählen; seine Features stehen dann nicht mehr einzeln. */
export function pickEpic(
  scope: AutopilotScope,
  epic: string,
  checked: boolean,
  features: readonly PickFeature[]
): AutopilotScope {
  const current = pickedOf(scope)
  if (!checked)
    return { kind: 'picked', features: current.features, epics: current.epics.filter((one) => one !== epic) }
  const members = new Set(features.filter((one) => one.epic === epic).map(({ id }) => id))
  return {
    kind: 'picked',
    features: current.features.filter((one) => !members.has(one)),
    epics: current.epics.includes(epic) ? current.epics : [...current.epics, epic]
  }
}

/** Die Vorlage eines Einstiegs (Q26); die Standardvorlage steht ohne Eintrag und folgt so den Regeln. */
export function withTemplate(
  draft: AutopilotDraft,
  entry: AutopilotEntry,
  id: string,
  standard: string | undefined
): AutopilotDraft {
  const { [entry]: _old, ...others } = draft.templates
  return { ...draft, templates: id === standard ? others : { ...others, [entry]: id } }
}

/** Die Vorlagen eines Einstiegs, nach Herkunft gruppiert wie im Reiter „Vorlagen“; leere Gruppen fehlen. */
export function templateGroups(
  offered: readonly SessionTemplate[]
): { origin: TemplateOrigin; list: SessionTemplate[] }[] {
  return templateOrigins
    .map((origin) => ({ origin, list: offered.filter((one) => one.origin === origin) }))
    .filter(({ list }) => list.length)
}

/** Was ein Einstieg anbietet und welche davon Standard ist (Store `workflow-templates`). */
interface EntryTemplates {
  offered: readonly SessionTemplate[]
  standard: SessionTemplate | undefined
}

/**
 * Die Vorlage, mit der der Autopilot einen Einstieg startet, wie
 * `autopilotTemplate` im Hauptprozess: die gewählte, wenn der Einstieg sie
 * anbietet, sonst die Standardvorlage.
 */
export function chosenTemplate(
  draft: Pick<AutopilotDraft, 'templates'>,
  entry: AutopilotEntry,
  { offered, standard }: EntryTemplates
): SessionTemplate | undefined {
  const wanted = draft.templates[entry]
  return (wanted === undefined ? undefined : offered.find(({ id }) => id === wanted)) ?? standard
}

/** Die Einstiege des Autopiloten mit dem Wort ihrer Auswahl (`autopilot.settings.task`, `.bug`). */
export const autopilotTemplateEntries: readonly { entry: AutopilotEntry; label: 'task' | 'bug' }[] = [
  { entry: 'auto-ticket', label: 'task' },
  { entry: 'auto-bug-ticket', label: 'bug' }
]

export type TemplateRefusal = TargetRefusal | 'agent'

/**
 * Je Einstieg, warum seine geltende Vorlage (`chosenTemplate`) nicht übernommen
 * wird (`targetRefusal`, dieselbe Regel wie beim Start), gemessen an der
 * Auslöserspalte, die mit dem Entwurf gilt. Gilt keine, holt der Wächter
 * nichts, und nichts wird abgelehnt.
 */
export function draftTemplateRefusals(
  draft: Pick<AutopilotDraft, 'templates' | 'trigger' | 'model' | 'effort' | 'provider'>,
  workflow: WorkflowConfig,
  templatesOf: (entry: AutopilotEntry) => EntryTemplates
): Partial<Record<AutopilotEntry, TemplateRefusal>> {
  const trigger = triggerColumn(draft.trigger, workflow)
  const refusals: Partial<Record<AutopilotEntry, TemplateRefusal>> = {}
  for (const { entry } of autopilotTemplateEntries) {
    const template = chosenTemplate(draft, entry, templatesOf(entry))
    if (!template || trigger.kind === 'none') continue
    const refusal = acceptsAutopilotTemplate(template, draft) ? targetRefusal(template, trigger, workflow) : 'agent'
    if (refusal) refusals[entry] = refusal
  }
  return refusals
}

/** Ohne Wert gilt „Automatisch“ (Q15); die Auswahl zeigt es als `auto`. */
export const permissionChoice = (draft: AutopilotDraft): AutopilotPermissionMode => draft.permissionMode ?? 'auto'

/** Der Modus aus der Auswahl; „Automatisch“ steht ohne Eintrag, ein unbekannter Wert ändert nichts. */
export function withPermissionMode(draft: AutopilotDraft, value: string): AutopilotDraft {
  const mode = autopilotPermissionModes.find((one) => one === value)
  if (!mode) return draft
  const { permissionMode: _old, ...rest } = draft
  return mode === 'auto' ? rest : { ...rest, permissionMode: mode }
}

/** Das Modell aus der Auswahl; „Standard“ (`''`) oder ein unbekannter Wert steht ohne Eintrag (Q16). */
export function withModel(draft: AutopilotDraft, value: string): AutopilotDraft {
  const { model: _old, ...rest } = draft
  const model = models.find((one) => one === value)
  return model ? { ...rest, model } : rest
}

/** Der Aufwand aus der Auswahl, wie `withModel`. */
export function withEffort(draft: AutopilotDraft, value: string): AutopilotDraft {
  const { effort: _old, ...rest } = draft
  const effort = efforts.find((one) => one === value)
  return effort ? { ...rest, effort } : rest
}

interface Choice<Value extends string> {
  value: Value
  label: string
}

/** Modell, Aufwand und Berechtigungsmodus zur Wahl (Q15, Q16); `''` ist „Standard“. „Alles erlauben“ nie. */
export function sessionChoices(): {
  models: Choice<Model | ''>[]
  efforts: Choice<Effort | ''>[]
  permissionModes: Choice<AutopilotPermissionMode>[]
} {
  const words = m()
  const standard = { value: '' as const, label: words.autopilot.settings.standard }
  return {
    models: [standard, ...models.map((value) => ({ value, label: modelAliases[value].name }))],
    efforts: [standard, ...efforts.map((value) => ({ value, label: value }))],
    permissionModes: autopilotPermissionModes.map((value) => ({
      value,
      label: words.sessionDialogs.newSession.permissionModes[value].name
    }))
  }
}
