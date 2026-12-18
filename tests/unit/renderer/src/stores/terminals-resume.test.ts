import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { ResumeSessionResult, Session } from '@src/shared/session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { session as buildSession } from '../../../builders'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
let store: ReturnType<typeof useTerminalsStore>
let mainView: ReturnType<typeof useViewStore>

const session = (location: Session['location']): Session => buildSession({ id: 'a', location, title: 'Titel a' })

beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  mainView = useViewStore()
})

describe('Fortsetzen aus der Leseansicht', () => {
  it('hängt das Terminal erst an, wenn das Fortsetzen entschieden ist, und dann gleich im Feld', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await store.openSession(session('nowhere'))
    expect(mainView.activeReading).toBe('a')

    const resumed = store.resume(sid('a'))
    // Die Liste meldet sie schon im Hintergrund, bevor das Fortsetzen antwortet.
    store.syncWithSessions([session('background')])
    // Kein zweites, verstecktes Terminal neben der Leseansicht: Es baute sich sonst später neu auf.
    expect(store.openIds).toEqual([])
    expect(mainView.activeReading).toBe('a')

    answer({ outcome: 'resumed' })
    await resumed
    await vi.waitFor(() => expect(mainView.activeTerminal).toBe('a'))
    expect(store.openIds).toEqual(['a'])
    expect(store.attempts.get(sid('a')) ?? 0).toBe(0)
  })

  it('scheitert das Fortsetzen, entsteht auch danach kein Terminal aus der Liste', async () => {
    let answer: (result: ResumeSessionResult) => void = () => {}
    api.sessions.resume.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await store.openSession(session('nowhere'))
    const resumed = store.resume(sid('a'))
    store.syncWithSessions([session('background')])
    answer({ outcome: 'failed', failure: { kind: 'gone', message: 'weg' } })
    await resumed
    expect(store.openIds).toEqual([])
    expect(mainView.activeReading).toBe('a')
  })
})
