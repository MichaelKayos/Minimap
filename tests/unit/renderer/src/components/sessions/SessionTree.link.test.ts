import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { feature, session as buildSession, snapshot, ticket } from '@tests/unit/builders'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  buildSession({ id, title: `Titel ${id}`, status: 'running', location: 'background', lastActivity: NOW, ...extra })

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Ein Feature mit eigener Session und ein Ticket mit Session; dazu eine freie. */
async function tree() {
  const { wrapper, pinia } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useWorkflowStateStore(pinia).snapshot = snapshot({
    features: [feature({ id: 'alpha', title: 'Alpha', sessions: ['am-feature'] })],
    tickets: [
      ticket({ feature: 'alpha', number: '01', path: '.scratch/alpha/issues/01-t.md', sessions: ['am-ticket'] })
    ]
  })
  useSessionsStore(pinia).sessions = [session('am-feature'), session('am-ticket'), session('frei')]
  await flushPromises()
  const writes = useWorkflowWritesStore(pinia)
  const linkFeature = vi.spyOn(writes, 'linkFeatureSession').mockResolvedValue(true)
  const linkTicket = vi.spyOn(writes, 'linkSession').mockResolvedValue(true)
  return { wrapper, linkFeature, linkTicket }
}

/** Ein Zug mit einem gemeinsamen `DataTransfer`, wie im Browser. */
function dataTransfer(): DataTransfer {
  const data = new Map<string, string>()
  return {
    effectAllowed: 'all',
    dropEffect: 'none',
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    types: []
  } as unknown as DataTransfer
}

describe('SessionTree: Verknüpfen durch Ziehen (sessions/51)', () => {
  it('zeigt die Session am Feature unter seiner Überschrift vor dem Ticket', async () => {
    const { wrapper } = await tree()
    expect(wrapper.findAll('[role="treeitem"]').map((row) => row.attributes('data-key'))).toEqual([
      'f:alpha',
      's:am-feature',
      't:.scratch/alpha/issues/01-t.md',
      's:am-ticket',
      'f:loose',
      's:frei'
    ])
  })

  it('nur freie Sessions sind ziehbar; auf das Feature gezogen hängt sie dort', async () => {
    const { wrapper, linkFeature } = await tree()
    expect(wrapper.get('[data-key="s:frei"]').attributes('draggable')).toBe('true')
    expect(wrapper.get('[data-key="s:am-feature"]').attributes('draggable')).toBe('false')
    const transfer = dataTransfer()
    await wrapper.get('[data-key="s:frei"]').trigger('dragstart', { dataTransfer: transfer })
    expect(transfer.effectAllowed).toBe('link')
    const heading = wrapper.get('[data-key="f:alpha"]')
    await heading.trigger('dragover', { dataTransfer: transfer })
    expect(heading.classes()).toContain('drop-target')
    await heading.trigger('drop', { dataTransfer: transfer })
    expect(linkFeature).toHaveBeenCalledWith('alpha', 'frei')
    expect(heading.classes()).not.toContain('drop-target')
  })

  it('auf ein Ticket gezogen hängt sie am Ticket; „Ohne Ticket“ nimmt nichts auf', async () => {
    const { wrapper, linkTicket, linkFeature } = await tree()
    const transfer = dataTransfer()
    await wrapper.get('[data-key="s:frei"]').trigger('dragstart', { dataTransfer: transfer })
    await wrapper.get('[data-key="f:loose"]').trigger('drop', { dataTransfer: transfer })
    expect(linkFeature).not.toHaveBeenCalled()
    await wrapper.get('[data-key="s:frei"]').trigger('dragstart', { dataTransfer: transfer })
    await wrapper.get('[data-key="t:.scratch/alpha/issues/01-t.md"]').trigger('drop', { dataTransfer: transfer })
    expect(linkTicket).toHaveBeenCalledWith('.scratch/alpha/issues/01-t.md', 'frei')
  })
})
