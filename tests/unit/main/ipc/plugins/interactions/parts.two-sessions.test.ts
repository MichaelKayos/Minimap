// Ticket agent-driven-interactions/40: der Durchstich mit zwei isolierten Sessions über die echte lokale
// Werkzeugstrecke (Zusammenbau, Pipe, Token, Datei für --mcp-config, MCP-Prozess als Kindprozess über stdio)
// und einen simulierten Provider statt `claude`. Zwei gleichnamige Fragen bleiben getrennt; was eine Session
// abbricht, wiederholt oder spät beantwortet bekommt, ändert die andere nicht. Ohne Nutzerkonto und ohne Netz;
// die reale Prüfung mit echtem Claude bleibt in Ticket 05.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { bundleServer, removeServer, SERVER_SCRIPT } from '../../../interaction-mcp/server-bundle.testutil'
import { interactionId, sameQuestion, startApp, until, watched, type App } from './parts.testutil'

const sessionA = sid('aaaaaaaa-1111-4111-8111-111111111111')
const sessionB = sid('bbbbbbbb-2222-4222-8222-222222222222')
/** Ein Test startet mehrere echte Kindprozesse und wartet über die Pipe; die Frist liegt über ihrer Summe. */
const PROCESSES = 30_000
const WAIT = { afterSequence: 0, waitMs: 30_000 }
const WAITING = 'wait_for_response'

let app: App
beforeAll(async () => {
  await bundleServer()
  expect(SERVER_SCRIPT).toMatch(/server\.mjs$/)
}, 60_000)
afterAll(() => removeServer())
afterEach(async () => {
  await app.dispose()
})

const fields = (structured: Record<string, unknown>) => ({
  interactionId: structured['interactionId'],
  state: structured['state'],
  cursor: structured['cursor'],
  event: structured['event']
})

describe.each([
  { name: 'in derselben Umgebung', a: 'eins', b: 'eins' },
  { name: 'in getrennten Umgebungen', a: 'eins', b: 'zwei' }
] as const)('zwei Sessions $name', ({ a: projectA, b: projectB }) => {
  it(
    'zwei gleichnamige Fragen bleiben getrennt, und Antworten in umgekehrter Reihenfolge erreichen nur ihren Absender',
    async () => {
      app = await startApp()
      const envA = app.projects[projectA]
      const envB = app.projects[projectB]
      const a = await app.session(envA, sessionA, 'lauf-a')
      const b = await app.session(envB, sessionB, 'lauf-b')

      const createdA = await a.call('create_interaction', sameQuestion)
      const createdB = await b.call('create_interaction', sameQuestion)
      expect([createdA.isError, createdB.isError]).toEqual([false, false])
      const idA = interactionId(createdA)
      const idB = interactionId(createdB)
      expect(idA).not.toBe(idB)
      expect((await a.call('list_interactions')).structured['interactions']).toMatchObject([{ interactionId: idA }])
      expect((await b.call('list_interactions')).structured['interactions']).toMatchObject([{ interactionId: idB }])

      // Eine fremde ID gibt kein Recht, auch nicht bei gleichem Wortlaut und gleichem requestKey.
      const unauthorized = { reason: 'unauthorized', path: '/interactionId' }
      expect((await b.call('get_response', { interactionId: idA, afterSequence: 0 })).structured).toEqual(unauthorized)
      expect((await b.call('wait_for_response', { interactionId: idA, afterSequence: 0 })).structured).toEqual(
        unauthorized
      )
      expect((await b.call('get_state', { interactionId: idA })).structured).toEqual(unauthorized)
      expect((await a.call('get_state', { interactionId: idB })).structured).toEqual(unauthorized)

      const waitA = watched(a.call('wait_for_response', { interactionId: idA, ...WAIT }))
      const waitB = watched(b.call('wait_for_response', { interactionId: idB, ...WAIT }))
      await until(() => app.calls.running(sessionA, WAITING) + app.calls.running(sessionB, WAITING) === 2)

      // Erst B, dann A: die umgekehrte Reihenfolge der Fragen.
      expect(await app.answer(idB, 'top', 'antwort-b')).toMatchObject({ sent: { delivery: 'stored' } })
      const answeredB = await waitB.promise
      expect(fields(answeredB.structured)).toMatchObject({
        interactionId: idB,
        state: 'answered',
        cursor: 1,
        event: { interactionId: idB, eventId: 'antwort-b', payload: { layout: 'top' } }
      })
      expect((await a.call('get_state', { interactionId: idA })).structured).toMatchObject({ state: 'pending' })
      expect(waitA.state.settled).toBe(false)

      await app.answer(idA, 'side', 'antwort-a')
      const answeredA = await waitA.promise
      expect(fields(answeredA.structured)).toMatchObject({
        interactionId: idA,
        cursor: 1,
        event: { interactionId: idA, eventId: 'antwort-a', payload: { layout: 'side' } }
      })

      // ackThrough gilt je Session: B bestätigt, A bleibt ausstehend.
      const readB = await b.call('get_response', { interactionId: idB, afterSequence: 0, ackThrough: 1 })
      expect(readB.structured).toMatchObject({ acknowledged: 1, events: [{ eventId: 'antwort-b' }] })
      expect(app.snapshot(envB, idB).jobs).toEqual([])
      expect(app.snapshot(envA, idA).jobs).toMatchObject([
        { job: { eventId: 'antwort-a', recipient: `claude:${sessionA}`, state: 'stored', attempts: 1 } }
      ])
      expect(app.snapshot(envB, idB).item?.sent?.delivery).toBe('delivered')
      expect(app.snapshot(envA, idA).item?.sent?.delivery).toBe('stored')

      const readA = await a.call('get_response', { interactionId: idA, afterSequence: 0, ackThrough: 1 })
      expect(readA.structured).toMatchObject({ acknowledged: 1, events: [{ eventId: 'antwort-a' }] })
      expect(app.snapshot(envA, idA).jobs).toEqual([])
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )

  it(
    'Abbruch, Wiederholung und eine verspätete Antwort der einen Session ändern die andere nicht',
    async () => {
      app = await startApp()
      const envA = app.projects[projectA]
      const envB = app.projects[projectB]
      const a = await app.session(envA, sessionA, 'lauf-a')
      const b = await app.session(envB, sessionB, 'lauf-b')
      const idA = interactionId(await a.call('create_interaction', sameQuestion))
      const idB = interactionId(await b.call('create_interaction', sameQuestion))
      const waitB = watched(b.call('wait_for_response', { interactionId: idB, ...WAIT }))
      await until(() => app.calls.running(sessionB, WAITING) === 1)
      const before = app.snapshot(envB, idB)
      expect(before.stored).toMatchObject({ interaction: { id: idB, revision: 1 } })

      // 1. Der Agent bricht seinen Warteaufruf ab (notifications/cancelled, dann `cancel` am Gateway).
      const stop = new AbortController()
      const cancelled = watched(a.call('wait_for_response', { interactionId: idA, ...WAIT }, stop.signal))
      await until(() => app.calls.running(sessionA, WAITING) === 1)
      stop.abort()
      await expect(cancelled.promise).rejects.toThrow()
      await until(() => app.calls.running(sessionA, WAITING) === 0)
      expect((await a.call('get_state', { interactionId: idA })).structured).toMatchObject({
        state: 'pending',
        sequence: 0
      })

      // 2. Der MCP-Prozess stirbt mitten im Warten: Die Verbindung endet, das Warten mit ihr.
      const killed = watched(a.call('wait_for_response', { interactionId: idA, ...WAIT }))
      await until(() => app.calls.running(sessionA, WAITING) === 1)
      a.kill()
      await expect(killed.promise).rejects.toThrow()
      await until(() => app.calls.running(sessionA, WAITING) === 0)

      // 3. Wiederholung in einem neuen Lauf derselben Session: derselbe requestKey ergibt dieselbe Frage;
      // die blockierende Anlage wartet, bis der Lauf endet, und endet dann mit `pending`.
      const retry = await app.session(envA, sessionA, 'lauf-a2')
      const blocking = watched(retry.call('create_interaction', { ...sameQuestion, waitMs: 30_000 }))
      await until(() => app.calls.running(sessionA, 'create_interaction') === 1)
      await retry.run.release()
      const ended = await blocking.promise
      expect(fields(ended.structured)).toMatchObject({ interactionId: idA, state: 'pending', cursor: 0 })
      expect((await retry.call('get_state', { interactionId: idA })).structured).toEqual({ reason: 'unauthorized' })
      expect(Object.keys(app.controller.book().interactions).sort()).toEqual([idA, idB].sort())

      // 4. Die Antwort an A kommt, als kein Lauf von A mehr läuft.
      expect(await app.answer(idA, 'side', 'spaet-a')).toMatchObject({ sent: { delivery: 'stored' } })

      expect(app.snapshot(envB, idB)).toEqual(before)
      expect(waitB.state.settled).toBe(false)
      expect(app.calls.running(sessionB, WAITING)).toBe(1)
      expect(app.calls.aborted).toEqual([sessionA, sessionA, sessionA])

      // Ein späterer Lauf von A holt seine Antwort ab und bestätigt sie; B bleibt, wie er war.
      const later = await app.session(envA, sessionA, 'lauf-a3')
      const again = await later.call('create_interaction', sameQuestion)
      expect(fields(again.structured)).toMatchObject({ interactionId: idA, state: 'answered' })
      const readA = await later.call('get_response', { interactionId: idA, afterSequence: 0, ackThrough: 1 })
      expect(readA.structured).toMatchObject({
        acknowledged: 1,
        events: [{ eventId: 'spaet-a', payload: { layout: 'side' } }]
      })
      expect(app.snapshot(envB, idB)).toEqual(before)
      expect(waitB.state.settled).toBe(false)

      // B wartet noch immer im ersten Aufruf und bekommt genau seine Antwort.
      await app.answer(idB, 'top', 'antwort-b')
      const answeredB = await waitB.promise
      expect(fields(answeredB.structured)).toMatchObject({
        interactionId: idB,
        cursor: 1,
        event: { interactionId: idB, eventId: 'antwort-b', payload: { layout: 'top' } }
      })
      const readB = await b.call('get_response', { interactionId: idB, afterSequence: 0, ackThrough: 1 })
      expect(readB.structured).toMatchObject({ acknowledged: 1, events: [{ eventId: 'antwort-b' }] })
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )
})
