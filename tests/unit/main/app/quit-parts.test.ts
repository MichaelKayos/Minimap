import { sid } from '@tests/fakes/session-id'
import type { SessionOutcome } from '@src/main/ports/quit-effects'
import { afterEach, expect, it, vi } from 'vitest'
import { nativeHistoryGuard } from '@src/main/app/native-lifecycle'
import { quitTimeouts } from '@src/main/app/quit-flow'
import { appQuitFlow } from '@src/main/app/quit-parts'
import { createQuit } from '@src/main/quit'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { fakeApp, pending } from './quit-flow.testutil'

afterEach(() => {
  vi.useRealTimers()
})

function setup() {
  vi.useFakeTimers()
  const fake = fakeApp()
  const stillAllowed = vi.fn(() => true)
  const quit = createQuit({
    askToLeave: async () => true,
    stillAllowed,
    registration: () => undefined,
    hasProtectedPage: () => false
  })
  const environment = { name: 'Repo', path: absolutePath('/repo') }
  const page = fakePage(1)
  const registry = {
    environmentPages: () => [{ page, environment }],
    // Ohne bereite Oberfläche fragt das System.
    pages: () => [],
    focusedPage: vi.fn<() => typeof page | null>(() => null),
    environmentOf: vi.fn(),
    focusPage: vi.fn(),
    setProgress: vi.fn()
  }
  const dialog = { message: vi.fn(async () => 0) }
  const native = {
    stop: vi.fn<(_root?: unknown, _valid?: () => boolean, session?: SessionOutcome) => Promise<void>>(async () => {}),
    flushHistory: vi.fn(() => true),
    historyRevision: () => '1'
  }
  const sandboxes = {
    mayAsk: () => false,
    look: async () => () => ({ rows: [], outside: [] }),
    choosePlaces: vi.fn(async () => true),
    moveKept: vi.fn(async () => true),
    confirm: vi.fn(),
    withdraw: vi.fn(),
    sessionEnds: vi.fn()
  }
  const flow = appQuitFlow(fake.app, {
    quit,
    historyGuard: nativeHistoryGuard(native, registry, dialog),
    stop: {
      stopTerminal: vi.fn(),
      platform: { id: 'linux' },
      cli: { stop: vi.fn() },
      listedNow: vi.fn(),
      listedAfresh: vi.fn(),
      continuationOf: vi.fn(),
      pushNow: vi.fn(),
      forgetLocation: vi.fn(),
      schedulePush: vi.fn(),
      scopeOf: vi.fn(),
      terminals: {
        stopSession: vi.fn(),
        stopsSucceeded: async () => true,
        closeTerminal: vi.fn(),
        hasTerminalWork: vi.fn()
      }
    },
    sessions: { openWindowSessions: async () => [] },
    terminals: { shellPrograms: async () => [], anyStopping: () => false },
    nativeSessions: { runningCount: () => 1, outstanding: () => true },
    contributions: { running: () => 0, runningWork: () => [] },
    sandboxes,
    dialog,
    registry,
    openEnvironments: () => [environment],
    onAllowed: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() },
    steps: () => []
  })
  return { page, registry, fake, quit, flow, dialog, native, sandboxes, stillAllowed }
}

it.each(['Systemfrage', 'Übergabe an den Verlauf'])(
  'verwirft nach abgebrochenem Kernende das alte Ja bei der %s und stoppt nur für das neue',
  async (pause) => {
    const { fake, quit, flow, dialog, native, sandboxes } = setup()
    const first = pending<number>()
    const second = pending<number>()
    if (pause === 'Systemfrage') {
      dialog.message.mockReturnValueOnce(first.promise)
    } else {
      // Das Ja ist schon geprüft, aber der Verlauf hat das Ergebnis noch nicht erhalten.
      const mayQuit = quit.mayQuit
      vi.spyOn(quit, 'mayQuit').mockImplementationOnce(async (deps) => {
        const accepted = await mayQuit(deps)
        await first.promise
        return accepted
      })
    }
    fake.requestQuit()
    await vi.advanceTimersByTimeAsync(0)
    expect(dialog.message).toHaveBeenCalledOnce()
    fake.abort(true)
    flow.end()
    await vi.advanceTimersByTimeAsync(quitTimeouts.allowedLimitMs)
    fake.abort(false)
    dialog.message.mockReturnValueOnce(second.promise)
    fake.requestQuit()
    await vi.advanceTimersByTimeAsync(0)
    expect(dialog.message).toHaveBeenCalledTimes(2)

    first.resolve(0)
    await vi.advanceTimersByTimeAsync(0)
    expect(sandboxes.choosePlaces).toHaveBeenCalledTimes(pause === 'Systemfrage' ? 0 : 1)
    expect(native.stop).not.toHaveBeenCalled()
    expect(sandboxes.confirm).not.toHaveBeenCalled()
    expect(flow.isAsking()).toBe(true)

    second.resolve(0)
    await vi.advanceTimersByTimeAsync(0)
    expect(native.stop).toHaveBeenCalledOnce()
    expect(sandboxes.confirm).toHaveBeenCalledOnce()
    expect(fake.quitted()).toBe(true)
  }
)

it.each(['Stopp', 'Verlaufsfrage'])('beachtet den Widerruf der Dateifreigabe während %s', async (pause) => {
  const { fake, flow, dialog, native, sandboxes, stillAllowed } = setup()
  const stopped = pending<void>()
  const answer = pending<number>()
  if (pause === 'Stopp') native.stop.mockReturnValueOnce(stopped.promise)
  else {
    native.flushHistory.mockReturnValue(false)
    dialog.message.mockResolvedValueOnce(0).mockReturnValueOnce(answer.promise)
  }
  fake.requestQuit()
  await vi.advanceTimersByTimeAsync(0)
  expect(native.stop).toHaveBeenCalledOnce()
  expect(dialog.message).toHaveBeenCalledTimes(pause === 'Stopp' ? 1 : 2)
  stillAllowed.mockReturnValue(false)
  stopped.resolve()
  answer.resolve(1)
  await vi.advanceTimersByTimeAsync(0)
  expect(flow.isAsking()).toBe(false)
  expect(sandboxes.confirm).not.toHaveBeenCalled()
  expect(fake.app.quit).not.toHaveBeenCalled()
  if (pause === 'Stopp') expect(native.flushHistory).not.toHaveBeenCalled()
})

it('meldet bereits beendete native Sessions beim Abbruch in der Verlaufsfrage', async () => {
  const { fake, native, page, registry, sandboxes, dialog } = setup()
  native.flushHistory.mockReturnValue(false)
  native.stop.mockImplementationOnce(async (_root, _valid, session) => {
    session?.(sid('native'), 'stopped')
    registry.focusedPage.mockReturnValue(page)
  })
  fake.requestQuit()
  await vi.advanceTimersByTimeAsync(0)
  expect(dialog.message).toHaveBeenCalledTimes(2)
  expect(sandboxes.confirm).not.toHaveBeenCalled()
  expect(page.send.mock.calls).toEqual([
    ['app.notice', { calm: true, message: 'Beenden abgebrochen. 1 Session ist schon beendet.' }]
  ])
})

it('behält einen beim nativen Stopp erkannten Widerruf für diesen Versuch bei', async () => {
  const { fake, native, stillAllowed, sandboxes } = setup()
  const checks: boolean[] = []
  native.stop.mockImplementationOnce(async (_root, valid) => {
    stillAllowed.mockReturnValue(false)
    if (valid) checks.push(valid())
    stillAllowed.mockReturnValue(true)
  })
  fake.requestQuit()
  await vi.advanceTimersByTimeAsync(0)
  expect(checks).toEqual([false])
  expect(sandboxes.confirm).not.toHaveBeenCalled()
  expect(fake.quitted()).toBe(false)
})

it.each(['System', 'Kern'])('meldet beim erzwungenen Ende im Verlauf keinen Abbruch (%s)', async (end) => {
  const { fake, native, page, registry, flow, sandboxes } = setup()
  native.stop.mockImplementationOnce(async (_root, _valid, session) => {
    session?.(sid('native'), 'stopped')
    registry.focusedPage.mockReturnValue(page)
    if (end === 'System') fake.passes('session-end')
    else flow.end()
  })
  fake.requestQuit()
  await vi.advanceTimersByTimeAsync(0)
  expect(native.stop).toHaveBeenCalledOnce()
  expect(sandboxes.sessionEnds).toHaveBeenCalledOnce()
  expect(fake.quitted()).toBe(true)
  expect(page.send).not.toHaveBeenCalled()
})
