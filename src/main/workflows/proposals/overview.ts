/** Was ein Agent vor einem Vorschlag liest (workflows/78): Autopiloten, Vorlagen, Workflows, Vorschläge. */
import { holderKey, type AccessHolder } from '../../../shared/agent-api/caller'
import type { AbsolutePath } from '../../../shared/brands'
import type { AutopilotTemplate } from '../../../shared/workflows/autopilot-template'
import { startFields } from '../../../shared/workflows/autopilots/form'
import { usableWorkflows } from '../../../shared/workflows/autopilots/library'
import { listAutopilots } from '../../../shared/workflows/autopilots/list'
import { factsOf, type Fact } from '../../../shared/workflows/facts'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { confidential } from '../../../shared/workflows/settings'
import { triggerOf } from '../../../shared/workflows/triggers'
import type { AutopilotOverview } from '../../ports/autopilot-proposals'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { createWorkflowLibrary } from '../library'
import { createWorkflowRuns } from '../runs'
import { createActivations } from '../triggers/storage'
import type { StoredProposal } from './storage'

type Library = ReturnType<typeof createWorkflowLibrary>

/** „label (label: done, fresh: true)“ */
function factLine({ kind, ...rest }: Fact): string {
  const details = Object.entries(rest).map(([key, value]) => `${key}: ${String(value)}`)
  return details.length ? `${kind} (${details.join(', ')})` : kind
}

const doneWhen = ({ nodes }: WorkflowDefinition): string[] =>
  nodes.flatMap(({ settings }) => factsOf(settings?.['completion'])?.conditions.map(factLine) ?? [])

function sourceOf(id: string, name: string, definition: WorkflowDefinition): AutopilotOverview['templates'][number] {
  const trigger = triggerOf(definition)
  return {
    id,
    name,
    ...(trigger && { trigger }),
    // Ein vertrauliches Feld füllt kein Ereignis; `required` sagt dann, dass aus dem Workflow keiner wird.
    startFields: startFields(definition).map((field) => ({
      name: field.name,
      type: field.type,
      required: (field.required === true && field.default === undefined) || confidential(field)
    })),
    doneWhen: doneWhen(definition)
  }
}

function proposalRow(entry: StoredProposal, holder: AccessHolder): AutopilotOverview['proposals'][number] {
  const { id, name, proposer, trigger, parallel, startsPerDay, existing, source } = entry
  const own = entry.holder === holderKey(holder)
  return { id, name, proposer, own, [source.kind]: source.id, trigger, parallel, startsPerDay, existing }
}

export async function autopilotOverview(
  parts: { data: WorkflowProfile; library: Library; templates: readonly AutopilotTemplate[] },
  environment: AbsolutePath,
  proposals: readonly StoredProposal[],
  holder: AccessHolder
): Promise<AutopilotOverview | { reason: 'unavailable' }> {
  const { data, library, templates } = parts
  const [listing, all] = await Promise.all([library.list(), library.documents()])
  const activations = createActivations(data, environment).read()
  if ('reason' in listing || 'reason' in all || !activations) return { reason: 'unavailable' }
  const definitions = new Map(all.documents.map(({ file, definition }) => [file, definition]))
  // Sind die Läufe nicht lesbar, fehlt nur, ob gerade einer läuft.
  const listed = createWorkflowRuns(data, environment).list()
  const runs = 'reason' in listed ? [] : listed.runs.map((run) => ({ run, usage: [] }))
  const active = activations.entries.map((entry) => ({
    ...entry,
    parallel: entry.parallel ?? 1,
    queued: entry.deferred?.length ?? 0
  }))
  return {
    autopilots: listAutopilots(listing.items, active, runs).map(({ id, entry, state, reason, trigger, activation }) => {
      const definition = definitions.get(entry.file)
      return {
        id,
        name: entry.name,
        state,
        ...(reason && { reason }),
        trigger,
        parallel: activation?.parallel ?? 1,
        startsPerDay: activation?.startsPerDay,
        doneWhen: definition ? doneWhen(definition) : []
      }
    }),
    templates: templates.map(({ id, name, definition }) => sourceOf(id, name, definition)),
    workflows: usableWorkflows(listing.items).flatMap(({ id, name, file }) => {
      const definition = definitions.get(file)
      return definition ? [sourceOf(id, name, definition)] : []
    }),
    proposals: proposals.map((entry) => proposalRow(entry, holder))
  }
}
