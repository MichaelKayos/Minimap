import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { feature, session, snapshot, ticket } from '@tests/unit/builders'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { sid } from '@tests/fakes/session-id'

const T01 = '.scratch/alpha/issues/01-t.md'
const T02 = '.scratch/alpha/issues/02-t.md'

let workflow: ReturnType<typeof useWorkflowStateStore>
beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.snapshot = snapshot({
    features: [feature({ id: 'alpha', title: 'Alpha', path: '.scratch/alpha', sessions: ['s-2'] })],
    tickets: [
      ticket({ feature: 'alpha', number: '01', path: T01, sessions: ['alt'] }),
      ticket({ feature: 'alpha', number: '02', path: T02 })
    ]
  })
  // `s-1` hieß früher `alt` (replaces): Die Verknüpfung an #01 gilt ihr.
  useSessionsStore().sessions = [session({ id: 's-1', replaces: ['alt'] }), session({ id: 's-2' })]
  const api = fakeApi()
  api.workflow.update.mockImplementation(({ path }: { path: string }) =>
    Promise.resolve({ kind: 'saved', ticket: workflow.tickets.find((one) => one.path === path)! })
  )
  api.workflow.linkFeatureSession.mockResolvedValue({ kind: 'saved' })
  api.workflow.unlinkFeatureSession.mockResolvedValue({ kind: 'saved' })
})

const texts = (): string[] => useNoticesStore().items.map(({ text }) => text)

describe('Verknüpfung ändern (sessions/55)', () => {
  it('hängt von einem Ticket ans Feature um: erst die neue, dann die alte unter allen IDs', async () => {
    const api = fakeApi()
    expect(await useWorkflowWritesStore().relinkSession(sid('s-1'), { feature: 'alpha' })).toBe(true)
    expect(api.workflow.linkFeatureSession).toHaveBeenCalledWith({ feature: 'alpha', sessionId: 's-1' })
    expect(api.workflow.update).toHaveBeenCalledWith(
      expect.objectContaining({ path: T01, change: { kind: 'unlinkSession', sessionIds: ['s-1', 'alt'] } })
    )
    expect(api.workflow.linkFeatureSession.mock.invocationCallOrder[0]!).toBeLessThan(
      api.workflow.update.mock.invocationCallOrder[0]!
    )
    expect(texts()).toContain('Die Session ist jetzt mit Alpha verknüpft.')
  })

  it('hängt vom Feature an ein Ticket um und nimmt sie sofort vom Feature', async () => {
    const api = fakeApi()
    expect(await useWorkflowWritesStore().relinkSession(sid('s-2'), { path: T02 })).toBe(true)
    expect(api.workflow.unlinkFeatureSession).toHaveBeenCalledWith({ feature: 'alpha', sessionIds: ['s-2'] })
    expect(workflow.features[0]!.sessions).toEqual([])
  })

  it('löst ohne Ziel jede Verknüpfung', async () => {
    const api = fakeApi()
    expect(await useWorkflowWritesStore().relinkSession(sid('s-1'))).toBe(true)
    expect(api.workflow.linkFeatureSession).not.toHaveBeenCalled()
    expect(api.workflow.update).toHaveBeenCalledWith(
      expect.objectContaining({ path: T01, change: { kind: 'unlinkSession', sessionIds: ['s-1', 'alt'] } })
    )
    expect(texts()).toContain('Die Session ist nicht mehr verknüpft.')
  })

  it('scheitert die neue Verknüpfung, bleibt die alte', async () => {
    const api = fakeApi()
    api.workflow.linkFeatureSession.mockResolvedValue({ kind: 'refused', reason: 'outside' })
    const writes = useWorkflowWritesStore()
    expect(await writes.relinkSession(sid('s-1'), { feature: 'alpha' })).toBe(false)
    expect(api.workflow.update).not.toHaveBeenCalled()
    // Nicht gemerkt: ein späteres Wiederholen hinge sie doppelt an.
    expect(writes.failedLinks).toEqual([])
    expect(api.workflow.rememberLink).not.toHaveBeenCalled()
    expect(texts()).toContain('Die neue Verknüpfung ließ sich nicht schreiben; die bisherige bleibt.')
  })

  it('scheitert das Lösen, sagt ein Hinweis es', async () => {
    fakeApi().workflow.unlinkFeatureSession.mockResolvedValue({ kind: 'refused', reason: 'gone' })
    expect(await useWorkflowWritesStore().relinkSession(sid('s-2'), { path: T02 })).toBe(false)
    expect(texts()).toContain('Die bisherige Verknüpfung ließ sich nicht lösen.')
  })

  it('schon dort und nirgends sonst: nichts geschrieben', async () => {
    const api = fakeApi()
    expect(await useWorkflowWritesStore().relinkSession(sid('s-2'), { feature: 'alpha' })).toBe(true)
    expect(api.workflow.linkFeatureSession).not.toHaveBeenCalled()
    expect(api.workflow.unlinkFeatureSession).not.toHaveBeenCalled()
  })
})
