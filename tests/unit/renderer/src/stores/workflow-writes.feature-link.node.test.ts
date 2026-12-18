import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { feature, snapshot } from '@tests/unit/builders'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import { sid } from '@tests/fakes/session-id'

let workflow: ReturnType<typeof useWorkflowStateStore>
beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.snapshot = snapshot({ features: [feature({ id: 'alpha', title: 'Alpha', path: '.scratch/alpha' })] })
})

describe('Session ans Feature (sessions/54)', () => {
  it('schreibt über den Hauptprozess und zeigt die Session sofort am Feature', async () => {
    fakeApi().workflow.linkFeatureSession.mockResolvedValue({ kind: 'saved' })
    expect(await useWorkflowWritesStore().relinkSession(sid('s-1'), { feature: 'alpha' })).toBe(true)
    expect(fakeApi().workflow.linkFeatureSession).toHaveBeenCalledWith({ feature: 'alpha', sessionId: 's-1' })
    expect(workflow.features[0]!.sessions).toEqual(['s-1'])
    expect(useNoticesStore().items.map(({ text }) => text)).toContain('Die Session ist jetzt mit Alpha verknüpft.')
  })

  it('merkt eine gescheiterte Verknüpfung mit dem Ordner des Features und wiederholt sie ans Feature', async () => {
    const writes = useWorkflowWritesStore()
    fakeApi().workflow.linkFeatureSession.mockResolvedValue({ kind: 'refused', reason: 'outside' })
    expect(await writes.writeLink({ feature: 'alpha', sessionId: sid('s-2') })).toBe(false)
    const remembered = { sessionId: 's-2', path: '.scratch/alpha', feature: true }
    expect(writes.failedLinks).toEqual([remembered])
    expect(fakeApi().workflow.rememberLink).toHaveBeenCalledWith(remembered)

    fakeApi().workflow.linkFeatureSession.mockResolvedValue({ kind: 'saved' })
    writes.retryLink(sid('s-2'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(fakeApi().workflow.linkFeatureSession).toHaveBeenLastCalledWith({ feature: 'alpha', sessionId: 's-2' })
    expect(writes.failedLinks).toEqual([])
    expect(fakeApi().workflow.forgetLink).toHaveBeenCalledWith({ sessionId: 's-2' })
  })

  it('ein unbekanntes Feature: nichts geschrieben, nichts gemerkt', async () => {
    const writes = useWorkflowWritesStore()
    expect(await writes.relinkSession(sid('s-3'), { feature: 'fehlt' })).toBe(false)
    fakeApi().workflow.linkFeatureSession.mockResolvedValue({ kind: 'refused', reason: 'gone' })
    expect(await writes.writeLink({ feature: 'fehlt', sessionId: sid('s-3') })).toBe(false)
    expect(writes.failedLinks).toEqual([])
  })
})
