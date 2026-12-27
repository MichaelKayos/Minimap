/** Der Reiter „Autopiloten“ mit der echten Bibliothek, für die Tests der Ansicht (workflows/76). */
import { flushPromises } from '@vue/test-utils'
import { expect, vi } from 'vitest'
import AutopilotList from '@src/renderer/src/components/workflows/autopilots/AutopilotList.vue'
import { useWorkflowsStore } from '@src/renderer/src/stores/workflows'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { mergeSlots, type AutopilotTemplatesLoader } from '@src/renderer/src/frame/plugin-slots'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { autopilotProposals } from '@src/shared/contract/autopilot-proposals'
import type { AutopilotProposal } from '@src/shared/workflows/autopilots/proposal'
import { targets } from '@src/shared/provider-settings'
import { workflowRuns, type StartableAgent } from '@src/shared/contract/workflow-runs'
import { workflows } from '@src/shared/contract/workflows'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { autopilotWorld } from '@tests/support/autopilot-world'

export const event = (name: string) => ({ trigger: { kind: 'event', event: name } })

/** Eine laufende Erweiterung bringt die Vorlagen mit; welche, ist hier gleich. */
function contribute(templates: AutopilotTemplatesLoader) {
  const [id = ''] = usePluginStates().running.value
  usePluginSlotsStore().parts = [
    { id, slots: { ...mergeSlots([]), autopilotTemplates: [templates] }, capabilities: {} }
  ]
}

export async function setup(
  existing: WorkflowDefinition[] = [],
  templates?: AutopilotTemplatesLoader,
  agents: StartableAgent[] = [targets.direct, { ...targets.background, unattended: true }],
  proposed: AutopilotProposal[] = []
) {
  const world = autopilotWorld()
  const { ports, library, state } = world
  const api = createFakeApi()
  api.answer(workflows.list, library.list)
  api.answer(workflows.open, library.open)
  api.answer(workflows.create, (input) => library.create(input))
  api.answer(workflows.save, library.save)
  api.answer(workflows.rename, library.rename)
  api.answer(workflows.archive, library.archive)
  api.answer(workflows.remove, library.remove)
  api.answer(workflows.publish, ports.workflows.publish)
  const proposals = { open: proposed }
  /** Der Agent ändert, was offen ist; das Fenster erfährt es über das Ereignis. */
  const agentSets = async (open: AutopilotProposal[]) => {
    proposals.open = open
    api.emit('autopilotProposals.changed', open)
    await flushPromises()
  }
  api.answer(autopilotProposals.list, () => proposals.open)
  api.answer(autopilotProposals.discard, async ({ id, revision }) => {
    const found = proposals.open.find((one) => one.id === id)
    if (!found) return { reason: 'missing' as const }
    if (found.revision !== revision) return { reason: 'changed' as const }
    await agentSets(proposals.open.filter((one) => one !== found))
    return { ok: true as const }
  })
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.triggers, () => ({ actor: 'human:a', entries: state.entries }))
  api.answer(workflowRuns.agents, () => agents)
  api.answer(workflowRuns.preview, ports.workflowRuns.preview)
  api.answer(workflowRuns.activate, ports.workflowRuns.activate)
  api.answer(workflowRuns.deactivate, ports.workflowRuns.deactivate)
  for (const definition of existing) await world.publish(definition)
  const { wrapper } = mountWithApp(AutopilotList, { api, attach: true })
  if (templates) contribute(templates)
  else usePluginSlotsStore().parts = []
  await useWorkflowsStore().refresh()
  await flushPromises()
  const row = (id: string) => wrapper.get(`[data-autopilot="${id}"]`)
  const click = async (target: { trigger(name: string): Promise<void> }) => {
    await target.trigger('click')
    await vi.waitFor(async () => {
      await flushPromises()
      expect(wrapper.find('[aria-busy=true]').exists()).toBe(false)
    })
  }
  const button = (text: string) => {
    const found = wrapper.findAll('button').find((item) => item.text() === text)
    if (!found) throw new Error('kein Knopf ' + text)
    return found
  }
  return {
    ...world,
    api,
    proposals,
    agentSets,
    wrapper,
    row,
    click,
    button,
    primary: () => wrapper.get('button.primary')
  }
}
