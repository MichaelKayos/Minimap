import { absolutePath } from '@src/shared/brands'
import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { app as appContract } from '@src/shared/contract/app'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createLeave } from '@src/main/windows/leave'
import { QUESTION_TIMEOUT_MS } from '@src/main/page/window-question'
import { fakeSystemHost } from '../../fake-system-host'
import { asContents, createFakeWebContents as createContents } from '../../fake-window'

// Wie im Zusammenbau: Der Bereich jeder Seite endet, wenn sie weg ist oder neu lädt.
const app = new EventEmitter()
const scopes = createConnectionScopes(vi.fn())
scopes.track({ on: (event, listener) => (app.on(event, listener), { dispose: () => void app.off(event, listener) }) })

function createFakeWebContents(): ReturnType<typeof createContents> {
  const contents = createContents()
  app.emit('web-contents-created', {}, asContents(contents))
  return contents
}

/** Der Dialog des Systems, je Fall neu: Er fragt, wenn die Seite nicht antwortet. */
let host = fakeSystemHost()
/** Je Fall neu: Die offenen Fragen gehören zum Objekt des Zusammenbaus (architecture/94). */
let { askToLeave, answerLeave } = createLeave()
beforeEach(() => {
  host = fakeSystemHost()
  ;({ askToLeave, answerLeave } = createLeave())
})

/** Die Listener der Seite, je Ereignis gezählt. */
const listeners = (contents: EventEmitter): Record<string, number> =>
  Object.fromEntries(contents.eventNames().map((name) => [String(name), contents.listenerCount(name)]))

/** Die Nummer der Anfrage, die das Fenster zuletzt bekommen hat. */
function requestId(contents: ReturnType<typeof createFakeWebContents>): number {
  const [channel, id] = contents.send.mock.lastCall!
  expect(channel).toBe(appContract.leaveRequested.channel)
  return id as number
}

describe('Fenster schließen: Rückfrage an die Oberfläche', () => {
  it('fragt die Oberfläche und gibt ihre Antwort weiter', async () => {
    const contents = createFakeWebContents()
    const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    answerLeave(requestId(contents), false, asContents(contents))
    await expect(answer).resolves.toBe(false)

    const again = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    answerLeave(requestId(contents), true, asContents(contents))
    await expect(again).resolves.toBe(true)
  })

  it.each([
    ['zerstört', { destroyed: true }],
    ['abgestürzt', { crashed: true }],
    ['noch am Laden', { loading: true }]
  ])('fragt nicht, wenn die Oberfläche %s ist, und erlaubt das Schließen', async (_name, state) => {
    const contents = createFakeWebContents()
    Object.assign(contents, state)
    await expect(askToLeave(asContents(contents), host.dialog, scopes.scopeOf)).resolves.toBe(true)
    expect(contents.send).not.toHaveBeenCalled()
  })

  it('erlaubt das Schließen, wenn der Inhalt untergeht, bevor er antwortet', async () => {
    const contents = createFakeWebContents()
    const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    contents.destroy()
    await expect(answer).resolves.toBe(true)
  })

  it('erlaubt das Schließen, wenn die Seite während der Frage neu lädt, und hinterlässt keinen Listener', async () => {
    const contents = createFakeWebContents()
    const before = listeners(contents)
    const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    expect(listeners(contents)).toEqual(before)

    contents.emit('did-navigate')
    await expect(answer).resolves.toBe(true)
    expect(listeners(contents)).toEqual(before)

    // Die neue Seite kennt die Frage nicht; eine späte Antwort ändert nichts mehr.
    const again = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    answerLeave(requestId(contents) - 1, false, asContents(contents))
    answerLeave(requestId(contents), false, asContents(contents))
    await expect(again).resolves.toBe(false)
  })

  it('erlaubt das Schließen, wenn der Renderer-Prozess ausfällt', async () => {
    const contents = createFakeWebContents()
    const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    contents.emit('render-process-gone')
    await expect(answer).resolves.toBe(true)
  })

  it('hört nur auf das Fenster, das gefragt wurde', async () => {
    const asked = createFakeWebContents()
    const other = createFakeWebContents()
    let settled: boolean | undefined
    const answer = askToLeave(asContents(asked), host.dialog, scopes.scopeOf).then((allowed) => (settled = allowed))

    answerLeave(requestId(asked), true, asContents(other))
    await Promise.resolve()
    expect(settled).toBeUndefined()

    answerLeave(requestId(asked), false, asContents(asked))
    await answer
    expect(settled).toBe(false)
  })

  it('ignoriert eine zweite Antwort auf dieselbe Anfrage', async () => {
    const contents = createFakeWebContents()
    const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
    const id = requestId(contents)
    answerLeave(id, false, asContents(contents))
    answerLeave(id, true, asContents(contents))
    await expect(answer).resolves.toBe(false)
  })

  it('fragt nach der Zeitgrenze mit dem Dialog des Systems, wenn die Seite nie antwortet', async () => {
    vi.useFakeTimers()
    try {
      const contents = createFakeWebContents()
      host.dialog.message.mockResolvedValueOnce(0)
      const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS - 1)
      expect(host.dialog.message).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      await expect(answer).resolves.toBe(true)
      expect(host.dialog.message).toHaveBeenCalledOnce()

      // Eine späte Antwort ändert nichts; die nächste Frage läuft wieder normal.
      answerLeave(requestId(contents), false, asContents(contents))
      host.dialog.message.mockResolvedValueOnce(1)
      const again = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS)
      await expect(again).resolves.toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('hält die Frist nicht mehr, sobald die Seite geantwortet hat', async () => {
    vi.useFakeTimers()
    try {
      const contents = createFakeWebContents()
      const answer = askToLeave(asContents(contents), host.dialog, scopes.scopeOf)
      answerLeave(requestId(contents), false, asContents(contents))
      await expect(answer).resolves.toBe(false)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS * 2)
      expect(host.dialog.message).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

it('verwirft nur die bestätigte Revision beim tatsächlichen Schließen des Fensters', async () => {
  const discard = vi.fn()
  const leave = createLeave(discard)
  const contents = createFakeWebContents()
  const page = asContents(contents)
  const drafts = [{ path: 'Plan.md', revision: 'eins' }]
  const answer = leave.askToLeave(page, host.dialog, scopes.scopeOf)
  leave.answerLeave(requestId(contents), true, page, drafts)
  expect(await answer).toBe(true)
  expect(discard).not.toHaveBeenCalled()
  leave.closed(page.id, absolutePath('/projekt'))
  expect(discard).toHaveBeenCalledWith('/projekt', drafts[0])
})

it('übernimmt nach einem Abbruch keine Löschung in die nächste Rückfrage', async () => {
  const discard = vi.fn()
  const leave = createLeave(discard)
  const contents = createFakeWebContents()
  const page = asContents(contents)
  const answer = leave.askToLeave(page, host.dialog, scopes.scopeOf)
  leave.answerLeave(requestId(contents), true, page, [{ path: 'Plan.md', revision: 'eins' }])
  expect(await answer).toBe(true)
  const again = leave.askToLeave(page, host.dialog, scopes.scopeOf)
  leave.answerLeave(requestId(contents), true, page)
  expect(await again).toBe(true)
  leave.closed(page.id, absolutePath('/projekt'))
  expect(discard).not.toHaveBeenCalled()
})

it('widerruft die Freigabe nur für die bestehende Rückfrage im selben Fenster', async () => {
  const leave = createLeave()
  const contents = createFakeWebContents()
  const page = asContents(contents)
  const first = leave.askToLeave(page, host.dialog, scopes.scopeOf)
  const old = requestId(contents)
  leave.answerLeave(old, true, page)
  expect(await first).toBe(true)
  const transition = Symbol()
  const second = leave.askToLeave(page, host.dialog, scopes.scopeOf, transition)
  const id = requestId(contents)
  leave.answerLeave(id, true, page)
  expect(await second).toBe(true)
  leave.answerLeave(id, false, asContents(createFakeWebContents()))
  leave.answerLeave(old, false, page)
  expect(leave.stillAllowed(page, transition)).toBe(true)
  leave.answerLeave(id, false, page)
  expect(leave.stillAllowed(page, transition)).toBe(false)
})

it('übergeht eine laufende Studio-Rückfrage auch nach der Frist nicht', async () => {
  vi.useFakeTimers()
  try {
    const leave = createLeave()
    const contents = createFakeWebContents()
    const page = asContents(contents)
    const answer = leave.askToLeave(page, host.dialog, scopes.scopeOf)
    const id = requestId(contents)
    leave.checkingLeave(id, page)
    await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS * 2)
    expect(host.dialog.message).not.toHaveBeenCalled()
    leave.answerLeave(id, false, page)
    expect(await answer).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

it.each(['App', 'Fenster'])(
  'eine zweite Frage erneuert die widerrufene Zustimmung zum Schließen von %s nicht',
  async (first) => {
    const leave = createLeave()
    const a = createFakeWebContents()
    const b = createFakeWebContents()
    const page = asContents(a)
    const other = asContents(b)
    const quit = Symbol('App')
    const close = Symbol('Fenster')
    const original = first === 'App' ? quit : close
    const next = first === 'App' ? close : quit
    const initial = leave.askToLeave(page, host.dialog, scopes.scopeOf, original)
    const old = requestId(a)
    leave.answerLeave(old, true, page)
    expect(await initial).toBe(true)
    const waiting = leave.askToLeave(other, host.dialog, scopes.scopeOf, quit)
    leave.answerLeave(old, false, page)
    const again = leave.askToLeave(page, host.dialog, scopes.scopeOf, next)
    leave.answerLeave(requestId(b), true, other)
    expect(await waiting).toBe(true)
    expect(leave.stillAllowed(page, original)).toBe(false)
    expect(leave.stillAllowed(page, next)).toBe(false)
    leave.answerLeave(requestId(a), true, page)
    expect(await again).toBe(true)
    expect(leave.stillAllowed(page, original)).toBe(false)
    expect(leave.stillAllowed(page, next)).toBe(true)
    expect(leave.stillAllowed(other, quit)).toBe(true)
  }
)
