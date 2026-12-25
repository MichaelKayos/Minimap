import { documentWords } from '@tests/support/studio-document'
import { createHandoffJournal } from '@src/main/adapters/app-data/handoff-journal'
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createHandoffResults, type HandoffResults } from '@src/main/studio/handoff-results'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { AppData, AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { LANGUAGES } from '@src/shared/i18n'
import type { SessionStatus } from '@src/shared/session'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import { fakeFileWatcher, type FakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(__dirname, '../../../../fixtures/design-studio/studio')
const handoff = 'ho-01m9j8wh4r6m9wcn36'
const first = 'an-01m9j631vryj1tbam6'
const second = 'an-01m9j6fccr5vx1ywcy'
const kunde = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')

function memoryAppData(): AppData {
  const stored = new Map<AppFile, unknown>()
  return {
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: () => ({ ok: true }),
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      stored.set(file, JSON.parse(JSON.stringify(next)))
      return { ok: true }
    }
  }
}

/** Der Auftrag aus dem Beispiel, ohne `## Ergebnis` darunter, mit diesem Ergebnistext. */
async function handoffWith(result: string): Promise<string> {
  const text = await readFile(join(fixtures, `handoffs/${handoff}.md`), 'utf8')
  return `${text.replace(/\r\n/g, '\n').split('## Ergebnis')[0]}## Ergebnis\n\n${result}`
}

const reviewOf = async (env: string, note: string): Promise<string | undefined> =>
  /review: (\S+)/.exec(await readFile(join(env, '.minimap/studio/notes', `${note}.md`), 'utf8'))?.[1]

describe('Ergebnisse der Aufträge (Q15, N11, S8)', () => {
  let directory: string
  let env: AbsolutePath
  let worktree: string
  let watcher: FakeFileWatcher
  let session: {
    id: typeof kunde
    status?: SessionStatus
    worktree?: string
    worktreeRemoved?: true
    lastTurnInterrupted?: true
  }
  let journal: ReturnType<typeof createHandoffJournal>
  let results: HandoffResults | undefined
  const changed = vi.fn()
  /** Was das Transkript frisch gelesen über den letzten Zug sagt. */
  let interruptedNow: boolean

  const record = (extra: Partial<HandoffRecord> = {}): HandoffRecord => ({
    id: handoff,
    prototype: 'pr-01m9fh5nt0garhjtdh',
    session: kunde,
    notes: [first, second],
    state: 'sent',
    path: `.minimap/studio/handoffs/${handoff}.md`,
    where: 'window',
    updatedAt: '2026-12-12T10:00:00.000Z',
    ...extra
  })

  function start(files: EnvironmentFiles = environmentFiles, sessionsOf = async () => [session]): HandoffResults {
    results = createHandoffResults({
      files,
      watcher,
      journal,
      sessionsOf,
      interruptedNow: async () => interruptedNow,
      words: () => LANGUAGES.map((language) => documentWords(language)),
      changed,
      log: { error: vi.fn() },
      wait: async () => {},
      pollMs: 5
    })
    results.show(env)
    return results
  }

  const write = async (root: string, text: string) => {
    await mkdir(join(root, '.minimap/studio/handoffs'), { recursive: true })
    await writeFile(join(root, '.minimap/studio/handoffs', `${handoff}.md`), text)
  }

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-results-')))
    env = absolutePath(join(directory, 'projekt'))
    worktree = join(directory, 'projekt.worktrees', 'feature')
    await mkdir(join(env, '.minimap/studio/notes'), { recursive: true })
    for (const note of [first, second])
      await cp(join(fixtures, `notes/${note}.md`), join(env, `.minimap/studio/notes/${note}.md`))
    watcher = fakeFileWatcher()
    session = { id: kunde, status: 'running' }
    journal = createHandoffJournal(memoryAppData())
    changed.mockReset()
    interruptedNow = false
  })

  afterEach(async () => {
    results?.dispose()
    results = undefined
    await rm(directory, { recursive: true, force: true })
  })

  it('findet den Auftrag über die ID: aktiver Worktree vor dem Hauptordner, danach der Hauptordner', async () => {
    journal.put(env, record({ where: 'session' }))
    session.worktree = worktree
    await write(env, await handoffWith(`### ${first}\n- Änderung: im Hauptordner\n`))
    await write(worktree, await handoffWith(`### ${first}\n- Änderung: im Worktree\n`))
    const shown = start()
    await shown.refresh(env)
    expect(shown.views(env)[0]?.result?.notes[0]?.agent.change).toBe('im Worktree')
    expect(watcher.at(join(worktree, '.minimap/studio/handoffs'))?.rule).toEqual({ depth: 0 })
    expect(watcher.at(join(env, '.minimap/studio/handoffs'))).toBeDefined()
    session.worktreeRemoved = true
    await shown.refresh(env)
    expect(shown.views(env)[0]?.result?.notes[0]?.agent.change).toBe('im Hauptordner')
    expect(watcher.at(join(worktree, '.minimap/studio/handoffs'))).toBeUndefined()
  })

  it('Ergebnis zu einer Rückmeldung setzt sie auf „Zur Prüfung“, einmal: „Wieder öffnen“ bleibt', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(`### ${first}\n- Änderung: Text\n- Prüfung: nicht geprüft\n`))
    const shown = start()
    await shown.refresh(env)
    expect(await reviewOf(env, first)).toBe('in-review')
    // Die zweite stand schon zur Prüfung; ohne eigene Notiz und ohne Ende des Laufs fasst die App sie nicht an.
    expect(await reviewOf(env, second)).toBe('in-review')
    expect(journal.of(env)[0]?.reviewed).toEqual([first])
    expect(changed).toHaveBeenCalledWith(env)
    // Der Nutzer öffnet wieder; das Ergebnis steht noch in der Datei.
    const file = join(env, '.minimap/studio/notes', `${first}.md`)
    await writeFile(file, (await readFile(file, 'utf8')).replace('review: in-review', 'review: open'))
    await write(env, await handoffWith(`### ${first}\n- Änderung: Text, ergänzt\n`))
    await shown.refresh(env)
    expect(await reviewOf(env, first)).toBe('open')
  })

  it('vorübergehende Gründe führen zu erneutem Lesen, nicht zu „fehlerhaft“; ======= ist kein Konflikt', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(`### ${first}\nKopf\n=======\n- Änderung: Text\n`))
    let failures = 2
    const flaky: EnvironmentFiles = {
      ...environmentFiles,
      readText: async (root, entry, options) => {
        if (entry.includes('handoffs') && failures-- > 0) return failures ? { reason: 'failed' } : { reason: 'missing' }
        return environmentFiles.readText(root, entry, options)
      }
    }
    const shown = start(flaky)
    await shown.refresh(env)
    expect(shown.views(env)[0]).toMatchObject({ id: handoff, result: { notes: [{ note: first }] } })
    expect(shown.views(env)[0]?.problem).toBeUndefined()
  })

  it('ein halber Text bleibt beim zuletzt gelesenen Stand', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(`### ${first}\n- Änderung: Text\n`))
    const shown = start()
    await shown.refresh(env)
    await write(env, '---\nschema_version: 1\nid: ho-01m9')
    await shown.refresh(env)
    expect(shown.views(env)[0]).toMatchObject({ result: { notes: [{ note: first, agent: { change: 'Text' } }] } })
  })

  it('erfolgreicher Lauf ohne Ergebnis: alle zur Prüfung', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(''))
    const shown = start()
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('running'))
    session.status = 'free'
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('done'))
    await shown.refresh(env)
    expect(shown.views(env)[0]?.result).toBeUndefined()
    expect(await reviewOf(env, first)).toBe('in-review')
    expect(await reviewOf(env, second)).toBe('in-review')
  })

  it('Lauf unbekannt (Session beendet): bleibt zugewiesen', async () => {
    journal.put(env, record())
    session.status = 'ended'
    const shown = start()
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('unknown'))
    await shown.refresh(env)
    expect(shown.views(env)[0]?.problem).toBe('missing')
    expect(await reviewOf(env, first)).toBe('open')
    expect(journal.of(env)[0]?.reviewed).toBeUndefined()
  })

  it('Lauf unterbrochen (Esc in Claude Code): bleibt zugewiesen, Ausgang im Journal', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(''))
    const shown = start()
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('running'))
    session.status = 'free'
    session.lastTurnInterrupted = true
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('interrupted'))
    await shown.refresh(env)
    expect(await reviewOf(env, first)).toBe('open')
    expect(journal.of(env)[0]?.reviewed).toBeUndefined()
  })

  it('die Liste zeigt frei vor dem Abbruch im Transkript: Das frisch gelesene Transkript entscheidet', async () => {
    journal.put(env, record())
    await write(env, await handoffWith(''))
    const shown = start()
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('running'))
    interruptedNow = true
    session.status = 'free'
    await vi.waitFor(() => expect(journal.of(env)[0]?.outcome).toBe('interrupted'))
    await shown.refresh(env)
    expect(await reviewOf(env, first)).toBe('open')
  })

  it('der Wächter sammelt und liest nach einer Änderung neu', async () => {
    watcher = fakeFileWatcher({ ready: false })
    journal.put(env, record())
    const shown = start()
    await shown.refresh(env)
    expect(shown.views(env)[0]?.problem).toBe('missing')
    await write(env, await handoffWith(`### ${first}\n- Änderung: Text\n`))
    const watch = watcher.at(join(env, '.minimap/studio/handoffs'))
    expect(watch).toBeDefined()
    // Nach dem Einlesen und Schreiben der Notiz meldet die App die neue Ansicht.
    const published = new Promise<AbsolutePath>((resolve) => changed.mockImplementationOnce(resolve))
    watch!.touch(`${handoff}.md`)
    expect(await published).toBe(env)
    expect(shown.views(env)[0]?.result?.notes).toHaveLength(1)
  })

  it('beobachtet nichts mehr, wenn die Umgebung während des Lesens schloss: Ein Griff hielte ihren Ordner fest', async () => {
    let answer = () => {}
    const asked = new Promise<void>((resolve) => (answer = resolve))
    const shown = start(environmentFiles, async () => {
      await asked
      return [session]
    })
    shown.keep(new Set())
    answer()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(watcher.at(join(env, '.minimap/studio/handoffs'))).toBeUndefined()
  })
})
