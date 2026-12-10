// Das Lesemodell (Kacheln und Startseite) aus einem Ordner mit Beispieldateien,
// ohne das Agent SDK: Die Liste der Sessions kommt aus dem Test.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'
import { claudeData, type LocatedSession } from '../../../../src/main/adapters/claude-data'
import { claudeCli } from '../../../../src/main/adapters/claude-cli'
import { watchActivity, type ActivityWatch } from '../../../../src/main/sessions/activity'
import { overviewOf, sessionsOf } from '../../../../src/main/sessions/session-list'
import { createStartedFromScanner, createStartedFromStore } from '../../../../src/main/sessions/started-from'
import { fakeFileWatcher } from '../../../fakes/file-watcher'

vi.mock('@anthropic-ai/claude-agent-sdk', () => ({}))

/** Das Protokoll, das die Sessions sonst reichen. */
const log = { error: vi.fn(), info: vi.fn() }
const home = join(import.meta.dirname, '../../../../fixtures/sessions', 'claude-home')
const environment = resolve('/demo')
/** Die Umgebung ohne Worktrees, wie ohne Git. */
const folders = { path: environment, roots: [] }
const drafted = 'aaaaaaaa-0000-4000-8000-000000000001'
const archived = 'bbbbbbbb-0000-4000-8000-000000000002'

const listed: LocatedSession[] = [
  { sessionId: drafted, cwd: environment, summary: 'Entwurf', createdAt: 1, lastModified: 1 },
  { sessionId: archived, cwd: environment, summary: 'Alt', createdAt: 2, lastModified: 2 },
  { sessionId: 'cccccccc-0000-4000-8000-000000000003', cwd: resolve('/anderswo'), summary: 'Fremd', lastModified: 3 }
]

const ended = {
  inBackground: () => [],
  firstStartOf: () => undefined,
  clearedFrom: () => undefined,
  activityOf: () => ({ status: 'ended', location: 'nowhere' })
} as unknown as ActivityWatch

async function readModel() {
  const data = claudeData(
    {
      claudeDir: () => home,
      desktopSessionsDirs: () => [join(home, 'desktop')],
      managedSettingsDir: () => join(home, 'managed'),
      readsLocalSettingsAtRepositoryRoot: false
    },
    { error: vi.fn(), info: vi.fn() },
    fakeFileWatcher(),
    { listSessions: async () => listed, renameSession: vi.fn(), archiveSession: vi.fn() }
  )
  const all = await data.listSessions()
  const transcripts = await data.watchTranscripts(vi.fn())
  const desktop = await data.watchDesktopArchive(vi.fn())
  return { all, transcripts, desktop }
}

describe('Lesemodell aus Beispieldateien', () => {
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
      { cli: claudeCli({ runClaude }), data: { readHostApp: async () => undefined }, log },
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
})
