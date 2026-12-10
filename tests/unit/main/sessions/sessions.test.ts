/**
 * Der Abbau der Sessions-Daten (technik/148): Nach `dispose()` ist kein Zeitgeber
 * aus `sessions/` mehr offen, und die Wächter über Transkripte und Archiv sind zu.
 */
import { absolutePath } from '@src/shared/brands'
import { afterEach, expect, it, vi } from 'vitest'
import type { Page } from '@src/main/ports/page'
import type { SessionList } from '@src/shared/session'
import { sessions as contract } from '@src/shared/contract/sessions'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { sid } from '@tests/fakes/session-id'

afterEach(() => {
  vi.useRealTimers()
})

it('nach dispose läuft kein Zeitgeber der Sessions mehr: Abfrage, Melden und Titel', async () => {
  vi.useFakeTimers()
  const { sessions, transcripts, archive, listAgents, changed } = sessionsWithFakes()
  // Startet die Abfrage des Status und die Wächter.
  await sessions.continuationOf(sid('s1'))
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
  sessions.forgetLocation(sid('s1'))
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
  const answered = await sessions.environmentList(absolutePath(environment.path))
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

  for (const listener of attachments) listener(sid('s1'))
  await vi.advanceTimersByTimeAsync(1_000)
  expect(sent).toHaveLength(1)

  sessions.dispose()
  expect(attachments.size).toBe(0)
})
