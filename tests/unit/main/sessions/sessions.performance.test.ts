/**
 * Leistungsvertrag der Sessionliste (sessions/49, Konvention terminal/53): zählt
 * Vorgänge mit falscher Uhr, misst nie Zeit.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { Session, SessionList } from '@src/shared/session'
import type { SessionService } from '@src/main/sessions'
import { absolutePath } from '@src/shared/brands'
import { sessions as contract } from '@src/shared/contract/sessions'
import { sid } from '@tests/fakes/session-id'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { fakePage } from '@tests/fakes/connection'

afterEach(() => {
  vi.useRealTimers()
})

describe('Leistungsvertrag: Sendungen der Sessionliste je Änderung', () => {
  /**
   * Ein Fenster, das die Sendungen zählt; das Lesen der Liste dauert `readMs`.
   * Gezählt wird erst nach dem ersten Stand: Die Abfrage des Status, die er
   * startet, meldet selbst eine Änderung. Jedes Lesen findet etwas Neues, außer mit `still`.
   */
  async function counted(readMs = 0, { still = false } = {}) {
    vi.useFakeTimers()
    const sent: SessionList[] = []
    const page = {
      ...fakePage(1),
      send: (channel: string, value: SessionList) => {
        if (channel === contract.changed.channel) sent.push(value)
      },
      isClosed: () => false
    } as unknown as Page
    const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
    const listed = { sessionId: sid('eine'), cwd: absolutePath('/projekte/nordlicht'), summary: '', lastModified: 1 }
    const slowList = async () => {
      if (readMs) await new Promise((resolve) => setTimeout(resolve, readMs))
      return [listed]
    }
    let reads = 0
    const project = (_root: string, row: Session) => ({ ...row, title: still ? 'gleich' : `Lesen ${++reads}` })
    const fakes = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage], slowList, {
      sessionRegister: { reports: { listing: () => project } } as unknown as SessionService
    })
    fakes.sessions.schedulePush()
    await vi.advanceTimersByTimeAsync(10_000)
    sent.length = 0
    return { ...fakes, sent }
  }

  it('fragt geänderte IDs einmal je Sendung ab, gleicht nach 45 Sekunden und bei einem erneuten Durchgang alles ab', async () => {
    const { sessions, data, changed } = await counted()
    const full = vi.spyOn(data, 'listSessions')
    const single = vi.spyOn(data, 'getSessionInfo')
    const first = sid('erste')
    const second = sid('zweite')
    changed({ kind: 'metadata', sessionId: first })
    changed({ kind: 'append', sessionId: first })
    changed({ kind: 'archive', sessionId: second })
    changed({ kind: 'subagents', sessionId: sid('dritte') })
    await vi.advanceTimersByTimeAsync(34_000)
    expect(single.mock.calls).toEqual([[first], [second]])
    expect(full).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(full).toHaveBeenCalledOnce()
    changed()
    await vi.advanceTimersByTimeAsync(500)
    sessions.dispose()
    expect(full).toHaveBeenCalledTimes(2)
  })

  it('ein gleicher Stand geht nicht noch einmal hinaus, außer das Fenster fragte selbst oder jemand wartet darauf', async () => {
    const { sessions, sent } = await counted(0, { still: true })
    sessions.schedulePush()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sent).toEqual([])
    await sessions.environmentList(absolutePath('/projekte/nordlicht'))
    sessions.schedulePush()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sent).toHaveLength(1)
    await sessions.pushNow()
    expect(sent).toHaveLength(2)
    sessions.dispose()
  })

  it('zehn Änderungen innerhalb von 100 ms ergeben eine Sendung', async () => {
    const { sessions, sent } = await counted()
    for (let i = 0; i < 10; i++) {
      sessions.schedulePush()
      await vi.advanceTimersByTimeAsync(10)
    }
    await vi.advanceTimersByTimeAsync(1_000)
    sessions.dispose()
    expect(sent).toHaveLength(1)
  })

  it('eine Session, die zwei Sekunden lang alle 50 ms schreibt, ergibt acht Sendungen', async () => {
    const { sessions, sent } = await counted()
    for (let elapsed = 0; elapsed < 2_000; elapsed += 50) {
      sessions.schedulePush()
      await vi.advanceTimersByTimeAsync(50)
    }
    await vi.advanceTimersByTimeAsync(1_000)
    sessions.dispose()
    expect(sent).toHaveLength(8)
  })

  it('Änderungen während eines langen Lesens ergeben genau eine Sendung danach', async () => {
    const { sessions, sent } = await counted(1_000)
    sessions.invalidateSessionMetadata()
    await vi.advanceTimersByTimeAsync(300)
    for (let i = 0; i < 5; i++) sessions.invalidateSessionMetadata()
    await vi.advanceTimersByTimeAsync(5_000)
    sessions.dispose()
    expect(sent).toHaveLength(2)
  })

  it('pushNow nach einer gesammelten Änderung sendet einmal, nicht zweimal', async () => {
    const { sessions, sent } = await counted()
    sessions.schedulePush()
    await sessions.pushNow()
    expect(sent).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1_000)
    sessions.dispose()
    expect(sent).toHaveLength(1)
  })

  it('pushNow während eines Lesens wartet es ab und endet erst mit der eigenen Sendung', async () => {
    const { sessions, sent } = await counted(1_000)
    sessions.invalidateSessionMetadata()
    await vi.advanceTimersByTimeAsync(300)
    let done = false
    const now = sessions.pushNow().then(() => (done = true))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sent).toHaveLength(1)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1_000)
    await now
    expect(sent).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(5_000)
    sessions.dispose()
    expect(sent).toHaveLength(2)
  })
})
