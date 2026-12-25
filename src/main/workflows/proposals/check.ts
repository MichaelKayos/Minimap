/**
 * Die Prüfung eines Vorschlags (workflows/78), mit denselben Regeln wie der Dialog und das Einschalten: Ereignis,
 * Filter, Eingaben, Modell, Anbieter, Kreise und Geheimnisse. Alles in der Eingabe ist fremd. Sie liest nur; jeder
 * Grund sagt dem Agenten, was er ändern muss.
 */
import * as v from 'valibot'
import { fitsWhere } from '../../../shared/contract/events/fits-where'
import { whereSchema } from '../../../shared/contract/events/where'
import type { StartableAgent } from '../../../shared/contract/workflow-runs'
import type { Refused } from '../../../shared/file-problem'
import type { AutopilotTemplate } from '../../../shared/workflows/autopilot-template'
import { withAgent } from '../../../shared/workflows/autopilots/agent'
import { buildDefinition, missingFields, startFields, withInputs } from '../../../shared/workflows/autopilots/form'
import { takesExisting } from '../../../shared/workflows/autopilots/existing'
import { freeFile, usableWorkflows } from '../../../shared/workflows/autopilots/library'
import { listensToPulls } from '../../../shared/workflows/autopilots/list'
import type { AutopilotProposal, EventTrigger } from '../../../shared/workflows/autopilots/proposal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { isCoreName } from '../../../shared/workflows/trigger-events'
import { fitsInputs } from '../../../shared/workflows/trigger-inputs'
import { triggerOf, triggerSchema } from '../../../shared/workflows/triggers'
import { validateWorkflow } from '../../../shared/workflows/validation'
import type { ProposalInput, ProposalReason } from '../../ports/autopilot-proposals'
import type { createWorkflowLibrary } from '../library'
import { circular } from '../triggers/cycles'
import { startsAlone, withCalls } from '../with-calls'
import { valuesBefore } from '../triggers/event-inputs'

type Library = Pick<ReturnType<typeof createWorkflowLibrary>, 'list' | 'version'>
type Refusal = Refused<ProposalReason>
type Checked = Pick<AutopilotProposal, 'name' | 'source' | 'trigger'>

interface CheckParts {
  readonly library: Library
  readonly templates: readonly AutopilotTemplate[]
  readonly agents: readonly StartableAgent[]
  readonly unattended: (definitions: readonly WorkflowDefinition[]) => boolean
  /** Ob das Ereignis zum Katalog gehört, also seine Erweiterung läuft. */
  readonly accepts: (event: string) => boolean
  /** Die eingeschalteten Workflows; über sie könnte er sich selbst auslösen. */
  readonly active: readonly WorkflowDefinition[]
}

const refuse = (reason: ProposalReason): Refusal => ({ reason })

async function sourceOf(
  { name: _name, template, workflow }: ProposalInput,
  { library, templates, agents }: CheckParts
): Promise<{ source: Checked['source']; definition: WorkflowDefinition } | Refusal> {
  if ((template === undefined) === (workflow === undefined)) return refuse('unknown-source')
  if (template !== undefined) {
    const found = templates.find(({ id }) => id === template)
    if (!found) return refuse('unknown-source')
    const definition = withAgent(found.definition, agents)
    return definition ? { source: { kind: 'template', id: template }, definition } : refuse('not-unattended')
  }
  const listing = await library.list()
  if ('reason' in listing) return refuse('unavailable')
  const entry = usableWorkflows(listing.items).find(({ id }) => id === workflow)
  if (!entry?.version) return refuse('unknown-source')
  const doc = await library.version({ id: entry.id, version: entry.version })
  if ('reason' in doc) return refuse('invalid-workflow')
  return { source: { kind: 'workflow', id: entry.id }, definition: doc.definition }
}

/** Der Name wird zur Datei des Workflows; frei ist er nach derselben Regel wie beim Einrichten (`freeFile`). */
async function nameProblem(name: string, library: Library): Promise<ProposalReason | undefined> {
  const listing = await library.list()
  if ('reason' in listing) return 'unavailable'
  const free = freeFile(name, listing)
  if ('file' in free) return undefined
  return free.reason === 'taken' ? 'name-taken' : 'invalid-name'
}

/** Die Umgebung setzt der Auslöser selbst; ein Filter darauf passt nie zu etwas anderem. */
function filterFits(event: EventTrigger['event'], where: unknown): boolean {
  if (where === undefined) return true
  const parsed = v.safeParse(whereSchema, where)
  return parsed.success && !('environment' in parsed.output) && fitsWhere(event, parsed.output)
}

type RawTrigger = Pick<NonNullable<ProposalInput['trigger']>, 'event' | 'where' | 'inputs'>

/** Der eigene Auslöser der Quelle, ohne `owner`: Zuständig wird, wer einschaltet. */
function ownTrigger(definition: WorkflowDefinition): RawTrigger | undefined {
  const own = triggerOf(definition)
  if (own?.kind !== 'event') return undefined
  const { event, where, inputs } = own
  return { event, ...(where && { where: { ...where } }), ...(inputs && { inputs }) }
}

function triggerFor(
  given: RawTrigger | undefined,
  definition: WorkflowDefinition,
  accepts: CheckParts['accepts']
): EventTrigger | Refusal {
  const raw = given ?? ownTrigger(definition)
  if (!raw || !isCoreName(raw.event) || !accepts(raw.event)) return refuse('unknown-event')
  if (!filterFits(raw.event, raw.where)) return refuse('invalid-filter')
  const parsed = v.safeParse(triggerSchema, { kind: 'event', ...raw })
  if (!parsed.success || parsed.output.kind !== 'event') return refuse('invalid-inputs')
  if (!fitsInputs(parsed.output, startFields(definition))) return refuse('invalid-inputs')
  const trigger = withInputs(parsed.output, definition)
  if (trigger.kind !== 'event') return refuse('unknown-event')
  return missingFields({ trigger, source: definition }).length ? refuse('missing-inputs') : trigger
}

/** Beide Angaben gelten nur an Pull Requests; der Dialog zeigt sie sonst nicht. */
const optionsFit = ({ startsPerDay, existing }: ProposalInput, trigger: EventTrigger) =>
  (startsPerDay === undefined || listensToPulls(trigger)) && (!existing || takesExisting(trigger))

async function definitionProblem(
  definition: WorkflowDefinition,
  { library, unattended, active }: CheckParts
): Promise<ProposalReason | undefined> {
  if (!validateWorkflow(definition).canPublish) return 'invalid-workflow'
  if (!valuesBefore(definition)) return 'missing-inputs'
  if (circular(definition, [...active])) return 'could-loop'
  const all = await withCalls(definition, library)
  if (!all) return 'invalid-workflow'
  return startsAlone(all, unattended) ? undefined : 'not-unattended'
}

/** Der geprüfte Vorschlag, oder der erste Grund dagegen. */
export async function checkProposal(input: ProposalInput, parts: CheckParts): Promise<Checked | Refusal> {
  const name = input.name.trim()
  const badName = await nameProblem(name, parts.library)
  if (badName) return refuse(badName)
  const found = await sourceOf(input, parts)
  if ('reason' in found) return found
  const trigger = triggerFor(input.trigger, found.definition, parts.accepts)
  if ('reason' in trigger) return trigger
  if (!optionsFit(input, trigger)) return refuse('invalid-pull-options')
  const definition = buildDefinition({ name, trigger, source: found.definition }, 'workflow-proposal')
  const problem = await definitionProblem(definition, parts)
  return problem ? refuse(problem) : { name, source: found.source, trigger }
}
