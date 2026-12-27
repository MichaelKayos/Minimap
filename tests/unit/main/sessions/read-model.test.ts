// Das Lesemodell (Kacheln und Startseite) aus einem Ordner mit Beispieldateien,
// ohne das Agent SDK: Die Liste der Sessions kommt aus dem Test.
import { absolutePath, type SessionId } from '@src/shared/brands'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { claudeData, type LocatedSession } from '@src/main/adapters/claude-data'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity, type ActivityWatch } from '@src/main/sessions/activity'
import { cacheSessionList } from '@src/main/sessions/session-inventory'
import { overviewOf, sessionsOf } from '@src/main/sessions/session-list'
import { createStartedFromScanner } from '@src/main/sessions/started-from'
import { createStartedFromStore } from '@src/main/adapters/app-data/started-from'
import { fakeFileWatcher } from '../../../fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOn } from '@tests/fakes/cli-calls'

vi.mock('@anthropic-ai/claude-agent-sdk', () => ({}))

/** Das Protokoll, das die Sessions sonst reichen. */
const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
const home = join(import.meta.dirname, '../../../../fixtures/sessions', 'claude-home')
const environment = absolutePath(resolve('/demo'))
/** Die Umgebung ohne Worktrees, wie ohne Git. */
const folders = { path: environment, roots: [] }
const drafted = sid('aaaaaaaa-0000-4000-8000-000000000001')
const archived = sid('bbbbbbbb-0000-4000-8000-000000000002')

const listed: LocatedSession[] = [
  { sessionId: drafted, cwd: environment, summary: 'Entwurf', createdAt: 1, lastModified: 1 },
  { sessionId: archived, cwd: environment, summary: 'Alt', createdAt: 2, lastModified: 2 },
  {
    sessionId: sid('cccccccc-0000-4000-8000-000000000003'),
    cwd: absolutePath(resolve('/anderswo')),
    summary: 'Fremd',
    lastModified: 3
  }
]

const ended = {
  inBackground: () => [],
  firstStartOf: () => undefined,
  clearedFrom: () => undefined,
  activityOf: () => ({ status: 'ended', location: 'nowhere' })
} as unknown as ActivityWatch

function fromStore(store: NonNullable<Parameters<typeof claudeData>[3]>) {
  return claudeData(
    {
      claudeDir: () => home,
      desktopSessionsDirs: () => [join(home, 'desktop')],
      managedSettingsDir: () => join(home, 'managed'),
      readsLocalSettingsAtRepositoryRoot: false
    },
    { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
    fakeFileWatcher(),
    store
  )
}

async function readModel(sessions: LocatedSession[] = listed) {
  const data = fromStore({
    listSessions: async () => sessions,
    getSessionInfo: vi.fn(),
    renameSession: vi.fn(),
    archiveSession: vi.fn()
  })
  const all = await data.listSessions()
  const transcripts = await data.watchTranscripts(vi.fn())
  const desktop = await data.watchDesktopArchive(vi.fn())
  return { all, transcripts, desktop }
}

describe('Lesemodell aus Beispieldateien', () => {
  it('führt das Inventar bei neuen, geänderten, umbenannten, archivierten und gelöschten Sessions wie das SDK', async () => {
    const store = new Map(listed.map((row) => [row.sessionId, row]))
    const listSessions = vi.fn(async () => [...store.values()].sort((a, b) => b.lastModified - a.lastModified))
    const getSessionInfo = vi.fn(async (id: SessionId) => store.get(id))
    const data = fromStore({ listSessions, getSessionInfo, renameSession: vi.fn(), archiveSession: vi.fn() })
    const inventory = cacheSessionList(data, vi.fn())
    const id = sid('neu')
    const created = { sessionId: id, cwd: absolutePath(resolve('/demo/src')), summary: 'Neu', lastModified: 4 }
    try {
      await inventory.read()
      async function expectParity(full = 0) {
        const current = await inventory.read()
        expect(listSessions).toHaveBeenCalledTimes(full)
        expect(current).toEqual(await data.listSessions())
        listSessions.mockClear()
      }
      listSessions.mockClear()
      store.set(id, created)
      inventory.changed({ kind: 'metadata', sessionId: id })
      await expectParity()
      store.set(drafted, { ...listed[0]!, lastModified: 5 })
      inventory.changed({ kind: 'append', sessionId: drafted })
      await expectParity()
      store.set(id, { ...created, summary: 'Neuer Titel', lastModified: 6 })
      inventory.changed({ kind: 'append', sessionId: id })
      await expectParity()
      store.set(id, { ...store.get(id)!, archived: true })
      inventory.changed({ kind: 'archive', sessionId: id })
      await expectParity()
      store.delete(drafted)
      inventory.changed({ kind: 'removed', sessionId: drafted })
      await expectParity(1)
      expect(getSessionInfo.mock.calls).toEqual([[id], [drafted], [id], [id]])
    } finally {
      inventory.close()
    }
  })

  it('zeigt die Sessions der Umgebung mit Model, letzter Nachricht und Subagents', async () => {
    const { all, transcripts, desktop } = await readModel()

    const sessions = await sessionsOf(folders, all, transcripts, desktop, ended)

    expect(sessions.map((session) => session.id)).toEqual([drafted, archived])
    expect(sessions[0]).toMatchObject({
      title: 'Entwurf',
      model: 'claude-opus-5-5',
      lastMessage: 'Ich habe die Datei gelesen. Der Test ist grün.',
      archived: false,
      // Aus dem `entrypoint` des Transkripts: Kachel, Kopfzeile und Umschalter zeigen sie.
      origin: 'app',
      subagents: [{ id: 'p1', name: 'Prüfer', status: 'finished' }]
    })
    // Das Archiv der Desktop-App genügt.
    expect(sessions[1]).toMatchObject({ title: 'Alt', archived: true })
  })

  it('zeigt auch die Session in einem Worktree neben dem Ordner, mit dem Worktree', async () => {
    const { all, transcripts, desktop } = await readModel()
    const worktree = resolve('/anderswo')

    const sessions = await sessionsOf({ path: environment, roots: [worktree] }, all, transcripts, desktop, ended)

    expect(sessions.map((session) => [session.title, session.worktree])).toEqual([
      ['Entwurf', undefined],
      ['Alt', undefined],
      ['Fremd', worktree]
    ])
  })

  it('zeigt die Session eines entfernten Worktrees neben dem Ordner weiter, als „Worktree entfernt“ (worktree-management/11)', async () => {
    const { all, transcripts, desktop } = await readModel()
    // Wie Minimap ihn merkt: unter Windows klein und mit `/`.
    const removed = resolve('/anderswo').replaceAll('\\', '/').toLowerCase()

    const sessions = await sessionsOf(
      { path: environment, roots: [], removed: [removed] },
      all,
      transcripts,
      desktop,
      ended
    )

    expect(sessions.map((session) => [session.title, session.worktree, session.worktreeRemoved])).toEqual([
      ['Entwurf', undefined, undefined],
      ['Alt', undefined, undefined],
      ['Fremd', undefined, true]
    ])
  })

  it('gibt es den Worktree am selben Ort wieder, gilt er', async () => {
    const { all, transcripts, desktop } = await readModel()
    const worktree = resolve('/anderswo')

    const sessions = await sessionsOf(
      { path: environment, roots: [worktree], removed: [worktree] },
      all,
      transcripts,
      desktop,
      ended
    )

    expect(sessions.at(-1)).toMatchObject({ worktree, worktreeRemoved: undefined })
  })

  it('blendet Inbox-IDs im SDK-Inventar, in der Live-Liste und in der Startseite aus', async () => {
    const stored = sid('aaaa0000-0000-4000-8000-000000000001')
    const running = sid('aaaa0000-0000-4000-8000-000000000002')
    const { all, transcripts, desktop } = await readModel([
      ...listed,
      { sessionId: stored, cwd: environment, summary: 'Inbox aus dem Inventar', lastModified: 1 }
    ])
    const withInbox = { ...folders, hiddenSessionIds: new Set([stored, running]) }
    const activity: ActivityWatch = {
      ...ended,
      inBackground: () => [[running, { cwd: environment, name: 'Inbox aus der laufenden Liste' }]],
      activityOf: (id) =>
        id === running || id === stored ? { status: 'needs-you', location: 'background' } : ended.activityOf(id)
    }

    expect((await sessionsOf(withInbox, all, transcripts, desktop, activity)).map(({ id }) => id)).toEqual([
      drafted,
      archived
    ])
    expect(await overviewOf(withInbox, all, transcripts, desktop, activity)).toEqual({ count: 1, status: 'ended' })
  })

  it('zählt auf der Startseite nur, was nicht archiviert ist', async () => {
    const { all, transcripts, desktop } = await readModel()

    expect(await overviewOf(folders, all, transcripts, desktop, ended)).toEqual({ count: 1, status: 'ended' })
  })

  it('zeigt eine Session nach /clear als dieselbe, unter der neuen ID', async () => {
    const { all, transcripts, desktop } = await readModel()
    // Das neue Transkript nennt die ID vor /clear in seiner ersten Zeile.
    const cleared = {
      ...transcripts,
      clearedFrom: async (sessionId: string) => (sessionId === archived ? drafted : undefined)
    }

    const sessions = await sessionsOf(folders, all, cleared, desktop, ended)

    expect(sessions.map((session) => session.id)).toEqual([archived])
    expect(sessions[0]).toMatchObject({ replaces: [drafted] })
  })

  it('zeigt eine Session im Hintergrund nach /clear als dieselbe, wie die Abfragen es sahen', async () => {
    const { all, transcripts, desktop } = await readModel()
    // Im Hintergrund nennt kein Transkript die alte ID. Die Abfragen sahen den Wechsel.
    const watched = { ...ended, clearedFrom: (sessionId: string) => (sessionId === archived ? drafted : undefined) }

    const sessions = await sessionsOf(folders, all, transcripts, desktop, watched)

    expect(sessions.map((session) => session.id)).toEqual([archived])
    expect(sessions[0]).toMatchObject({ replaces: [drafted] })
  })

  it('verbindet die IDs vor und nach /clear im Hintergrund über die Abfragen von claude agents', async () => {
    const { all, transcripts, desktop } = await readModel()
    vi.useFakeTimers()
    const job = (sessionId: string) => ({ sessionId, id: 'aaaaaaaa', kind: 'background', status: 'idle' })
    const answers = [[job(drafted)], [job(archived)]]
    const runClaude = vi.fn(async () => ({ exitCode: 0, stdout: JSON.stringify(answers.shift() ?? []), stderr: '' }))
    // Das alte `attach` ist in der App noch offen.
    const activity = watchActivity(
      { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
      () => true,
      vi.fn(),
      (sessionId) => sessionId === drafted,
      () => false
    )
    try {
      await vi.advanceTimersByTimeAsync(0)
      await vi.advanceTimersByTimeAsync(2_000)

      const sessions = await sessionsOf(folders, all, transcripts, desktop, activity)

      expect(sessions.map((session) => session.id)).toEqual([archived])
      expect(sessions[0]).toMatchObject({ replaces: [drafted], location: 'background' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('nennt die startende Session, sobald die Suche in den Transkripten ein Paar fand', async () => {
    const { all, transcripts, desktop } = await readModel()
    const modelFolder = mkdtempSync(join(tmpdir(), 'minimap-model-'))
    const store = createStartedFromStore(createAppData((name) => join(modelFolder, name)))
    const found = vi.fn()
    const scanner = createStartedFromScanner(store, found, vi.fn())
    const withStarts = {
      ...transcripts,
      startedSessionsOf: async (ids: string[]) => (ids.includes(drafted) ? [{ attachId: 'bbbbbbbb' }] : []),
      launchedFrom: async () => undefined
    }
    const source = { pairs: () => store.pairs(), scan: scanner.request }

    const first = await sessionsOf(folders, all, withStarts, desktop, ended, source)
    expect(first.map((session) => session.startedFrom)).toEqual([undefined, undefined])

    await vi.waitFor(() => expect(found).toHaveBeenCalled())
    const next = await sessionsOf(folders, all, withStarts, desktop, ended, source)
    expect(next.map((session) => session.startedFrom)).toEqual([undefined, drafted])
  })

  it('zeigt einen Job von `claude --bg` nach `/clear` nur einmal, unter der jüngsten ID', async () => {
    // Jedes `/clear` führt den Job unter neuer ID weiter. Die alten Transkripte
    // bleiben mit demselben Namen liegen und nennen die neue ID nicht; die App
    // hat den Wechsel nicht miterlebt (`clearedFrom` der Abfragen fehlt).
    const first = sid('1a2b3c4d-0000-4000-8000-000000000011')
    const second = sid('2b3c4d5e-0000-4000-8000-000000000012')
    const current = sid('3c4d5e6f-0000-4000-8000-000000000013')
    const rounds: LocatedSession[] = [first, second, current].map((sessionId, index) => ({
      sessionId,
      cwd: environment,
      summary: 'Plugin bauen',
      createdAt: 10 + index,
      lastModified: 10 + index
    }))
    const { all, transcripts, desktop } = await readModel(rounds)
    const running = {
      ...ended,
      activityOf: (sessionId: string) =>
        sessionId === current ? { status: 'running', location: 'background' } : { status: 'ended', location: 'nowhere' }
    } as unknown as ActivityWatch

    const sessions = await sessionsOf(folders, all, transcripts, desktop, running)

    expect(sessions.map((session) => session.id)).toEqual([current])
    expect(sessions[0]).toMatchObject({
      title: 'Plugin bauen',
      replaces: [second, first],
      lastMessage: 'Runde 3 erledigt.'
    })
  })
})
