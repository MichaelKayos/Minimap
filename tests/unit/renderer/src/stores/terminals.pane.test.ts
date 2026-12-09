import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TerminalExit } from '../../../../../src/shared/terminal'
import { RECONNECT_AGAIN_AFTER_MS } from '../../../../../src/renderer/src/sessions/reconnect'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import { useNoticesStore } from '../../../../../src/renderer/src/stores/notices'

const api = vi.hoisted(() => {
  const listen = () => vi.fn()
  return {
    host: { id: 'win32' as const },
    terminal: { showElsewhere: vi.fn(), onShow: listen(), onExit: vi.fn() },
    sessions: {
      resume: vi.fn(),
      stop: vi.fn(),
      answerStop: vi.fn(),
      showMenu: vi.fn(),
      onMenuChosen: listen(),
      onProgress: listen(),
      onStopQuestion: listen()
    },
    newSession: { start: vi.fn(), onRequested: listen(), onDialogRequested: listen() },
    search: { onRequested: listen() },
    explorer: {
      showMenu: vi.fn(),
      onInsertChosen: listen(),
      onBesideChosen: listen(),
      onActivateChosen: listen(),
      onNewSessionChosen: listen(),
      onDeleteChosen: listen(),
      delete: vi.fn()
    },
    clipboard: { readText: vi.fn() },
    app: { onLeaveRequested: vi.fn(), answerLeave: vi.fn() },
    preview: { autoSave: vi.fn(() => Promise.resolve(false)), onAutoSaveChanged: listen() }
  }
})
vi.mock('../../../../../src/renderer/src/app/api', () => ({ api }))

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
