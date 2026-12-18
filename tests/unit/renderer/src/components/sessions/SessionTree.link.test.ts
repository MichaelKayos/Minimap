import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { feature, session as buildSession, snapshot, ticket } from '@tests/unit/builders'
import type { Session } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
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
  const relink = vi.spyOn(writes, 'relinkSession').mockResolvedValue(true)
  return { wrapper, relink }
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

describe('SessionTree: Verknüpfen durch Ziehen (sessions/54, sessions/55)', () => {
  it('zeigt die Session am Feature unter seiner Überschrift vor dem Ticket', async () => {
    const { wrapper } = await tree()
    expect(wrapper.findAll('[role="treeitem"]').map((row) => row.attributes('data-key'))).toEqual([
      'f:alpha',
      's:am-feature',
      't:.scratch/alpha/issues/01-t.md',
      's:am-ticket',
      'f:loose',
      's:frei',
      'f:terminals'
    ])
  })

  it('auch verknüpfte Sessions sind ziehbar; auf das Feature gezogen hängt sie dort', async () => {
    const { wrapper, relink } = await tree()
    expect(wrapper.get('[data-key="s:frei"]').attributes('draggable')).toBe('true')
    expect(wrapper.get('[data-key="s:am-feature"]').attributes('draggable')).toBe('true')
    const transfer = dataTransfer()
    await wrapper.get('[data-key="s:frei"]').trigger('dragstart', { dataTransfer: transfer })
    // Verknüpfen mit einem Feature oder in die rechte Seitenleiste verschieben.
    expect(transfer.effectAllowed).toBe('linkMove')
    const heading = wrapper.get('[data-key="f:alpha"]')
    await heading.trigger('dragover', { dataTransfer: transfer })
    expect(heading.classes()).toContain('drop-target')
    await heading.trigger('drop', { dataTransfer: transfer })
    expect(relink).toHaveBeenCalledWith('frei', { feature: 'alpha' })
    expect(heading.classes()).not.toContain('drop-target')
  })

  it('auf ein Ticket gezogen hängt sie am Ticket; auf „Ohne Ticket“ gezogen ist sie gelöst', async () => {
    const { wrapper, relink } = await tree()
    const transfer = dataTransfer()
    await wrapper.get('[data-key="s:am-ticket"]').trigger('dragstart', { dataTransfer: transfer })
    await wrapper.get('[data-key="f:loose"]').trigger('drop', { dataTransfer: transfer })
    expect(relink).toHaveBeenCalledWith('am-ticket')
    await wrapper.get('[data-key="s:frei"]').trigger('dragstart', { dataTransfer: transfer })
    await wrapper.get('[data-key="t:.scratch/alpha/issues/01-t.md"]').trigger('drop', { dataTransfer: transfer })
    expect(relink).toHaveBeenCalledWith('frei', { path: '.scratch/alpha/issues/01-t.md' })
  })
})

describe('SessionTree: „Neue Session hier starten“', () => {
  it('startet am Feature, am Ticket oder ohne Verknüpfung', async () => {
    const { wrapper } = await tree()
    for (const key of ['f:alpha', 't:.scratch/alpha/issues/01-t.md', 'f:loose']) {
      await wrapper.get(`[data-key="${key}"]`).trigger('contextmenu')
      const start = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Neue Session hier starten')!
      await start.trigger('click')
    }
    expect(wrapper.emitted('new-feature-session')).toEqual([['alpha']])
    expect(wrapper.emitted('new-ticket-session')).toEqual([['.scratch/alpha/issues/01-t.md']])
    expect(wrapper.emitted('new-session')).toEqual([[]])
  })
})

describe('SessionTree: Verknüpfen im Kontextmenü (sessions/55)', () => {
  it('„Verknüpfung ändern …“ an einer verknüpften, „Verknüpfen …“ an einer freien Session öffnet die Auswahl', async () => {
    const { wrapper } = await tree()
    await wrapper.get('[data-key="s:am-ticket"]').trigger('contextmenu')
    const change = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Verknüpfung ändern …')!
    await change.trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'link', sessionId: 'am-ticket' })
    await wrapper.get('[data-key="s:frei"]').trigger('contextmenu')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toContain('Verknüpfen …')
  })
})

// Vorher E2E in 14c-feld-verschieben-und-einmal, Fall „Session-Baum: … im Feld …“ (testing/47).
describe('SessionTree: eine Session im Feld (app-rahmen/39)', () => {
  it('trägt „im Feld“ im Namen der Zeile und bleibt ziehbar, für die rechte Seitenleiste', async () => {
    const { wrapper } = await tree()
    await useViewStore().navigate({ type: 'show', content: { kind: 'session', id: sid('frei'), reading: false } })
    await flushPromises()
    const row = wrapper.get('[data-key="s:frei"]')
    expect(row.attributes('aria-label')).toMatch(/, im Feld$/)
    expect(row.attributes('aria-disabled')).toBeUndefined()
    expect(row.attributes('draggable')).toBe('true')
  })
})
