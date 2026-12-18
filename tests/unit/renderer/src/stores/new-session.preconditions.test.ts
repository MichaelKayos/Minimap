import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { snapshot, ticket as buildTicket } from '../../../builders'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { TicketLink } from '@src/renderer/src/sessions/dialog-preset'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { sid } from '@tests/fakes/session-id'
import { targets } from '@src/shared/provider-settings'

let api: FakeApi
let newSessions: ReturnType<typeof useNewSessionStore>
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  newSessions = useNewSessionStore()
})
describe('Voraussetzungen für den Start einer Session', () => {
  it('startet nicht, wenn der bestätigte Auftrag nicht gesichert wurde', async () => {
    const ticket: TicketLink = { path: '.scratch/alpha/issues/01-t.md', stage: 'build' }
    useWorkflowStateStore().snapshot = snapshot({ tickets: [buildTicket({ path: ticket.path, hash: 'abc' })] })
    api.workflow.beginAssignment.mockResolvedValue(false)
    await newSessions.startNewSession(undefined, ticket)
    expect(api.workflow.beginAssignment).toHaveBeenCalledWith({ path: ticket.path, hash: 'abc' })
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
  it.each(['direct', 'folder', 'last', 'missing'] as const)(
    'startet bei %s nicht ungefragt den Hintergrundanbieter',
    async (mode) => {
      const value = {
        primary: mode === 'direct' ? targets.direct : targets.background,
        folder: mode === 'folder' ? targets.chat : null,
        last: mode === 'last' ? targets.direct : null,
        remember: true,
        direct: true,
        disabled: [],
        file: null,
        policy: null
      }
      api.providers.preferences.mockResolvedValue(mode === 'missing' ? { reason: 'storage' } : { value })
      api.providers.targets.mockResolvedValue(Object.values(targets))
      api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('falsch') })
      await newSessions.startNewSession()
      expect(api.newSession.start).not.toHaveBeenCalled()
      expect(useDialogsStore().open?.kind).toBe('new-session')
    }
  )
})
