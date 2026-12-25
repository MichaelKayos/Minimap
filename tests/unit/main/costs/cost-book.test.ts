import { jsonCosts } from '@src/main/adapters/app-data/cost-profile'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import lines from '@fixtures/claude-data/usage.json'
import { createAppData } from '@src/main/adapters/app-data'
import { usageTranscripts } from '@src/main/adapters/claude-data'
import { createCostBook, type CostBookRead } from '@src/main/costs'
import { costBookFile } from '@src/main/adapters/app-data/cost-book-file'
import type { AppData } from '@src/main/ports/app-data'
import type { UsageTranscripts } from '@src/main/ports/usage-transcripts'
import { projectFolderName, type UsageState } from '@src/shared/claude-data/usage-session'
import { totalsBy } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const text = (...names: Name[]): string => names.map((name) => JSON.stringify(lines[name]) + '\n').join('')

const ORIGIN = '00000000-0000-4000-8000-000000000001'
const FORK = '00000000-0000-4000-8000-000000000002'
const WORKTREE = '00000000-0000-4000-8000-000000000003'
const ENVIRONMENT = '/work/demo'
const WORKTREE_PATH = '/work/demo/.claude/worktrees/x'

const root = mkdtempSync(join(tmpdir(), 'minimap-cost-book-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

let count = 0
/** Ein eigener Ordner `~/.claude` und Benutzerdatenordner je Test; die Uhr steht, bis der Test sie stellt. */
function setup({ saveEveryMs = 0 } = {}) {
  const dir = join(root, String(count++))
  const claude = join(dir, 'claude')
  const userData = join(dir, 'user-data')
  const main = join(claude, 'projects', projectFolderName(ENVIRONMENT))
  const worktree = join(claude, 'projects', projectFolderName(WORKTREE_PATH))
  for (const folder of [main, worktree, userData]) mkdirSync(folder, { recursive: true })
  const clock = { ms: Date.parse('2026-12-19T10:00:00.000Z') }
  const log = { info: vi.fn(), warn: vi.fn() }
  const appData = createAppData((file) => join(userData, file))
  const bookPath = join(userData, costBookFile(ENVIRONMENT, 'posix'))
  const open = (usage: UsageTranscripts = usageTranscripts(() => claude), data: AppData = appData) =>
    createCostBook({
      costProfile: jsonCosts(data, 'posix'),
      usage,
      worktreesOf: () => [WORKTREE_PATH],
      platform: 'posix',
      timeZone: () => 'Europe/Berlin',
      log,
      now: () => new Date(clock.ms),
      saveEveryMs
    })
  const write = (name: string, content: string, folder = main): string => {
    const file = join(folder, name)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, content)
    return file
  }
  return { open, write, bookPath, clock, log, worktree, claude, appData }
}

const session = (read: CostBookRead, id: string) => read.sessions.find((usage) => usage.sessionId === id)
const answers = (read: CostBookRead, id: string) =>
  totalsBy(session(read, id)?.buckets ?? {}, () => 'alle')['alle']?.answers ?? 0

describe('Kostenbuch: vergessen', () => {
  const inside = (folder: string) => folder === ENVIRONMENT

  it('schreibt beim Abbau nichts mehr zu einem Ordner, dessen Daten weg sind', async () => {
    const { open, write, bookPath } = setup({ saveEveryMs: 60_000 })
    const file = write(`${ORIGIN}.jsonl`, text('user', 'thinking'))
    const book = open()
    await book.refresh(ENVIRONMENT)
    appendFileSync(file, text('nextDay'))
    await book.refresh(ENVIRONMENT)
    book.forget(inside)
    rmSync(bookPath)
    book.dispose()
    expect(existsSync(bookPath)).toBe(false)
  })

  it('schreibt auch nach einem Lesen nichts, das währenddessen noch lief, und lässt andere Ordner in Ruhe', async () => {
    const { open, bookPath } = setup()
    let finish = (_state: UsageState) => {}
    const reading = new Promise<UsageState>((resolve) => (finish = resolve))
    const book = open({ read: () => reading } as UsageTranscripts)
    const pending = book.refresh(ENVIRONMENT)
    book.noteLinks(ENVIRONMENT, { [ORIGIN]: { tickets: ['a/1'], features: [], epics: [] } })
    expect(existsSync(bookPath)).toBe(true)
    book.forget((folder) => folder === '/work/anders')
    book.noteLinks(ENVIRONMENT, { [ORIGIN]: { tickets: ['a/2'], features: [], epics: [] } })
    expect(readFileSync(bookPath, 'utf8')).toContain('a/2')
    book.forget(inside)
    rmSync(bookPath)
    finish({ sessions: {} })
    await pending
    book.dispose()
    expect(existsSync(bookPath)).toBe(false)
  })
})

describe('Kostenbuch: weiterlesen und behalten', () => {
  it('schreibt je Umgebung eine Datei und liest nach einem Neustart nur, was dazukam', async () => {
    const { open, write, bookPath, worktree, claude } = setup()
    const file = write(`${ORIGIN}.jsonl`, text('user', 'thinking'))
    write(`${WORKTREE}.jsonl`, text('worktreeState', 'worktreeAnswer'), worktree)
    const first = await open().refresh(ENVIRONMENT)
    expect(first.book).toBe('stored')
    expect(answers(first, ORIGIN)).toBe(1)
    expect(answers(first, WORKTREE)).toBe(1)
    const stored = JSON.parse(readFileSync(bookPath, 'utf8'))
    expect(stored).toMatchObject({ version: 1, environment: ENVIRONMENT })
    expect(stored.sessions[ORIGIN].main.mark.offset).toBe(text('user', 'thinking').length)

    appendFileSync(file, text('nextDay'))
    const read = vi.fn<UsageTranscripts['read']>((scope, previous) =>
      usageTranscripts(() => claude).read(scope, previous)
    )
    const again = await open({ read }).refresh(ENVIRONMENT)
    // Der Port bekommt den gespeicherten Stand und liest ab dessen Stelle weiter.
    expect(read.mock.calls[0]![1]?.sessions[ORIGIN]?.main?.mark.offset).toBe(text('user', 'thinking').length)
    expect(read.mock.calls[0]![0].worktrees).toEqual([WORKTREE_PATH])
    expect(answers(again, ORIGIN)).toBe(2)
  })

  it('behält die Summen eines gelöschten Transkripts mit „Transkript gelöscht“, auch nach einem Neustart', async () => {
    const { open, write } = setup()
    const file = write(`${ORIGIN}.jsonl`, text('thinking', 'costState'))
    write(`${ORIGIN}/subagents/agent-a1b2c3.jsonl`, text('subagent'))
    await open().refresh(ENVIRONMENT)
    rmSync(file)
    rmSync(join(file, '..', ORIGIN), { recursive: true })
    const gone = await open().refresh(ENVIRONMENT)
    expect(session(gone, ORIGIN)).toMatchObject({ transcriptMissing: true, reported: { kind: 'own' } })
    expect(answers(gone, ORIGIN)).toBe(2)
    const later = await open().refresh(ENVIRONMENT)
    expect(session(later, ORIGIN)?.transcriptMissing).toBe(true)
    expect(answers(later, ORIGIN)).toBe(2)
  })

  it('liest ein Transkript, das wieder erscheint, ab der gespeicherten Stelle weiter', async () => {
    const { open, write } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    await open().refresh(ENVIRONMENT)
    rmSync(write(`${ORIGIN}.jsonl`, text('thinking')))
    await open().refresh(ENVIRONMENT)
    write(`${ORIGIN}.jsonl`, text('thinking', 'nextDay'))
    const back = await open().refresh(ENVIRONMENT)
    expect(session(back, ORIGIN)?.transcriptMissing).toBe(false)
    expect(answers(back, ORIGIN)).toBe(2)
  })

  it('zählt die kopierten Antworten einer späteren Abzweigung nicht, auch wenn der Ursprung gelöscht ist', async () => {
    const { open, write } = setup()
    const origin = write(`${ORIGIN}.jsonl`, text('user', 'nextDay', 'costState'))
    await open().refresh(ENVIRONMENT)
    rmSync(origin)
    write(`${FORK}.jsonl`, text('forkStart', 'forkCopy', 'forkOwn', 'forkCostState'))
    const read = await open().refresh(ENVIRONMENT)
    expect(answers(read, ORIGIN)).toBe(1)
    expect(answers(read, FORK)).toBe(1)
    expect(session(read, FORK)?.reported.kind).toBe('without-origin')
  })

  it('trägt gemeldete Kosten nach, die erst nach dem Lesen erscheinen', async () => {
    const { open, write } = setup()
    const file = write(`${ORIGIN}.jsonl`, text('user', 'thinking'))
    expect(session(await open().refresh(ENVIRONMENT), ORIGIN)?.reported).toEqual({ kind: 'missing' })
    appendFileSync(file, text('costState'))
    expect(session(await open().refresh(ENVIRONMENT), ORIGIN)?.reported.kind).toBe('own')
  })

  it('merkt sich die zuletzt bekannten Tickets, Features und Epics je Session', async () => {
    const { open, write } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    const book = open()
    await book.refresh(ENVIRONMENT)
    book.noteLinks(ENVIRONMENT, { [ORIGIN]: { tickets: ['kosten/05'], features: ['kosten'], epics: ['e1'] } })
    book.flush()
    const read = await open().refresh(ENVIRONMENT)
    expect(read.links[ORIGIN]).toEqual({ tickets: ['kosten/05'], features: ['kosten'], epics: ['e1'] })
  })
})

describe('Kostenbuch: kaputte und unlesbare Dateien', () => {
  it('baut eine kaputte Datei aus den Transkripten neu auf, mit Hinweis und Sicherung', async () => {
    const { open, write, bookPath, log } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    writeFileSync(bookPath, '{ kaputt')
    const read = await open().refresh(ENVIRONMENT)
    expect(read).toMatchObject({ book: 'stored', rebuiltAt: '2026-12-19T10:00:00.000Z' })
    expect(answers(read, ORIGIN)).toBe(1)
    expect(log.info).toHaveBeenCalledWith('cost-book.rebuilt', { reason: 'corrupt' })
    const stored = JSON.parse(readFileSync(bookPath, 'utf8'))
    expect(stored.rebuiltAt).toBe('2026-12-19T10:00:00.000Z')
    expect(Object.keys(stored.sessions)).toEqual([ORIGIN])
    // Der Hinweis bleibt nach einem Neustart.
    expect((await open().refresh(ENVIRONMENT)).rebuiltAt).toBe('2026-12-19T10:00:00.000Z')
  })

  it('liest einen ungültigen Eintrag neu und behält die übrigen', async () => {
    const { open, write, bookPath } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    const kept = write(`${FORK}.jsonl`, text('forkOwn'))
    await open().refresh(ENVIRONMENT)
    rmSync(kept)
    const stored = JSON.parse(readFileSync(bookPath, 'utf8'))
    stored.sessions[ORIGIN].main.usage.buckets = 'kaputt'
    writeFileSync(bookPath, JSON.stringify(stored))
    const read = await open().refresh(ENVIRONMENT)
    expect(read.rebuiltAt).toBeDefined()
    expect(answers(read, ORIGIN)).toBe(1)
    // Die Abzweigung hat kein Transkript mehr; ihre Summen kommen aus dem Kostenbuch.
    expect(session(read, FORK)).toMatchObject({ transcriptMissing: true })
    expect(answers(read, FORK)).toBe(1)
  })

  it('überschreibt eine nicht lesbare Datei nicht und nimmt sie, sobald sie lesbar ist', async () => {
    const { open, write, bookPath, log } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    mkdirSync(bookPath)
    const book = open()
    const read = await book.refresh(ENVIRONMENT)
    expect(read.book).toBe('unavailable')
    expect(answers(read, ORIGIN)).toBe(1)
    book.flush()
    expect(log.warn).toHaveBeenCalledWith('cost-book.read', { reason: 'io' })
    rmSync(bookPath, { recursive: true })
    writeFileSync(bookPath, '{}')
    expect((await book.refresh(ENVIRONMENT)).book).toBe('stored')
    expect(Object.keys(JSON.parse(readFileSync(bookPath, 'utf8')).sessions)).toEqual([ORIGIN])
  })

  it('schreibt nach einem fehlgeschlagenen Lesen nicht, auch wenn die Datei inzwischen lesbar ist', async () => {
    const { open, write, bookPath, appData } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    const gone = write(`${FORK}.jsonl`, text('forkOwn'))
    await open().refresh(ENVIRONMENT)
    rmSync(gone)
    const before = readFileSync(bookPath, 'utf8')
    let fail = true
    const flaky: AppData = {
      ...appData,
      read: (file) => (fail ? { ok: false, reason: 'io' } : appData.read(file))
    }
    const book = open(undefined, flaky)
    const read = await book.refresh(ENVIRONMENT)
    expect(read.book).toBe('unavailable')
    expect(session(read, FORK)).toBeUndefined()
    book.flush()
    expect(readFileSync(bookPath, 'utf8')).toBe(before)
    fail = false
    const again = await book.refresh(ENVIRONMENT)
    expect(again.book).toBe('stored')
    expect(session(again, FORK)).toMatchObject({ transcriptMissing: true })
  })

  it('verwirft ein Lesen ohne gespeicherten Stand, wenn die Datei währenddessen gelesen wurde', async () => {
    const { open, write, bookPath, appData, claude } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    const gone = write(`${FORK}.jsonl`, text('forkOwn'))
    await open().refresh(ENVIRONMENT)
    rmSync(gone)
    let fail = true
    let release: (() => void) | undefined
    const flaky: AppData = {
      ...appData,
      read: (file) => (fail ? { ok: false, reason: 'io' } : appData.read(file))
    }
    const slow: UsageTranscripts = {
      read: async (scope, previous) => {
        if (!release) await new Promise<void>((resolve) => (release = resolve))
        return usageTranscripts(() => claude).read(scope, previous)
      }
    }
    const book = open(slow, flaky)
    const reading = book.refresh(ENVIRONMENT)
    await vi.waitFor(() => expect(release).not.toBe(undefined))
    fail = false
    book.noteLinks(ENVIRONMENT, { [ORIGIN]: { tickets: ['t'], features: [], epics: [] } })
    release!()
    await reading
    book.flush()
    expect(Object.keys(JSON.parse(readFileSync(bookPath, 'utf8')).sessions).sort()).toEqual([ORIGIN, FORK].sort())
    expect(session(await book.refresh(ENVIRONMENT), FORK)).toMatchObject({ transcriptMissing: true })
  })

  it('lässt die Datei einer neueren Fassung unverändert', async () => {
    const { open, write, bookPath } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    writeFileSync(bookPath, JSON.stringify({ version: 99, environment: ENVIRONMENT }))
    const book = open()
    const read = await book.refresh(ENVIRONMENT)
    book.flush()
    expect(read.book).toBe('newer')
    expect(answers(read, ORIGIN)).toBe(1)
    expect(JSON.parse(readFileSync(bookPath, 'utf8'))).toEqual({ version: 99, environment: ENVIRONMENT })
  })

  it('wirft nicht, wenn das Schreiben fehlschlägt, und versucht es beim nächsten Mal wieder', async () => {
    const { write, log } = setup()
    write(`${ORIGIN}.jsonl`, text('thinking'))
    const update = vi.fn(() => ({ ok: false, reason: 'io' }) as const)
    const usage: UsageTranscripts = { read: async () => ({ sessions: {} }) }
    const appData = { read: () => ({ ok: true as const, value: undefined }), update }
    const book = createCostBook({
      costProfile: jsonCosts(appData, 'posix'),
      usage,
      worktreesOf: () => [],
      platform: 'posix',
      timeZone: () => 'UTC',
      log,
      now: () => new Date(0)
    })
    book.noteLinks(ENVIRONMENT, { [ORIGIN]: { tickets: ['t'], features: [], epics: [] } })
    expect(log.warn).toHaveBeenCalledWith('cost-book.save', { reason: 'io' })
    book.flush()
    expect(update).toHaveBeenCalledTimes(2)
  })
})

describe('Kostenbuch: Reihenfolge und Schreiben', () => {
  it('liest je Umgebung nacheinander, jedes Mal mit dem vorigen Stand, und fasst spätere Aufrufe zusammen', async () => {
    const { open } = setup()
    const states: UsageState[] = []
    let release = () => {}
    let running = 0
    const read = vi.fn<UsageTranscripts['read']>(async (_scope, previous) => {
      running += 1
      expect(running).toBe(1)
      await new Promise<void>((resolve) => (release = resolve))
      running -= 1
      const next: UsageState = { sessions: { ...previous?.sessions } }
      states.push(next)
      return next
    })
    const book = open({ read })
    const first = book.refresh(ENVIRONMENT)
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1))
    const second = book.refresh(ENVIRONMENT)
    const third = book.refresh(ENVIRONMENT)
    expect(third).toBe(second)
    release()
    await first
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    release()
    await second
    expect(read).toHaveBeenCalledTimes(2)
    expect(read.mock.calls[1]![1]).toBe(states[0])
  })

  it('schreibt nur Änderungen und höchstens alle `saveEveryMs`; `flush` schreibt den Rest', async () => {
    const { open, write, bookPath, clock } = setup({ saveEveryMs: 15_000 })
    const file = write(`${ORIGIN}.jsonl`, text('thinking'))
    const book = open()
    await book.refresh(ENVIRONMENT)
    const offset = () => JSON.parse(readFileSync(bookPath, 'utf8')).sessions[ORIGIN].main.mark.offset
    expect(offset()).toBe(text('thinking').length)
    appendFileSync(file, text('nextDay'))
    clock.ms += 1_000
    await book.refresh(ENVIRONMENT)
    expect(offset()).toBe(text('thinking').length)
    clock.ms += 15_000
    await book.refresh(ENVIRONMENT)
    expect(offset()).toBe(text('thinking', 'nextDay').length)
    appendFileSync(file, text('fallback'))
    await book.refresh(ENVIRONMENT)
    book.dispose()
    expect(offset()).toBe(text('thinking', 'nextDay', 'fallback').length)
  })

  it('schreibt nichts, wenn sich nichts änderte', async () => {
    const appData = {
      read: vi.fn(() => ({ ok: true as const, value: undefined })),
      update: vi.fn(() => ({ ok: true }) as const)
    }
    const quiet = createCostBook({
      costProfile: jsonCosts(appData, 'posix'),
      usage: { read: async () => ({ sessions: {} }) },
      worktreesOf: () => [],
      platform: 'posix',
      timeZone: () => 'UTC',
      log: { info: vi.fn(), warn: vi.fn() },
      now: () => new Date(0),
      saveEveryMs: 0
    })
    await quiet.refresh(ENVIRONMENT)
    await quiet.refresh(ENVIRONMENT)
    quiet.noteLinks(ENVIRONMENT, {})
    quiet.flush()
    expect(appData.update).not.toHaveBeenCalled()
  })
})

describe('Kostenbuch: Datei je Umgebung', () => {
  it('hat einen festen Namen je Ordner, unter Windows ohne Groß und klein', () => {
    expect(costBookFile('/work/demo', 'posix')).toBe(costBookFile('/work/demo', 'posix'))
    expect(costBookFile('/work/demo', 'posix')).not.toBe(costBookFile('/work/other', 'posix'))
    expect(costBookFile('C:\\Work\\Demo', 'win32')).toBe(costBookFile('c:/work/demo', 'win32'))
    expect(costBookFile('/work/demo', 'posix')).toMatch(/^cost-book-[0-9a-f]{32}\.json$/)
  })
})
