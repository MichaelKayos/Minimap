/**
 * Der Abbau der Sessions-Daten (technik/148): Nach `dispose()` ist kein Zeitgeber
 * aus `sessions/` mehr offen, und die Wächter über Transkripte und Archiv sind zu.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSessions } from '../../../../src/main/sessions/sessions'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { ClaudeData, TranscriptChange, TranscriptIndex } from '../../../../src/main/ports/claude-data'
import type { WindowRegistry } from '../../../../src/main/ports/window-registry'
import type { Page } from '../../../../src/main/ports/page'
import type { SessionList } from '../../../../src/shared/session'
import { sessions as contract } from '../../../../src/shared/contract/sessions'

type EnvironmentPage = ReturnType<WindowRegistry['environmentPages']>[number]

afterEach(() => {
  vi.useRealTimers()
})

function sessionsWithFakes(
  environmentPages: () => EnvironmentPage[] = () => [],
  listSessions: () => Promise<never[]> = async () => []
) {
  let transcriptChanged: (change?: TranscriptChange) => void = () => {}
  const transcripts = {
    summaryOf: async () => ({}),
    neighboursOf: () => [],
    close: vi.fn()
  } as unknown as TranscriptIndex
  const archive = { isArchived: () => false, close: vi.fn() }
  const listAgents = vi.fn(async () => [])
  /** Wer gerade auf die Terminals hört (`onAttachmentsChanged` in `terminals.ts`). */
  const attachments = new Set<(exitedId?: string) => void>()
  const data = {
    listSessions,
    watchTranscripts: async (changed: (change?: TranscriptChange) => void) => {
      transcriptChanged = changed
      return transcripts
    },
    watchDesktopArchive: async () => archive,
    watchJobs: async () => ({ close: vi.fn() })
  } as unknown as ClaudeData
  const sessions = createSessions({
    // Unter Windows gibt es auch den Zeitgeber für die Titel.
    platform: { id: 'win32' },
    cli: { listAgents },
    data,
    appData: { read: () => undefined, setKey: vi.fn() } as unknown as AppData,
    registry: { startPage: () => null, environmentPages, showAttention: vi.fn(), focusedPage: () => null },
    onFocus: () => ({ dispose: vi.fn() }),
    isAttached: () => false,
    onAttachmentsChanged: (listener) => {
      attachments.add(listener)
      return { dispose: () => void attachments.delete(listener) }
    },
    isStopping: () => false,
    recentEnvironments: () => [],
    log: { error: vi.fn() }
  })
  return {
    sessions,
    transcripts,
    archive,
    listAgents,
    attachments,
    changed: (change?: TranscriptChange) => transcriptChanged(change)
  }
}

it('nach dispose läuft kein Zeitgeber der Sessions mehr: Abfrage, Melden und Titel', async () => {
  vi.useFakeTimers()
  const { sessions, transcripts, archive, listAgents, changed } = sessionsWithFakes()
  // Startet die Abfrage des Status und die Wächter.
  await sessions.continuationOf('s1')
  await sessions.sessionOverviews()
  changed('append')
  await vi.advanceTimersByTimeAsync(0)
  // Abfrage, Melden und Titel: drei Zeitgeber.
  expect(vi.getTimerCount()).toBe(3)

  sessions.dispose()
  sessions.schedulePush()
  changed('append')
  await vi.advanceTimersByTimeAsync(0)

  expect(vi.getTimerCount()).toBe(0)
  expect(transcripts.close).toHaveBeenCalledOnce()
  expect(archive.close).toHaveBeenCalledOnce()
  const queried = listAgents.mock.calls.length
  await vi.advanceTimersByTimeAsync(10_000)
  expect(listAgents).toHaveBeenCalledTimes(queried)
})

it('eine Abfrage, die erst nach dem Abbau verlangt wird, fragt nicht laufend ab', async () => {
  vi.useFakeTimers()
  const { sessions, listAgents } = sessionsWithFakes()

  sessions.dispose()
  sessions.forgetLocation('s1')
  await vi.advanceTimersByTimeAsync(10_000)

  expect(vi.getTimerCount()).toBe(0)
  expect(listAgents.mock.calls.length).toBeLessThanOrEqual(1)
})

it('gibt aufeinanderfolgenden Ständen steigende revision, Ereignissen wie Antworten (technik/149)', async () => {
  vi.useFakeTimers()
  const sent: SessionList[] = []
  const page = {
    id: 1,
    send: (channel: string, value: SessionList) => {
      if (channel === contract.changed.channel) sent.push(value)
    },
    isDestroyed: () => false
  } as unknown as Page
  const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
  const { sessions } = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage])

  await sessions.pushNow()
  const answered = await sessions.environmentList(environment.path)
  await sessions.pushNow()
  sessions.dispose()

  const revisions = [sent[0]?.revision, answered.revision, sent[1]?.revision]
  expect(revisions).toEqual([1, 2, 3])
  expect(sent[1]?.sessions).toEqual([])
})

it('meldet einen neuen Stand, wenn ein Terminal auf- oder zugeht, und hört nach dem Abbau nicht mehr zu', async () => {
  vi.useFakeTimers()
  const sent: SessionList[] = []
  const page = {
    id: 1,
    send: (channel: string, value: SessionList) => {
      if (channel === contract.changed.channel) sent.push(value)
    },
    isDestroyed: () => false
  } as unknown as Page
  const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
  const { sessions, attachments } = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage])
  expect(attachments.size).toBe(1)

  for (const listener of attachments) listener('s1')
  await vi.advanceTimersByTimeAsync(1_000)
  expect(sent).toHaveLength(1)

  sessions.dispose()
  expect(attachments.size).toBe(0)
})

/**
 * Leistungsvertrag (sessions/49): Wie oft geht die Sessionliste an ein Fenster,
 * je Änderung? Gezählt mit falscher Uhr; die Sammelzeit ist 250 ms.
 */
describe('Leistungsvertrag: Sendungen der Sessionliste je Änderung', () => {
  /**
   * Ein Fenster, das die Sendungen zählt; das Lesen der Liste dauert `readMs`.
   * Gezählt wird erst nach dem ersten Stand: Die Abfrage des Status, die er
   * startet, meldet selbst eine Änderung.
   */
  async function counted(readMs = 0) {
    vi.useFakeTimers()
    const sent: SessionList[] = []
    const page = {
      id: 1,
      send: (channel: string, value: SessionList) => {
        if (channel === contract.changed.channel) sent.push(value)
      },
      isDestroyed: () => false
    } as unknown as Page
    const environment = { path: '/projekte/nordlicht', name: 'nordlicht' }
    const slowList = async () =>
      readMs ? new Promise<never[]>((resolve) => setTimeout(() => resolve([]), readMs)) : []
    const fakes = sessionsWithFakes(() => [{ environment, page } as EnvironmentPage], slowList)
    fakes.sessions.schedulePush()
    await vi.advanceTimersByTimeAsync(10_000)
    sent.length = 0
    return { ...fakes, sent }
  }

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
