/**
 * Die Vorschläge der Agenten (workflows/78) vom Tor bis zum Fenster: das echte Tor mit dem echten Dienst über Dateien
 * und App-Daten im Speicher, die Route eines Fensters und ein Laufmonitor derselben Umgebung.
 */
import { freeTickets } from '@tests/fakes/ticket-claims'
import { vi } from 'vitest'
import { agentApiHandlers, createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { routeAutopilotProposals } from '@src/main/ipc/routes/autopilot-proposals'
import type { AutopilotProposals } from '@src/main/ports/autopilot-proposals'
import type { Connection } from '@src/main/ports/connection'
import { createRunMonitor, createWorkflowLibrary } from '@src/main/workflows'
import { agentIdSchema, clientIdSchema, holderKey, type AccessHolder, type Caller } from '@src/shared/agent-api/caller'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { absolutePath } from '@src/shared/brands'
import { autopilotProposals as contract } from '@src/shared/contract/autopilot-proposals'
import type { CoreEventName } from '@src/shared/contract/events'
import { de } from '@src/shared/i18n/de'
import { targets } from '@src/shared/provider-settings'
import type { AutopilotTemplate } from '@src/shared/workflows/autopilot-template'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { fakePage } from '@tests/fakes/connection'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { memoryJournal } from '@tests/fakes/event-journal'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeViewWindows, noShow } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { workflowStores } from '@tests/fakes/workflow-profile'
import { done, workflow } from '@tests/support/autopilot-world'
import { routeHarness } from '@tests/support/route-harness'
import * as v from 'valibot'

export const HERE = absolutePath('/projekt')
export const OTHER = absolutePath('/anderes')
const client = (id: string) => v.parse(clientIdSchema, id)
export const codex: Caller = { kind: 'external', client: client('codex'), connection: 'a', environment: HERE }
export const gemini: Caller = { ...codex, client: client('gemini') }
export const elsewhere: Caller = { ...codex, environment: OTHER }
export const ours: Caller = { kind: 'minimap-agent', agentId: v.parse(agentIdSchema, 'minimap'), environment: HERE }

export const onMoved = { trigger: { kind: 'event', event: 'ticket.moved', where: { to: 'done' } } }
export const template: AutopilotTemplate = { id: 'pruefen', name: 'Prüfen', definition: workflow('Prüfen', onMoved) }

export function proposalHarness({
  templates = [template],
  off = [] as string[],
  names = { 'client:codex': 'Codex', 'client:gemini': 'Gemini', 'agent:minimap': 'Minimap' } as Record<string, string>,
  /** `null`: Niemand gibt darüber Auskunft. */
  unattended = (() => true) as (() => boolean) | null
} = {}) {
  const { workflows } = workflowStores()
  const files = memoryFiles({})
  const library = createWorkflowLibrary(files, HERE)
  const page = fakePage(1)
  const foreign = fakePage(2)
  const windows = [
    { page, environment: { path: HERE, name: 'projekt' } },
    { page: foreign, environment: { path: OTHER, name: 'anderes' } }
  ]
  let service: AutopilotProposals | undefined
  const route = routeHarness<Connection>((router) =>
    routeAutopilotProposals(
      router,
      {
        workflows,
        files,
        workflowActors: {
          agents: () => [{ ...targets.background, unattended: true }],
          unattended: unattended ?? undefined
        },
        contributions: { autopilotTemplates: () => [() => templates] },
        prompts: { filled: () => '' },
        language: { chosenLanguage: () => 'de' },
        platform: { id: 'linux' },
        registry: {
          environmentOf: (sender) => windows.find((one) => one.page.id === sender.id)?.environment ?? null,
          environmentPages: () => windows
        },
        connectProposals: (made) => void (service = made)
      },
      (event) => !off.includes(event)
    )
  )
  const granted = Object.fromEntries(Object.keys(names).map((key) => [key, 'control' as const]))
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({ [HERE]: granted, [OTHER]: granted })
  })
  const nameOf = (holder: AccessHolder) => names[holderKey(holder)] ?? '?'
  const gate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      ...noShow,
      views: fakeViewWindows().views,
      capture: fakeWindowCapture().capture,
      ecsModel: noEcsModel,
      autopilots: { proposals: () => service, nameOf },
      words: () => ({ page: de.sidebar.pageContext, status: de.status })
    }),
    access
  })
  const answer = (operation: string, input: unknown = {}, caller: Caller = codex) =>
    gate.answer({ operation, caller, input })
  const propose = (input: object, caller?: Caller) => answer('autopilots.propose', input, caller)
  /** Schlägt vor und gibt die Kennung; ein Grund lässt den Test scheitern. */
  async function proposed(input: object, caller?: Caller): Promise<string> {
    const made = (await propose(input, caller)) as { value?: { proposal: string }; reason?: string }
    if (!made.value) throw new Error(made.reason)
    return made.value.proposal
  }
  const listed = (from: Connection = page) => route.call(contract.list, undefined, from)

  async function publish(definition: WorkflowDefinition): Promise<void> {
    const draft = done(await library.create({ file: definition.name + '.bpmn', definition }))
    done(await library.publish({ file: draft.file, revision: draft.revision, version: '1' }))
  }

  const sink = recordingEvents()
  const journal = memoryJournal()
  const monitor = createRunMonitor({
    claimTicket: freeTickets,
    data: workflows,
    environment: HERE,
    library,
    executors: [{ available: () => true, execute: async () => ({ value: { kind: 'complete' } }) }],
    events: sink,
    authority: () => ({ allowed: true, level: 'full', connected: true, fingerprint: 'f' }),
    changed: vi.fn(),
    triggers: {
      now: () => 1_000_000,
      read: async () => 'baseline',
      refreshTickets: vi.fn(),
      latest: () => journal.events.at(-1)?.id,
      since: (cursor) => journal.since(cursor)
    }
  })
  async function deliver(name: CoreEventName, payload: Record<string, string>): Promise<void> {
    sink.publish(name as never, { environment: HERE, ...payload } as never)
    const event = sink.events.at(-1)
    if (!event) throw new Error('Ereignis fehlt')
    journal.deliver(event)
    await monitor.wake(event)
  }
  const runs = () => done(monitor.list()).items
  const activations = () => {
    const read = workflows.triggers.read()
    return 'reason' in read ? read : (read.value?.entries ?? [])
  }
  const world = { workflows, files, library, page, foreign, route, access, gate, monitor }
  return { ...world, answer, propose, proposed, listed, publish, deliver, runs, activations }
}
