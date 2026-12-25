import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { TerminalExit } from '@src/shared/terminal'
import { RECONNECT_AGAIN_AFTER_MS } from '@src/renderer/src/sessions/reconnect'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { titleOf } from '@src/renderer/src/sessions/status'
import { messagesFor } from '@src/shared/i18n'
import { sid, sids } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'
import { tid } from '@tests/fakes/terminal-id'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

let store: ReturnType<typeof useTerminalsStore>
let sessionPanes: ReturnType<typeof useSessionPanesStore>
let notices: ReturnType<typeof useNoticesStore>
let exit: (exit: TerminalExit) => void
beforeEach(() => {
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  store = useTerminalsStore()
  sessionPanes = useSessionPanesStore()
  notices = useNoticesStore()
  store.follow()
  exit = api.terminal.onExit.mock.calls[0]![0] as typeof exit
})

const lost = (sessionId: SessionId): TerminalExit => ({
  terminalId: tid(1),
  kind: 'attach',
  sessionId,
  exit: { kind: 'host-lost' },
  stopping: false
})

describe('Absturz des ConPTY-Helfers', () => {
  it('zeigt den Hinweis einmal, auch wenn mehrere Terminals zugleich verloren gehen', () => {
    for (const id of sids('a', 'b', 'c')) exit(lost(id))
    expect(notices.notice?.text).toContain('Verbindung zu den Terminals')
    const first = notices.notice
    notices.closeKind('window')
    exit(lost(sid('d')))
    expect(first).toBeDefined()
    expect(notices.notice).toBeUndefined()
  })

  it('hängt jedes verlorene Terminal von selbst neu an', () => {
    for (const id of sids('a', 'b')) exit(lost(id))
    expect(Object.fromEntries(store.attempts)).toEqual({ a: 1, b: 1 })
  })

  it('verbindet dasselbe Terminal höchstens einmal je Minute neu, davor bleibt der Fehler stehen', () => {
    vi.useFakeTimers()
    try {
      exit(lost(sid('a')))
      vi.advanceTimersByTime(RECONNECT_AGAIN_AFTER_MS - 1)
      exit(lost(sid('a')))
      expect(store.attempts.get(sid('a'))).toBe(1)
      vi.advanceTimersByTime(RECONNECT_AGAIN_AFTER_MS)
      exit(lost(sid('a')))
      expect(store.attempts.get(sid('a'))).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Ende eines Terminals und „Neu verbinden“ (infrastructure/27)', () => {
  const exited = (sessionId: SessionId, code: number): TerminalExit => ({
    terminalId: tid(1),
    kind: 'attach',
    sessionId,
    exit: { kind: 'exited', code, beforeOutput: false, killed: false },
    stopping: false
  })

  it('endet die Session im Vollbild von selbst, sagt ein Hinweis, warum die Ansicht wechselte; sonst nicht', async () => {
    exit(exited(sid('b'), 0))
    expect(notices.notice).toBeUndefined()
    await sessionPanes.open(sid('a'))
    exit(exited(sid('a'), 0))
    expect(store.openIds).toEqual([])
    expect(notices.notice?.text).toBe(messagesFor('de').environment.terminal.endedHere(titleOf(undefined)))
  })

  it('ein Ende mit Fehler hängt nicht von selbst neu an', () => {
    exit(exited(sid('a'), 2))
    expect(store.attempts.has(sid('a'))).toBe(false)
    expect(notices.notice).toBeUndefined()
  })

  it('„Neu verbinden“ startet den Helfer nur neu, wenn er darauf wartet; der Versuch zählt in jedem Fall', () => {
    store.buildStarted(sid('a'))
    store.retryAttach(sid('a'))
    expect(api.terminal.reconnect).not.toHaveBeenCalled()
    expect(store.attempts.get(sid('a'))).toBe(1)
    store.buildProgress(sid('a'), 'restart-blocked', 1)
    store.retryAttach(sid('a'))
    expect(api.terminal.reconnect).toHaveBeenCalledOnce()
    expect(store.attempts.get(sid('a'))).toBe(2)
  })
})
