/** Schutz eines Entwurfs bis zur letzten Rückfrage beim Beenden und beim Neustart. */
import { expect, it, vi } from 'vitest'
import { appQuitFlow } from '@src/main/app/quit-parts'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createQuit } from '@src/main/quit'
import { createLeave } from '@src/main/windows'
import { absolutePath } from '@src/shared/brands'
import { app } from '@src/shared/contract/app'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { fakeSystemHost } from '../../fake-system-host'
import { fakeApp, pending } from './quit-flow.testutil'

function setup(project = false) {
  const fake = fakeApp()
  const scope = createConnectionScopes(vi.fn())
  const leave = createLeave()
  const start = fakePage(1)
  const folder = fakePage(2)
  const environment = { name: 'Ordner', path: absolutePath('/projekt') }
  const projects = project ? [{ page: folder, environment }] : []
  const confirm = vi.fn()
  const onAllowed = vi.fn()
  const logError = vi.fn()
  const withdraw = vi.fn()
  const history = vi.fn(async (decision: Promise<boolean>) => decision)
  const systemQuiet = vi.fn((): boolean | undefined => undefined)
  const flow = appQuitFlow(fake.app, {
    quit: createQuit(leave),
    stop: {
      stopTerminal: vi.fn(),
      scopeOf: scope.scopeOf,
      platform: { id: 'linux' },
      cli: { stop: vi.fn() },
      listedNow: vi.fn(),
      listedAfresh: vi.fn(),
      continuationOf: vi.fn(),
      pushNow: vi.fn(),
      forgetLocation: vi.fn(),
      schedulePush: vi.fn(),
      terminals: {
        stopsSucceeded: async () => true,
        stopSession: vi.fn(),
        closeTerminal: vi.fn(),
        hasTerminalWork: vi.fn()
      }
    },
    registry: {
      focusedPage: () => start,
      focusPage: vi.fn(),
      setProgress: vi.fn(),
      environmentPages: () => projects,
      environmentOf: (page) => projects.find((item) => item.page.id === page.id)?.environment ?? null,
      pages: () => [start, ...projects.map(({ page }) => page)]
    },
    openEnvironments: () => projects,
    sessions: { openWindowSessions: async () => [] },
    terminals: { anyStopping: () => false, shellPrograms: async () => [] },
    nativeSessions: { runningCount: () => 0, outstanding: () => false },
    contributions: { running: () => 0, runningWork: () => [] },
    sandboxes: {
      mayAsk: () => false,
      look: async () => (running) => ({ rows: [], outside: [...running] }),
      choosePlaces: vi.fn(),
      moveKept: vi.fn(),
      confirm,
      withdraw,
      sessionEnds: vi.fn()
    },
    log: { info: vi.fn(), error: logError },
    historyGuard: { ask: history },
    dialog: fakeSystemHost().dialog,
    onAllowed,
    steps: () => [],
    systemQuiet
  })
  function answer(page: FakePage, allowed: boolean) {
    expect(page.send).toHaveBeenLastCalledWith(app.leaveRequested.channel, expect.any(Number))
    leave.answerLeave(Number(page.send.mock.lastCall![1]), allowed, page)
  }
  return {
    ...fake,
    flow,
    history,
    confirm,
    onAllowed,
    logError,
    withdraw,
    answer,
    start,
    folder,
    leave,
    scope,
    systemQuiet
  }
}

it('hält selbst bei einem Fehler im Rückruf die Frist ein und protokolliert den Fehler', () => {
  const { flow, onAllowed, abort, logError } = setup()
  const failure = new Error('Rückruf gescheitert')
  const timers = vi.fn()
  onAllowed.mockImplementation(() => {
    timers(vi.getTimerCount(), flow.isQuitting())
    throw failure
  })
  vi.useFakeTimers()
  try {
    abort(true)
    flow.end()
    expect(timers).toHaveBeenCalledWith(1, true)
    expect(logError).toHaveBeenCalledWith('App beenden', failure)
    expect(flow.isQuitting()).toBe(true)
    vi.advanceTimersByTime(10_001)
    expect(flow.isQuitting()).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

it('prüft einen Widerruf während der Verlaufsfrage vor der Bestätigung der Sandbox-Löschung', async () => {
  const { flow, history, answer, folder, confirm, withdraw, quitted } = setup(true)
  const saved = pending<boolean>()
  const checking = pending<void>()
  history.mockImplementationOnce(async (decision) => {
    if (!(await decision)) return false
    checking.resolve()
    return saved.promise
  })
  flow.request()
  answer(folder, true)
  await checking.promise
  answer(folder, false)
  saved.resolve(true)
  await vi.waitFor(() => expect(flow.isAsking()).toBe(false))
  expect(confirm).not.toHaveBeenCalled()
  expect(withdraw).toHaveBeenCalledOnce()
  expect(quitted()).toBe(false)
})

it('beendet mit unberührter Startseite sofort und ohne Rückfrage', () => {
  const { requestQuit, quitted, start } = setup()
  requestQuit()
  expect(quitted()).toBe(true)
  expect(start.send).not.toHaveBeenCalled()
})

it('lässt eine geschützte Startseite trotz früherer stiller Freigabe den Abbruch bestimmen', async () => {
  const { systemQuiet, start, leave, scope, requestQuit, answer, withdraw, quitted } = setup()
  systemQuiet.mockReturnValue(true)
  leave.protect(start, scope.scopeOf(start))
  requestQuit()
  answer(start, false)
  await vi.waitFor(() => expect(withdraw).toHaveBeenCalledOnce())
  expect(quitted()).toBe(false)
})

it('vergisst einen abgebrochenen Neustart und fragt beim nächsten Mal beide Fenster erneut', async () => {
  const { start, folder, leave, scope, flow, answer, confirm, onAllowed, quitted } = setup(true)
  for (const page of [start, folder]) leave.protect(page, scope.scopeOf(page))
  const cancelled = vi.fn()
  flow.request(cancelled)
  answer(folder, true)
  await vi.waitFor(() => expect(start.send).toHaveBeenCalledOnce())
  answer(start, false)
  await vi.waitFor(() => expect(cancelled).toHaveBeenCalledOnce())
  expect(quitted()).toBe(false)
  expect(confirm).not.toHaveBeenCalled()
  expect(onAllowed).not.toHaveBeenCalled()
  flow.request()
  expect(folder.send).toHaveBeenCalledTimes(2)
  answer(folder, true)
  await vi.waitFor(() => expect(start.send).toHaveBeenCalledTimes(2))
  answer(start, true)
  await vi.waitFor(() => expect(quitted()).toBe(true))
  expect(confirm).toHaveBeenCalledOnce()
  expect(onAllowed).toHaveBeenCalledOnce()
  expect(cancelled).toHaveBeenCalledOnce()
})

it('bricht ab, wenn während der Verlaufsfrage eine neue Eingabe auf der Startseite beginnt', async () => {
  const { flow, history, answer, folder, start, leave, scope, confirm, withdraw, quitted } = setup(true)
  history.mockImplementationOnce(async (decision) => {
    if (!(await decision)) return false
    leave.protect(start, scope.scopeOf(start))
    return true
  })
  flow.request()
  answer(folder, true)
  await vi.waitFor(() => expect(withdraw).toHaveBeenCalledOnce())
  expect(confirm).not.toHaveBeenCalled()
  expect(quitted()).toBe(false)
})
