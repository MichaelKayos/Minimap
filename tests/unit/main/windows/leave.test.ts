import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { app as appContract } from '../../../../src/shared/contract/app'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import { createLeave } from '../../../../src/main/windows/leave'
import { QUESTION_TIMEOUT_MS } from '../../../../src/main/page/window-question'
import { fakeSystemHost } from '../../fake-system-host'
import { asContents, createFakeWebContents as createContents } from '../../fake-window'

// Wie im Zusammenbau: Der Bereich jeder Seite endet, wenn sie weg ist oder neu lädt.
const app = new EventEmitter()
const scopes = createWindowScopes(vi.fn())
scopes.track({ on: (event, listener) => (app.on(event, listener), { dispose: () => void app.off(event, listener) }) })

function createFakeWebContents(): ReturnType<typeof createContents> {
  const contents = createContents()
  app.emit('web-contents-created', {}, contents)
  return contents
}

/** Der Dialog des Systems, je Fall neu: Er fragt, wenn die Seite nicht antwortet. */
let host = fakeSystemHost()
/** Je Fall neu: Die offenen Fragen gehören zum Objekt des Zusammenbaus (technik/170). */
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
