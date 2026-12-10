import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { TerminalExit } from '../../../../../src/shared/terminal'
import { RECONNECT_AGAIN_AFTER_MS } from '../../../../../src/renderer/src/sessions/reconnect'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useNoticesStore } from '../../../../../src/renderer/src/stores/notices'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

let store: ReturnType<typeof useTerminalsStore>
let notices: ReturnType<typeof useNoticesStore>
let exit: (exit: TerminalExit) => void
beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  notices = useNoticesStore()
  store.follow()
  exit = api.terminal.onExit.mock.calls[0]![0] as typeof exit
})

const lost = (sessionId: string): TerminalExit => ({ sessionId, exit: { kind: 'host-lost' }, stopping: false })

describe('Absturz des ConPTY-Helfers', () => {
  it('zeigt den Hinweis einmal, auch wenn mehrere Terminals zugleich verloren gehen', () => {
    for (const id of ['a', 'b', 'c']) exit(lost(id))
    expect(notices.notice?.text).toContain('Verbindung zu den Terminals')
    const first = notices.notice
    notices.closeKind('window')
    exit(lost('d'))
    expect(first).toBeDefined()
    expect(notices.notice).toBeUndefined()
  })

  it('hängt jedes verlorene Terminal von selbst neu an', () => {
    for (const id of ['a', 'b']) exit(lost(id))
    expect(Object.fromEntries(store.attempts)).toEqual({ a: 1, b: 1 })
  })

  it('verbindet dasselbe Terminal höchstens einmal je Minute neu, davor bleibt der Fehler stehen', () => {
    vi.useFakeTimers()
    try {
      exit(lost('a'))
      vi.advanceTimersByTime(RECONNECT_AGAIN_AFTER_MS - 1)
      exit(lost('a'))
      expect(store.attempts.get('a')).toBe(1)
      vi.advanceTimersByTime(RECONNECT_AGAIN_AFTER_MS)
      exit(lost('a'))
      expect(store.attempts.get('a')).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
