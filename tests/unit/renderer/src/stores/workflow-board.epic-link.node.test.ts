import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { useWorkflowWritesStore } from '@src/renderer/src/stores/workflow-writes'
import type { SessionLink } from '@src/renderer/src/sessions/dialog-preset'
import type { SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

// „Neue Session in diesem Epic“ (kosten/13): Nach dem Start merkt sich die App die Session lokal beim Epic.
let started: (link: SessionLink, sessionId: SessionId) => void

beforeEach(() => {
  setActivePinia(createPinia())
  fakeApi().workflow.linkEpicSession.mockResolvedValue({ kind: 'saved' })
  // Ohne Stand der Einstellungen meldete `follow` einen Lesefehler; hier zählt nur, wer nach dem Start schreibt.
  fakeApi().workflow.config.mockResolvedValue({ source: 'local' } as never)
  const register = vi.spyOn(useNewSessionStore(), 'onTicketSessionStarted')
  useWorkflowBoardStore().follow()
  started = register.mock.calls[0]![0]
})

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('Verknüpfung nach dem Start aus einem Epic', () => {
  it('schreibt die ID der gestarteten Session zum Epic und nichts ins Repo', async () => {
    const writeLink = vi.spyOn(useWorkflowWritesStore(), 'writeLink')
    started({ epic: 'farm' }, sid('neu'))
    await flush()
    expect(fakeApi().workflow.linkEpicSession).toHaveBeenCalledWith({ epic: 'farm', sessionId: 'neu' })
    expect(writeLink).not.toHaveBeenCalled()
  })

  it('ein Ticket geht wie bisher über `writeLink`, nicht in die Epic-Liste', async () => {
    const writeLink = vi.spyOn(useWorkflowWritesStore(), 'writeLink').mockResolvedValue(true)
    started({ path: '.scratch/a/issues/01-t.md' }, sid('neu'))
    await flush()
    expect(writeLink).toHaveBeenCalledWith({ path: '.scratch/a/issues/01-t.md', sessionId: 'neu' })
    expect(fakeApi().workflow.linkEpicSession).not.toHaveBeenCalled()
  })

  it('scheitert das Merken, sagt es ein Hinweis; die Session läuft weiter', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const notice = vi.spyOn(useNoticesStore(), 'showNotice')
    fakeApi().workflow.linkEpicSession.mockResolvedValueOnce({ kind: 'failed' })
    started({ epic: 'farm' }, sid('a'))
    fakeApi().workflow.linkEpicSession.mockRejectedValueOnce(new Error('weg'))
    started({ epic: 'farm' }, sid('b'))
    await flush()
    expect(notice).toHaveBeenCalledTimes(2)
    expect(notice).toHaveBeenCalledWith(expect.stringContaining('Epic'))
  })
})
