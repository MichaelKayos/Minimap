import { expect, it, vi, onTestFinished } from 'vitest'
import { parse } from 'valibot'
import { catalogSessionCommands } from '@src/main/app/catalog-session-commands'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { memoryAppData } from '@tests/fakes/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { sessionsStart } from '@src/shared/agent-api/operations/manage-sessions'
import { absolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { createNativeFolders } from '@src/main/git'
import { dependencies, noWorktrees } from '../sessions/new-session-fakes'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
function setup(mode: 'complete' | 'wait' = 'complete') {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const update = vi.fn(file.update)
  const book = testSessionRegister({ ...file, update }, { error: vi.fn() })
  const provider = fakeNativeProvider(mode)
  const folders = createNativeFolders({
    platform: 'posix',
    linked: async () => ['/tree'],
    realPath: async (path) => path,
    directoryId: async (path) => path,
    occupied: async () => () => false,
    reserve: () => ({ dispose: vi.fn() })
  })
  const accountStop = vi.fn<() => 'account-off' | undefined>()
  const data = nativeAppData()
  const save = vi.spyOn(data, 'update')
  const native = testSessions(data, provider, folders, undefined, undefined, book.ownership, [], {
    sessionRegister: book,
    accountStop
  })
  onTestFinished(() => native.dispose())
  const start = vi.spyOn(provider, 'start')
  const sessionHistory = vi.fn().mockResolvedValue({ value: [] })
  const link = vi.fn().mockResolvedValue({ value: true })
  const place = vi.fn().mockResolvedValue({ value: { worktree: '/tree' } })
  const prepare = vi.fn().mockResolvedValue({ ok: true })
  const run = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
  const base = dependencies(run, async () => sid('background'))
  const needsApproval = vi.fn(async () => false)
  const stop = vi.fn(async (id: ReturnType<typeof sid>) => ({ ok: book.reports.stopping(id)?.() === true }))
  const create = vi.fn().mockResolvedValue({ path: '/tree' })
  const commands = catalogSessionCommands({
    needsApproval,
    stop,
    dependencies: {
      ...base,
      terminals: { ...base.terminals, prepareSession: book.commands.prepareTerminal },
      platform: { id: 'linux' },
      files: memoryFiles({ README: 'hi' }),
      worktrees: {
        ...noWorktrees(),
        rootsOf: () => ['/tree'],
        create,
        prepare
      }
    },
    native,
    book,
    folders,
    providers: {
      resolve: (instanceId) => ({
        instanceId,
        native: provider,
        terminal:
          instanceId === 'claude'
            ? { strategy: 'background', jobs: vi.fn() as never, availability: vi.fn() }
            : { strategy: 'direct', launch: vi.fn(), availability: vi.fn() }
      })
    },
    terminals: { closeTerminal: vi.fn(), isDirectTerminal: () => false },
    rename: {} as Parameters<typeof catalogSessionCommands>[0]['rename'],
    sessions: { sessionHistory, cwdInEnvironment: async () => root },
    pulls: () => ({ place, places: vi.fn(), known: vi.fn(), link, unlink: vi.fn() }),
    promptText: catalogueTexts('de')
  })
  const launch = (source?: string, extra: object = {}) =>
    commands.start(
      root,
      parse(sessionsStart.input, { kind: 'native', provider: 'fake', prompt: 'Hallo', source, ...extra }),
      new AbortController().signal
    )
  return {
    file,
    update,
    save,
    provider,
    needsApproval,
    stop,
    create,
    commands,
    book,
    launch,
    start,
    accountStop,
    sessionHistory,
    prepare,
    link,
    run
  }
}

it('startet ohne Fenster, führt das Gespräch im Register, benennt es um und beendet es', async () => {
  const { commands, book, launch, start } = setup()
  const reply = await launch()
  if ('reason' in reply) throw Error(reply.reason)
  const { session } = parse(sessionsStart.output, reply.value)
  expect(start).toHaveBeenCalledOnce()
  expect(book.get(session)).toMatchObject({ kind: 'native', holder: 'core' })
  expect(await commands.edit(root, book.get(session)!, 'Plan')).toMatchObject({ value: { session } })
  expect(book.get(session)?.title).toBe('Plan')
  expect(await commands.edit(root, book.get(session)!)).toMatchObject({ value: { session } })
  expect(book.get(session)?.lifecycle).toBe('ended')
})
it('prüft Konto und Verlauf vor dem Start und übergibt den Auftrag genau einmal', async () => {
  const { book, launch, start, accountStop, sessionHistory } = setup()
  accountStop.mockReturnValueOnce('account-off')
  expect(await launch()).toEqual({ reason: 'account-off' })
  book.background(sid('old'), root, root)
  expect(await launch('old')).toEqual({ reason: 'no-history' })
  expect(start).not.toHaveBeenCalled()
  sessionHistory.mockResolvedValue({ value: [{ kind: 'message', role: 'user', text: 'Vorgeschichte' }] })
  expect(await launch('old')).toMatchObject({ ok: true })
  expect(start).toHaveBeenCalledOnce()
  expect(start.mock.calls[0]?.[0].prompt).toContain('Vorgeschichte')
})

it('bereitet den neuen Worktree vor und verknüpft den Chat im bestehenden PR-Worktree', async () => {
  const { launch, prepare, link, book } = setup()
  const first = await launch(undefined, { worktree: { base: 'main', short: 'demo' } })
  if ('reason' in first) throw Error(first.reason)
  expect(book.get(parse(sessionsStart.output, first.value).session)?.place.cwd).toBe('/tree')
  expect(prepare).toHaveBeenCalledOnce()
  const reply = await launch(undefined, { pullRequest: 'pr1' })
  if ('reason' in reply) throw Error(reply.reason)
  expect(link).toHaveBeenCalledWith({ root, id: 'pr1', session: reply.value.session })
  expect(book.get(parse(sessionsStart.output, reply.value).session)?.place.cwd).toBe('/tree')
  expect(prepare).toHaveBeenCalledOnce()
})
it('übergibt den Prompt beim Hintergrundstart als Argument und verweigert direkte Starts ohne Fenster', async () => {
  const { launch, run, book } = setup()
  expect(await launch(undefined, { kind: 'terminal' })).toEqual({ reason: 'no-window' })
  expect(run).not.toHaveBeenCalled()
  const started = await launch(undefined, { kind: 'terminal', provider: 'claude' })
  const row = book.get(sid('background'))!
  expect(started).toMatchObject({ value: { session: row.id } })
  expect(row.backend.handles).toEqual([row.id, 'background'])
  expect(run.mock.calls.flat()).toContainEqual(['--bg', '--', 'Hallo '])
})

it('prüft Modell und Zustimmung vor dem Anlegen und nennt einen nachträglich gesperrten Worktree', async () => {
  const { launch, create, needsApproval, prepare } = setup()
  const worktree = { base: 'main', short: 'demo' }
  expect(await launch(undefined, { worktree, model: 'unbekannt' })).toEqual({ reason: 'permission-required' })
  needsApproval.mockResolvedValueOnce(true)
  expect(await launch(undefined, { worktree })).toEqual({ reason: 'setup-approval' })
  expect(create).not.toHaveBeenCalled()
  prepare.mockResolvedValueOnce({ ok: false, approval: ['install'], origins: [] })
  expect(await launch(undefined, { worktree })).toMatchObject({
    reason: 'setup-approval',
    detail: { worktree: '/tree' }
  })
})

it('erkennt gleichzeitige und spätere Wiederholungen und verweigert einen leeren Chat ohne Auftrag', async () => {
  const { launch, start } = setup()
  const begin = () => launch(undefined, { request: 'eins' })
  const [first, second] = await Promise.all([begin(), begin()])
  expect(first).toHaveProperty('value.session')
  expect(second).toEqual(first)
  expect(await begin()).toEqual(first)
  expect(await launch(undefined, { prompt: '' })).toEqual({ reason: 'no-history' })
  expect(start).toHaveBeenCalledOnce()
})

it('beendet ein über den Katalog gestartetes Hintergrundterminal über den Stoppdienst', async () => {
  const { launch, stop, commands, book, run } = setup()
  const input = { kind: 'terminal', provider: 'claude', request: 'retry' }
  expect(await launch(undefined, { ...input, model: 'm' })).toHaveProperty('reason')
  expect(run).not.toHaveBeenCalled()
  const first = await launch(undefined, input)
  expect(await launch(undefined, input)).toEqual(first)
  expect(run).toHaveBeenCalledOnce()
  const row = book.get(sid('background'))!
  expect(row.origin.catalogStart).toBe(true)
  expect(row.own).toBe(true)
  expect(await commands.edit(root, row)).toHaveProperty('value')
  expect(stop).toHaveBeenCalledWith(sid('background'))
  expect(await launch(undefined, input)).toEqual(first)
  expect(run).toHaveBeenCalledOnce()
  book.background(row.id, root, root)
  expect(book.get(row.id)?.origin.catalogStart).toBeUndefined()
  expect(await commands.edit(root, row)).toHaveProperty('reason')
  expect(stop).toHaveBeenCalledOnce()
})

it('wartet auf die spätere Bestätigung des Abbruchs und erlaubt erneutes Beenden', async () => {
  const { provider, launch, commands, book } = setup('wait')
  const interrupt = provider.interrupt.bind(provider)
  vi.spyOn(provider, 'interrupt').mockImplementation(async (input) => {
    setTimeout(() => void interrupt(input), 10)
    return { value: true }
  })
  const reply = await launch()
  if ('reason' in reply) throw Error(reply.reason)
  const { session } = parse(sessionsStart.output, reply.value)
  const end = () => commands.edit(root, book.get(session)!)
  expect(await end()).toMatchObject({ value: { session } })
  expect(await end()).toMatchObject({ value: { session } })
  expect(provider.interrupt).toHaveBeenCalledOnce()
})

it('weist einen anderen Auftrag unter derselben Kennung während und nach dem Start ab', async () => {
  const { launch, start } = setup()
  const first = launch(undefined, { request: 'gleich' })
  const changed = () => launch(undefined, { request: 'gleich', prompt: 'Anderer Auftrag' })
  expect(await changed()).toEqual({ reason: 'conflict' })
  expect(await first).toHaveProperty('value.session')
  expect(await changed()).toEqual({ reason: 'conflict' })
  expect(start).toHaveBeenCalledOnce()
})

it('lässt die Wiederholung weiterlaufen, wenn der erste Aufrufer weg ist', async () => {
  const { commands, start } = setup()
  const input = parse(sessionsStart.input, { kind: 'native', provider: 'fake', prompt: 'Hallo', request: 'eins' })
  const first = new AbortController()
  const one = commands.start(root, input, first.signal)
  const two = commands.start(root, input, new AbortController().signal)
  first.abort()
  expect(await one).toEqual({ reason: 'unavailable' })
  expect(await two).toHaveProperty('value.session')
  expect(start).toHaveBeenCalledOnce()
})

it.each(['native', 'terminal'])('blockiert %s nur solange das Register nicht speichert', async (kind) => {
  const { provider, update, launch, run } = setup()
  const open = vi.spyOn(provider, 'open')
  const args = kind === 'terminal' ? { kind, provider: 'claude' } : {}
  update.mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(await launch(undefined, args)).toHaveProperty('reason')
  expect(open).not.toHaveBeenCalled()
  expect(run).not.toHaveBeenCalled()
  expect(await launch(undefined, args)).toHaveProperty('value')
})

it('lässt beim verspäteten Stopp den nächsten Lauf in Ruhe', async () => {
  const { launch, stop, commands, book } = setup()
  await launch(undefined, { kind: 'terminal', provider: 'claude' })
  const row = book.get(sid('background'))!
  stop.mockImplementationOnce(async () => {
    book.reports.background(row.id, root, root)
    return { ok: true }
  })
  await commands.edit(root, row)
  expect(stop).toHaveBeenCalledOnce()
  expect(book.read.get(row.id)?.lifecycle).toBe('live')
})

it('sperrt den Start, wenn der Anbieter keine verlässliche Antwort liefert', async () => {
  const { launch, provider, book } = setup()
  vi.spyOn(provider, 'open').mockRejectedValueOnce(new Error('offline'))
  await launch().catch(() => undefined)
  expect(book.read.snapshot().records).toMatchObject([{ lifecycle: 'unclear' }])
})

it('meldet nach sicherer Ablehnung und fehlgeschlagenem Schließen keinen leeren Chat als Erfolg', async () => {
  const { launch, start, provider } = setup()
  start.mockResolvedValueOnce({ reason: 'permission-required' })
  vi.spyOn(provider, 'close').mockResolvedValueOnce({ reason: 'busy' })
  const begin = () => launch(undefined, { request: 'eins' })
  expect(await begin()).toHaveProperty('reason')
  expect(await begin()).toHaveProperty('reason')
  expect(start).toHaveBeenCalledOnce()
})

it.each([false, true])(
  'lässt dieselbe Anfrage nach vorübergehend voller Platte wieder zu (frisches Profil: %s)',
  async (fresh) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    onTestFinished(() => {
      vi.useRealTimers()
    })
    const { launch, start, provider, update, file, save } = setup()
    if (!fresh) {
      expect(await launch()).toHaveProperty('value.session')
      start.mockClear()
    }
    const open = provider.open.bind(provider)
    vi.spyOn(provider, 'open').mockImplementationOnce(async (...args) => {
      save.mockReturnValue({ ok: false, reason: 'io' })
      update.mockReturnValue({ ok: false, reason: 'io' })
      return open(...args)
    })
    const begin = () => launch(undefined, { request: 'eins' })
    expect(await begin()).toHaveProperty('reason')
    expect(start).not.toHaveBeenCalled()
    save.mockRestore()
    update.mockImplementation(file.update)
    if (fresh) {
      // Der erste Schreibversuch musste das Profil noch umziehen. Dessen Wiederholung hat eine eigene Pause.
      expect(await begin()).toHaveProperty('reason')
      expect(start).not.toHaveBeenCalled()
      vi.setSystemTime(Date.now() + 60_000)
    }
    expect(await begin()).toHaveProperty('value.session')
    expect(start).toHaveBeenCalledOnce()
  }
)
