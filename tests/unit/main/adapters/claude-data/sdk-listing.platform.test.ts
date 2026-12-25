// Das echte Agent SDK gegen ein Claude-Home aus Fixtures: Auflistung, Umbenennen
// und Archivieren. Die erwarteten Werte stehen als JSON unter
// `fixtures/sessions/expected/`; sie sind später die Referenz für eine
// zweite Implementierung (Tauri-Bereitschaft, testing/11).
//
// Das echte `~/.claude` bleibt unberührt: Jeder Fall arbeitet auf einer Kopie
// des Fixture-Homes in einem frischen Temp-Ordner, `CLAUDE_CONFIG_DIR` und das
// Home zeigen dorthin, und eine Wache bricht vor dem ersten Aufruf des SDK ab,
// wenn der Ordner woanders liegt.
import {
  appendFileSync,
  writeFileSync,
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ClaudeData, LocatedSession } from '@src/main/ports/claude-data'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(import.meta.dirname, '../../../../../fixtures/sessions')
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(fixtures, ...parts), 'utf8')) as T

/** Die Felder, die Minimap aus der Auflistung nutzt. */
const usedFields = ['sessionId', 'cwd', 'summary', 'lastModified', 'createdAt', 'archived'] as const

/** Statt der Uhrzeit, zu der das SDK archiviert hat. */
const CLOCK = '<Zeit>'

interface RenameCase {
  sessionId: string
  title: string
  file: string
  appendedLine: string
}

interface ArchiveCase {
  sessionId: string
  file: string
  content: Record<string, unknown>
}

/** Verlegter Ordner: `cwd` der Session passt nicht zum Namen ihres Projektordners. */
interface RelocatedCases {
  rename: RenameCase
  archive: ArchiveCase
}

const ENV_NAMES = ['CLAUDE_CONFIG_DIR', 'HOME', 'USERPROFILE'] as const
let saved: Partial<Record<(typeof ENV_NAMES)[number], string | undefined>>
let root: string
let home: string
let data: ClaudeData

/** Bricht ab, falls das SDK einen Ordner außerhalb des Temp-Ordners lesen würde. */
function guardConfigDir(): void {
  const configDir = process.env['CLAUDE_CONFIG_DIR'] ?? ''
  const inside = relative(root, configDir)
  if (!configDir || inside === '' || inside.startsWith('..') || isAbsolute(inside)) {
    throw new Error(`CLAUDE_CONFIG_DIR liegt nicht im Temp-Ordner des Tests: ${configDir}`)
  }
  expect(realpathSync.native(configDir)).toBe(home)
}

/** Alle Dateien unter dem Home mit Inhalt, Schlüssel mit `/` getrennt. */
function snapshotFiles(): Map<string, string> {
  const files = new Map<string, string>()
  for (const entry of readdirSync(home, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    files.set(relative(home, path).split(sep).join('/'), readFileSync(path, 'utf8'))
  }
  return files
}

const inHome = (file: string): string => join(home, ...file.split('/'))

function pick(session: LocatedSession): Record<string, unknown> {
  const picked: Record<string, unknown> = {}
  for (const field of usedFields) if (session[field] !== undefined) picked[field] = session[field]
  return picked
}

async function listed(): Promise<Record<string, unknown>[]> {
  guardConfigDir()
  return (await data.listSessions()).map(pick)
}

beforeEach(async () => {
  // Echter Pfad: Das SDK löst Kurznamen (Windows) auf, wie in rename-session.test.ts.
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-sdk-listing-')))
  home = join(root, 'claude-home')
  cpSync(join(fixtures, 'claude-home'), home, { recursive: true })
  // Git hält keine Zeiten fest: `lastModified` kommt aus der Fixture.
  const mtimes = readJson<Record<string, string>>('mtimes.json')
  for (const [file, time] of Object.entries(mtimes)) utimesSync(inHome(file), new Date(time), new Date(time))

  saved = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]))
  process.env['CLAUDE_CONFIG_DIR'] = home
  process.env['HOME'] = root
  process.env['USERPROFILE'] = root
  guardConfigDir()

  // Erst jetzt laden, damit nichts im SDK vor der Umleitung auf das Home schaut.
  const { claudeData } = await import('@src/main/adapters/claude-data')
  data = claudeData(
    { claudeDir: () => home, desktopSessionsDirs: () => [] } as unknown as Parameters<typeof claudeData>[0],
    { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} },
    fakeFileWatcher()
  )
})

afterEach(() => {
  for (const name of ENV_NAMES) {
    const value = saved[name]
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  rmSync(root, { recursive: true, force: true })
})

describe('Agent SDK gegen das Fixture-Home', () => {
  it('listet die Sessions wie in expected/sessions.json', async () => {
    expect(await listed()).toEqual(readJson('expected', 'sessions.json'))
  })

  it('findet einzeln auch die verlegten und archivierten Sessions der vollständigen Liste', async () => {
    guardConfigDir()
    for (const info of await data.listSessions()) {
      expect(await data.getSessionInfo(info.sessionId)).toEqual(info)
    }
  })

  it('erkennt auch eine noch nicht gemeldete zweite Datei oder Fortsetzung vor der Einzelabfrage', async () => {
    guardConfigDir()
    const { sessionId, file } = readJson<RenameCase>('expected', 'rename.json')
    const index = await data.watchTranscripts(() => {})
    const id = sid(sessionId)
    const source = inHome(file)
    const duplicate = join(home, 'projects', 'andere', sessionId + '.jsonl')
    try {
      expect(await index.canReadSingle(id)).toBe(true)
      cpSync(source, duplicate)
      expect(await index.canReadSingle(id)).toBe(false)
      rmSync(duplicate)
      expect(await index.canReadSingle(id)).toBe(true)
      appendFileSync(source, JSON.stringify({ type: 'continued-in', continuedInSessionId: 'neu' }) + '\n')
      expect(await index.canReadSingle(id)).toBe(false)
      rmSync(source)
      expect(await index.canReadSingle(id)).toBe(false)
    } finally {
      index.close()
    }
  })

  it('zeigt nach dem Löschen einer Fortsetzung wieder die anfangs vom SDK ausgeblendete Session', async () => {
    guardConfigDir()
    const { sessionId, file } = readJson<RenameCase>('expected', 'rename.json')
    const after = '11111111-0000-4000-8000-000000000022'
    const source = inHome(file)
    const successor = source.replace(sessionId, after)
    writeFileSync(successor, readFileSync(source, 'utf8').replaceAll(sessionId, after))
    appendFileSync(source, JSON.stringify({ type: 'continued-in', continuedInSessionId: after }) + '\n')
    const before = (await data.listSessions()).map((row) => row.sessionId)
    expect(before).toContain(after)
    expect(before).not.toContain(sessionId)
    rmSync(successor)
    const remaining = (await data.listSessions()).map((row) => row.sessionId)
    expect(remaining).toContain(sessionId)
    expect(remaining).not.toContain(after)
  })

  it('gibt auch bei Freigabe der älteren SDK-Zeile niemals den Verlauf der jüngeren Sidechain zurück', async () => {
    guardConfigDir()
    const { sessionId, file } = readJson<RenameCase>('expected', 'rename.json')
    const id = sid(sessionId)
    const source = inHome(file)
    const duplicate = join(home, 'projects', 'andere', sessionId + '.jsonl')
    const original = readFileSync(source, 'utf8')
    const foreign = original
      .replaceAll('"isSidechain":false', '"isSidechain":true')
      .replaceAll('/home/alice/code/shop', '/fremd')
    const index = await data.watchTranscripts(() => {})
    try {
      expect(await index.historyOf(id)).toHaveProperty('value.0')
      cpSync(source, duplicate)
      writeFileSync(duplicate, foreign)
      utimesSync(duplicate, new Date('2030-01-01'), new Date('2030-01-01'))
      expect((await data.listSessions()).find((row) => row.sessionId === id)?.cwd).toBe('/home/alice/code/shop')
      expect(await index.historyOf(id)).toEqual({ reason: 'missing' })
      const duplicateIndex = await data.watchTranscripts(() => {})
      try {
        expect(await duplicateIndex.historyOf(id)).toEqual({ reason: 'missing' })
        expect(await duplicateIndex.summaryOf(id)).toEqual({})
      } finally {
        duplicateIndex.close()
      }
      rmSync(duplicate)
      expect(
        await index.historyOf(id, async () => {
          cpSync(source, duplicate)
          return true
        })
      ).toEqual({ reason: 'changed' })
      rmSync(duplicate)
      expect(
        await index.historyOf(id, async () => {
          writeFileSync(source, foreign)
          return true
        })
      ).toEqual({ reason: 'changed' })
    } finally {
      index.close()
    }
  })

  // Der Projektordner der Fixture kodiert einen POSIX-Pfad. Unter Windows
  // kodierte das SDK den Arbeitsordner mit Laufwerk und fände ihn nicht.
  const WINDOWS_PATH = 'nicht unter Windows: Die Fixture kodiert einen POSIX-Pfad, das SDK dort einen mit Laufwerk'
  it('Umbenennen hängt genau eine Zeile ans Transkript', async ({ skip }) => {
    skip(process.platform === 'win32', WINDOWS_PATH)
    await expectRenamed(readJson<RenameCase>('expected', 'rename.json'))
  })

  it('Archivieren legt nur die Marke neben das Transkript', async ({ skip }) => {
    skip(process.platform === 'win32', WINDOWS_PATH)
    await expectArchived(readJson<ArchiveCase>('expected', 'archive.json'))
  })

  // Verlegter Ordner (sessions/45): Der `cwd` der Sessions in `D--demo` passt
  // nicht zum Ordnernamen. Mit `dir` findet das SDK sie nicht; der Adapter
  // fragt dann ohne `dir`, und das SDK durchsucht alle Projektordner.
  it('Umbenennen findet eine Session in einem verlegten Ordner', async ({ skip }) => {
    skip(process.platform === 'win32', WINDOWS_PATH)
    await expectRenamed(readJson<RelocatedCases>('expected', 'relocated.json').rename)
  })

  it('Archivieren findet eine Session in einem verlegten Ordner', async ({ skip }) => {
    skip(process.platform === 'win32', WINDOWS_PATH)
    await expectArchived(readJson<RelocatedCases>('expected', 'relocated.json').archive)
  })
})

/** Benennt um wie Minimap (`cwd` aus der Auflistung als `dir`); nur die erwartete Zeile kommt dazu. */
async function expectRenamed(expected: RenameCase): Promise<void> {
  const before = snapshotFiles()
  const session = (await data.listSessions()).find((info) => info.sessionId === expected.sessionId)
  expect(session, expected.sessionId).toBeDefined()

  guardConfigDir()
  await data.renameSession(sid(expected.sessionId), expected.title, session?.cwd ?? '')

  const after = snapshotFiles()
  expect(after.get(expected.file)).toBe(`${before.get(expected.file)}${expected.appendedLine}\n`)
  for (const [file, content] of before) if (file !== expected.file) expect(after.get(file), file).toBe(content)
  expect([...after.keys()].sort()).toEqual([...before.keys()].sort())
}

/** Archiviert wie Minimap; nur die Marke kommt neben das Transkript. */
async function expectArchived(expected: ArchiveCase): Promise<void> {
  const before = snapshotFiles()
  const session = (await data.listSessions()).find((info) => info.sessionId === expected.sessionId)
  expect(session, expected.sessionId).toBeDefined()
  const started = Date.now()

  guardConfigDir()
  await data.archiveSession(sid(expected.sessionId), session?.cwd ?? '')

  const after = snapshotFiles()
  expect(before.has(expected.file)).toBe(false)
  const mark = JSON.parse(after.get(expected.file) ?? '{}') as Record<string, unknown>
  // `at` ist die Uhrzeit des Archivierens: geprüft, dann ersetzt.
  const at = Date.parse(String(mark['at']))
  expect(at).toBeGreaterThanOrEqual(started - 1000)
  expect(at).toBeLessThanOrEqual(Date.now() + 1000)
  expect({ ...mark, at: CLOCK }).toEqual(expected.content)
  after.delete(expected.file)
  expect(after).toEqual(before)
  // Das Transkript bleibt, wie es war; die Auflistung zeigt die Marke.
  expect(statSync(inHome(expected.file.replace(/\/archived\.json$/, '.jsonl'))).mtimeMs).toBe(session?.lastModified)
  expect((await listed()).find((info) => info['sessionId'] === expected.sessionId)).toMatchObject({ archived: true })
}
