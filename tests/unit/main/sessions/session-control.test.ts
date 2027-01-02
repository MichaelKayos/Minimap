/** Der Dienst wertet einen Prozessbeleg vor einer Rückfrage aus, unabhängig vom Einstieg. */
import { expect, it, vi } from 'vitest'
import type { PromptDependencies, ResumeDependencies } from '@src/main/sessions'
import { messages } from '@src/shared/i18n/current'
import { testSessionRegister, confirmedSession } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'

function setup(
  kind: 'native' | 'terminal',
  { previous, activity }: { previous?: boolean; activity?: 'running' | 'free' } = {}
) {
  const root = absolutePath('/projekt')
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const turnProcess = {
    pid: 12,
    startedAt: 150,
    exited: vi.fn(() => false),
    startOf: vi.fn((_pid: number): string | undefined => 'eins')
  }
  const update = vi.fn(file.update)
  const stopTerminal = vi.fn(async (_pid: number, _stamp: string, _force: boolean) => true)
  const open = () =>
    testSessionRegister(
      { ...file, update, turnProcess: { ...turnProcess, ...(previous && { stopTerminal }) } },
      { error: vi.fn() }
    )
  const book = open()
  const { id } = book.start({
    kind,
    provider: 'codex',
    place: { cwd: root, environment: root },
    own: true,
    ...(previous && { terminalId: 'pty-1' }),
    holder: 'core'
  })
  if (kind === 'terminal') book.process(id, 51)
  if (activity) book.change(id, { lifecycle: 'live', activity })
  else book.change(id, { lifecycle: 'unclear' })
  book.shutdown()
  turnProcess.pid = 20
  const next = open()
  const consent = confirmedSession()
  return { root, book: next, id, turnProcess, consent, update, stopTerminal, open, file }
}
it('übernimmt nur eine nachweislich wieder verbundene native Session', () => {
  const { book, id } = setup('native')
  book.reports.recovered(id)
  expect(book.read.get(id)?.lifecycle).toBe('live')
  book.shutdown()
  const other = setup('terminal')
  other.book.reports.recovered(other.id)
  expect(other.book.read.get(other.id)?.lifecycle).toBe('unclear')
  other.book.shutdown()
})
it.each(['weg', 'neu'])('gibt das Terminal nach dem Ende des alten Prozesses frei (%s)', (change) => {
  const { book, id, turnProcess, consent } = setup('terminal')
  expect(book.commands.settle(id, consent)).toBe('running')
  expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
  if (change === 'weg') turnProcess.exited.mockReturnValue(true)
  else turnProcess.startOf.mockReturnValue('zwei')
  expect(book.commands.settle(id)).toBe('clear')
  expect(book.read.get(id)?.lifecycle).toBe('ended')
  expect(book.ownership.reserve(id, 'workflow')).toBeDefined()
})

it.each(['weg', 'neu'])('ein beendeter Kern belegt kein Ende des nativen Laufs (%s)', async (change) => {
  const { book, id, turnProcess, consent } = setup('native', { activity: 'running' })
  expect(book.read.get(id)?.lifecycle).toBe('unclear')
  expect(book.commands.settle(id, consent)).toBe('running')
  expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
  if (change === 'weg') turnProcess.exited.mockReturnValue(true)
  else turnProcess.startOf.mockReturnValue('zwei')
  expect(book.commands.settle(id)).toBe('unclear')
  const confirm = vi.fn(async () => false)
  expect(await book.commands.settle(id, { ...consent, confirm })).toBe('unclear')
  expect(confirm).toHaveBeenCalledExactlyOnceWith('release')
  expect(book.read.get(id)?.lifecycle).toBe('unclear')
  expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
  confirm.mockResolvedValue(true)
  expect(await book.commands.settle(id, { ...consent, confirm })).toBe('clear')
  expect(confirm.mock.calls).toEqual([['release'], ['release']])
  expect(book.read.get(id)).toMatchObject({ lifecycle: 'ended', reason: 'closed' })
  expect(book.ownership.reserve(id, 'workflow')).toBeDefined()
})

it.each(['device', 'autopilot', 'workflow', 'cli', 'mcp'])(
  'hält den unklaren nativen Lauf nach Kernende auch auf der Platte gesperrt (%s)',
  (caller) => {
    const { book, id, turnProcess, open, file } = setup('native', { activity: 'running' })
    turnProcess.exited.mockReturnValue(true)
    const saved = file.read()
    expect(book.commands.settle(id)).toBe('unclear')
    expect(book.ownership.reserve(id, caller)).toBeUndefined()
    book.shutdown()
    expect(file.read()).toEqual(saved)
    const again = open()
    expect(again.read.get(id)?.lifecycle).toBe('unclear')
    expect(again.ownership.reserve(id, caller)).toBeUndefined()
    again.shutdown()
  }
)

it('setzt einen ruhenden nativen Chat nach Kernende ohne Rückfrage fort', async () => {
  const { book, id, turnProcess, consent } = setup('native', { activity: 'free' })
  turnProcess.exited.mockReturnValue(true)
  const confirm = vi.fn(async () => false)
  expect(await book.commands.settle(id, { ...consent, confirm })).toBe('clear')
  expect(confirm).not.toHaveBeenCalled()
  expect(book.ownership.reserve(id, 'native')).toBeDefined()
})

for (const kind of ['native', 'terminal'] as const) {
  it('ohne Beleg zählt nur die aktuelle Antwort des Fensters (' + kind + ')', async () => {
    const { book, id, turnProcess, consent } = setup(kind)
    turnProcess.startOf.mockReturnValue(undefined)
    expect(book.commands.settle(id)).toBe('unclear')
    const pending = book.commands.settle(id, consent)
    book.change(id, { title: 'neu' })
    expect(await pending).toBe('busy')
    consent.window.close()
    expect(book.commands.settle(id, consent)).toBe('unclear')
    expect(await book.commands.settle(id, confirmedSession())).toBe('clear')
    expect(book.read.get(id)?.reason).toBe('closed')
  })
}

it('behält nach einem Speicherfehler den Beleg und sperrt die nächste Übernahme', async () => {
  const { book, id, turnProcess, update } = setup('native')
  turnProcess.startOf.mockReturnValue(undefined)
  update.mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(await book.commands.settle(id, confirmedSession())).toBe('storage')
  expect(book.commands.settle(id)).toBe('unclear')
  expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
  turnProcess.startOf.mockReturnValue('eins')
  expect(book.commands.settle(id)).toBe('running')
})

it.each([true, false])('fordert für jede Stufe eine Antwort zum alten Terminal an (hart %s)', async (force) => {
  vi.useFakeTimers()
  try {
    const { book, id, consent, stopTerminal, turnProcess } = setup('terminal', { previous: true })
    const confirm = vi.fn(async (action: string) => action === 'stop' || force)
    const result = book.commands.settle(id, { ...consent, confirm })
    await vi.advanceTimersByTimeAsync(3100)
    expect(confirm.mock.calls).toEqual([['stop'], ['force']])
    expect(stopTerminal.mock.calls).toEqual(
      force
        ? [
            [51, 'eins', false],
            [51, 'eins', true]
          ]
        : [[51, 'eins', false]]
    )
    expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
    if (force) turnProcess.exited.mockReturnValue(true)
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(force ? 'clear' : 'running')
  } finally {
    vi.useRealTimers()
  }
})

// Bis zur Reservierung läuft der echte Dienst. Die beiden Terminalzugänge starten keinen Prozess.
function resumption(kind: 'terminal' | 'native' = 'terminal', previous = false) {
  const state = setup(kind, { previous })
  const terminals: ResumeDependencies['terminals'] & PromptDependencies['terminals'] = {
    beginResume: vi.fn(async () => ({ outcome: 'resumed' as const })),
    withBackgroundLease: vi.fn(async () => undefined)
  }
  const prepared: Pick<ResumeDependencies & PromptDependencies, 'service' | 'terminals'> = {
    service: state.book,
    terminals
  }
  const deps = prepared as ResumeDependencies & PromptDependencies
  return { ...state, deps, terminals, resume: state.book.commands.resume }
}

it.each(['environment', 'native', 'starting'] as const)('wehrt unpassendes Fortsetzen ab (%s)', async (reason) => {
  const { book, root, id, deps, resume, consent, terminals } = resumption(reason === 'native' ? 'native' : 'terminal')
  if (reason === 'starting') book.change(id, { lifecycle: 'starting' })
  const folder = reason === 'environment' ? absolutePath('/anderes') : root
  expect(await resume('terminal', deps, folder, id, consent.window)).toEqual({
    outcome: 'failed',
    failure: { kind: 'busy', message: messages().failures.rename.changing }
  })
  expect(terminals.beginResume).not.toHaveBeenCalled()
})

it('unterscheidet laufende von ungeklärten Vorgängern auch beim Auftrag ohne Fenster', async () => {
  const { root, id, deps, resume, turnProcess, terminals } = resumption()
  const text = messages().failures.stop
  expect(await resume('prompt', deps, root, id, 'Weiter')).toEqual({
    failure: { kind: 'busy', message: text.running }
  })
  turnProcess.startOf.mockReturnValue(undefined)
  expect(await resume('prompt', deps, root, id, 'Weiter')).toEqual({
    failure: { kind: 'busy', message: text.unclear }
  })
  expect(terminals.withBackgroundLease).not.toHaveBeenCalled()
  turnProcess.exited.mockReturnValue(true)
  await resume('prompt', deps, root, id, 'Weiter')
  expect(terminals.withBackgroundLease).toHaveBeenCalledExactlyOnceWith(id, expect.any(Function))
})

it('meldet den nicht reagierenden Vorgänger und reserviert kein zweites Terminal', async () => {
  vi.useFakeTimers()
  try {
    const { root, id, deps, resume, consent, terminals } = resumption('terminal', true)
    const result = resume('terminal', deps, root, id, consent.window, consent)
    await vi.advanceTimersByTimeAsync(6100)
    expect(await result).toEqual({
      outcome: 'failed',
      failure: { kind: 'busy', message: messages().failures.stop.unresponsive }
    })
    expect(terminals.beginResume).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

it('prüft das Fenster nach Freigabe erneut und reserviert nur für den neuen Versuch', async () => {
  const { root, id, deps, resume, consent, terminals, turnProcess } = resumption()
  turnProcess.startOf.mockReturnValue(undefined)
  const pending = resume('terminal', deps, root, id, consent.window, consent)
  // Nach der bestätigten Freigabe, noch vor der Fortsetzung im aufrufenden Dienst.
  queueMicrotask(() => consent.window.close())
  expect(await pending).toEqual({
    outcome: 'failed',
    failure: { kind: 'busy', message: messages().failures.stop.unclear }
  })
  expect(terminals.beginResume).not.toHaveBeenCalled()
  const next = confirmedSession()
  expect(await resume('terminal', deps, root, id, next.window, next)).toEqual({ outcome: 'resumed' })
  expect(terminals.beginResume).toHaveBeenCalledExactlyOnceWith(id, next.window, expect.any(Function))
})

it('erkennt eine erneut verbundene native Session nur ohne aktiven Schreiber an', () => {
  const { book, id } = setup('native')
  book.reports.recovered(id)
  expect(book.get(id)?.lifecycle).toBe('live')
  book.reports.recovered(id)
  expect(book.get(id)?.lifecycle).toBe('live')
})

it.each([false, true])('meldet den nicht gesendeten Stopp und hält die Session gesperrt (hart %s)', async (force) => {
  vi.useFakeTimers()
  try {
    const { root, id, deps, resume, consent, terminals, stopTerminal, book } = resumption('terminal', true)
    stopTerminal.mockImplementation(async (_pid, _stamp, hard) => hard !== force)
    const result = resume('terminal', deps, root, id, consent.window, consent)
    await vi.advanceTimersByTimeAsync(6100)
    expect(await result).toEqual({
      outcome: 'failed',
      failure: { kind: 'busy', message: messages().failures.stop.notSent }
    })
    expect(stopTerminal).toHaveBeenCalledTimes(force ? 2 : 1)
    expect(book.ownership.reserve(id, 'workflow')).toBeUndefined()
    expect(terminals.beginResume).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})
