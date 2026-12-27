/**
 * Einrichten, Ändern, Einschalten und Entfernen eines Autopiloten (workflows/76) über Bibliothek und Aktivierung. Jeder
 * Schritt kann scheitern; dann steht der Grund im Ergebnis, und nichts ist eingeschaltet, dem niemand zugestimmt hat.
 */
import type { MinimapApi } from '../../../../shared/contract'
import type { LibraryProblem, WorkflowDocument } from '../../../../shared/contract/workflows'
import type { RunReason } from '../../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import { validateWorkflow } from '../../../../shared/workflows/validation'
import { freeFile, workflowFile, type Entry } from '../../../../shared/workflows/autopilots/library'
import {
  buildDefinition,
  nextVersion,
  sameContent,
  type AutopilotForm
} from '../../../../shared/workflows/autopilots/form'
import type { Autopilot } from '../../../../shared/workflows/autopilots/list'
import { agreed, liveRights, type ShownRight } from './rights'

type Library = Pick<
  MinimapApi['workflows'],
  'archive' | 'create' | 'list' | 'open' | 'publish' | 'remove' | 'rename' | 'save'
>
interface SetupPorts {
  readonly workflows: Library
  readonly workflowRuns: Pick<MinimapApi['workflowRuns'], 'activate' | 'deactivate' | 'preview'>
}

export type SetupProblem =
  /** `unpublished`: Der gewählte Workflow hat keine veröffentlichte Fassung mehr. */
  | { readonly kind: 'name' | 'draft' | 'loop' | 'unpublished' }
  /** Der Start braucht andere Rechte als die gezeigten; `rights` sind die neuen. */
  | { readonly kind: 'rights'; readonly rights: readonly ShownRight[] }
  | { readonly kind: 'library'; readonly problem: LibraryProblem }
  | { readonly kind: 'run'; readonly reason: RunReason }
/** Mit `id` gibt es diesen Autopiloten jetzt, auch wenn das Einschalten scheiterte. */
export type SetupOutcome =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly problem: SetupProblem; readonly id: string | undefined }

type Target = Pick<EffectPlan, 'id' | 'version' | 'file'>
const refused = (problem: SetupProblem, id?: string): SetupOutcome => ({ ok: false, problem, id })
const inLibrary = (problem: LibraryProblem): SetupProblem => ({ kind: 'library', problem })

/** Was neben den Rechten in der Aktivierung steht. */
type Choices = Pick<AutopilotForm, 'parallel' | 'startsPerDay' | 'existing'>

/** Schaltet genau diese Fassung ein, nur mit den Rechten, die der Mensch gesehen hat. */
async function enable(
  { workflowRuns }: SetupPorts,
  { file, definition }: WorkflowDocument,
  shown: readonly ShownRight[],
  { parallel, startsPerDay, existing }: Choices
): Promise<SetupOutcome> {
  const { id, version = '' } = definition
  const target: Target = { id, version, file }
  const live = await workflowRuns.preview(target)
  if ('reason' in live) return refused({ kind: 'run', reason: live.reason }, id)
  const { plan, calls = [] } = live
  if (plan.file !== file || plan.version !== version) return refused({ kind: 'run', reason: 'changed' }, id)
  if (!agreed(live, shown)) return refused({ kind: 'rights', rights: liveRights(live) }, id)
  const keysOf = ({ permissions }: EffectPlan) => permissions.map(({ key }) => key)
  const open = calls.filter(({ granted }) => !granted).map((call) => ({ plan: call.plan, keys: keysOf(call.plan) }))
  const done = await workflowRuns.activate({
    plan,
    keys: keysOf(plan),
    calls: open,
    values: {},
    ...(parallel && { parallel }),
    ...(startsPerDay && { startsPerDay }),
    ...(existing !== undefined && { existing })
  })
  if (!('reason' in done)) return { ok: true, id }
  return refused(done.reason === 'loop' ? { kind: 'loop' } : { kind: 'run', reason: done.reason }, id)
}

const baseOf = ({ file, revision }: Pick<WorkflowDocument, 'file' | 'revision'>) => ({ file, revision })

/** Eine freie Datei für den Namen; ein entfernter Autopilot gibt seinen wieder frei. */
async function fileFor(library: Library, name: string): Promise<{ file: string } | SetupProblem> {
  const listing = await library.list()
  if ('reason' in listing) return inLibrary(listing)
  const free = freeFile(name, listing)
  if ('file' in free) return free
  return free.reason === 'invalid' ? { kind: 'name' } : inLibrary({ entry: name, reason: 'exists' })
}

/** Ein eigener Workflow aus Vorlage oder gewählter Fassung. Lässt er sich nicht veröffentlichen, bleibt keiner zurück. */
export async function createAutopilot(
  ports: SetupPorts,
  form: AutopilotForm,
  shown: readonly ShownRight[]
): Promise<SetupOutcome> {
  const free = await fileFor(ports.workflows, form.name)
  if ('kind' in free) return refused(free)
  const definition = buildDefinition(form, 'workflow-' + crypto.randomUUID())
  const draft = await ports.workflows.create({ file: free.file, definition })
  if ('reason' in draft) return refused(inLibrary(draft))
  const published = await ports.workflows.publish({ ...baseOf(draft), version: 'v1' })
  if ('reason' in published) {
    await ports.workflows.remove(baseOf(draft))
    return refused(inLibrary(published))
  }
  return enable(ports, published, shown, form)
}

/** Der Entwurf in dem Stand, aus dem die nächste Fassung entsteht; `undo` stellt den vorigen wieder her. */
interface Prepared {
  readonly draft: WorkflowDocument
  undo(): Promise<unknown>
}

/** Ohne Entwurf entsteht einer neu; er bekommt die Kennung der Fassungen. */
async function newDraft(library: Library, file: string, next: WorkflowDefinition): Promise<Prepared | SetupProblem> {
  const draft = await library.create({ file, definition: next })
  return 'reason' in draft ? inLibrary(draft) : { draft, undo: () => library.remove(baseOf(draft)) }
}

/** Erst umbenennen, dann speichern: Ist der Name vergeben, bleibt alles, wie es war. */
async function changedDraft(
  library: Library,
  before: WorkflowDocument,
  file: string,
  next: WorkflowDefinition
): Promise<Prepared | SetupProblem> {
  const moved = file === before.file ? before : await library.rename({ ...baseOf(before), next: file })
  if ('reason' in moved) return inLibrary(moved)
  const back = async (current: WorkflowDocument) => {
    if (current.file !== before.file) await library.rename({ ...baseOf(current), next: before.file })
  }
  const draft = await library.save({ ...baseOf(moved), definition: next })
  if ('reason' in draft) {
    await back(moved)
    return inLibrary(draft)
  }
  const undo = async () => {
    const restored = await library.save({ ...baseOf(draft), definition: before.definition })
    if (!('reason' in restored)) await back(restored)
  }
  return { draft, undo }
}

async function prepareDraft(
  library: Library,
  entry: Entry | undefined,
  published: WorkflowDefinition,
  next: WorkflowDefinition
): Promise<Prepared | SetupProblem> {
  const free = next.name === published.name && entry ? entry : await fileFor(library, next.name)
  if ('kind' in free) return free
  const { file } = free
  if (!entry) return newDraft(library, file, next)
  const before = await library.open({ file: entry.file })
  if ('reason' in before) return inLibrary(before)
  // Was ein Mensch im Entwurf begonnen hat, veröffentlicht die Ansicht nicht mit.
  if (!sameContent(before.definition, published)) return { kind: 'draft' }
  return changedDraft(library, before, file, next)
}

/**
 * Ändern veröffentlicht eine neue Fassung und schaltet sie ein; ohne Änderung schaltet es die vorhandene ein. Die alte
 * Aktivierung setzt mit der neuen Fassung aus, auch wenn das Einschalten danach scheitert.
 */
export async function changeAutopilot(
  ports: SetupPorts,
  { id, entry, draft }: Pick<Autopilot, 'id' | 'entry' | 'draft'>,
  items: readonly Entry[],
  form: AutopilotForm,
  shown: readonly ShownRight[]
): Promise<SetupOutcome> {
  const current = await ports.workflows.open({ file: entry.file })
  if ('reason' in current) return refused(inLibrary(current), id)
  const next = buildDefinition(form, id)
  if (sameContent(next, current.definition)) return enable(ports, current, shown, form)
  if (!validateWorkflow(next).canPublish) return refused(inLibrary({ reason: 'invalid', entry: entry.file }), id)
  const prepared = await prepareDraft(ports.workflows, draft, current.definition, next)
  if ('kind' in prepared) return refused(prepared, id)
  const published = await ports.workflows.publish({ ...baseOf(prepared.draft), version: nextVersion(items, id) })
  if ('reason' in published) {
    await prepared.undo()
    return refused(inLibrary(published), id)
  }
  return enable(ports, published, shown, form)
}

export async function disableAutopilot(
  { workflowRuns }: SetupPorts,
  { id, activation }: Pick<Autopilot, 'id' | 'activation'>
): Promise<SetupOutcome> {
  if (!activation) return { ok: true, id }
  const done = await workflowRuns.deactivate({ file: activation.file })
  return 'reason' in done ? refused({ kind: 'run', reason: done.reason }, id) : { ok: true, id }
}

/** Fehlt der Entwurf, entsteht er archiviert aus der Fassung: Nur er kann den Workflow aus der Liste nehmen. */
async function archivedDraft(library: Library, entry: Entry) {
  const published = await library.open({ file: entry.file })
  if ('reason' in published) return published
  const { version: _version, settings, ...rest } = published.definition
  const definition = { ...rest, settings: { ...settings, archived: true } }
  const made = await library.create({ file: workflowFile(rest.name) ?? rest.id + '.bpmn', definition })
  const taken = 'reason' in made && made.reason === 'exists'
  return taken ? library.create({ file: rest.id + '.bpmn', definition }) : made
}

/** Entfernen schaltet aus und archiviert den Entwurf; die Fassungen und ihre Läufe bleiben. */
export async function removeAutopilot(ports: SetupPorts, autopilot: Autopilot): Promise<SetupOutcome> {
  const { id, draft, entry } = autopilot
  const off = await disableAutopilot(ports, autopilot)
  if (!off.ok) return off
  const done = draft
    ? await ports.workflows.archive({ ...baseOf(draft), archived: true })
    : await archivedDraft(ports.workflows, entry)
  return 'reason' in done ? refused(inLibrary(done), id) : { ok: true, id }
}
