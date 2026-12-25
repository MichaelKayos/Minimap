// ADR 0048: eine Sandbox anlegen, mit echten Dateien in einem Temp-Ordner und Git als Attrappe.
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { SandboxFolders } from '@src/main/ports/sandbox-folders'
import { createSandboxes } from '@src/main/sandbox'
import { runSetup, setupContext } from '@src/main/setup'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { useLanguage } from '@src/shared/i18n/current'
import { FAKE_COMMIT, fakeSandboxGit } from '@tests/fakes/sandbox-git'

type Changes = Partial<Parameters<typeof createSandboxes>[0]>

let temp: string
let root: AbsolutePath
beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-sandboxes-')))
  root = absolutePath(join(temp, 'userData', 'Sandboxes'))
})
afterEach(async () => {
  useLanguage('de')
  await rm(temp, { recursive: true, force: true })
})

const createdAt = 1_800_000_000_000
const appFiles = {
  file: (...parts: string[]) => absolutePath(join(temp, 'userData', ...parts)),
  info: () => ({ version: '1.0.0' })
}
const setup = () => setupContext(environmentFiles, appFiles)

function sandboxes(changes: Changes = {}) {
  const log = { error: vi.fn() }
  const git = fakeSandboxGit()
  const parts = { files: environmentFiles, folders: sandboxFolders(), git, setup, setupAllowed: () => true, log }
  const place = { root, profile: 'profil' }
  return { ...createSandboxes({ ...parts, place, now: () => createdAt, ...changes }), log, git }
}

/** Alle Dateien unter dem Ordner, ohne `.git`. */
async function filesUnder(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(folder.length + 1)
        .replaceAll('\\', '/')
    )
    .filter((path) => !path.startsWith('.git/'))
    .sort()
}

function pathOf(created: { path: AbsolutePath } | { reason: string }): AbsolutePath {
  if ('reason' in created) throw new Error(created.reason)
  return created.path
}
const nameOf = (path: string) => path.slice(root.length + 1)

describe('Sandbox anlegen', () => {
  it.each(['de', 'en'] as const)('enthält auf %s dieselben Dateien wie „Projekt einrichten …“', async (language) => {
    useLanguage(language)
    const path = pathOf(await sandboxes().create())
    expect(nameOf(path)).toMatch(/^sandbox-[a-z2-9]{6}$/)
    expect(await readdir(root)).toEqual([nameOf(path)])

    // Dieselbe Einrichtung in einem Ordner gleichen Namens.
    const reference = absolutePath(join(temp, 'vergleich', nameOf(path)))
    await mkdir(reference, { recursive: true })
    expect(await runSetup(environmentFiles, reference, undefined, setup())).toMatchObject({ kind: 'done' })
    const expected = await filesUnder(reference)
    expect(await filesUnder(path)).toEqual([...expected, '.minimap/sandbox.json'].sort())
    // `setup.json` nennt die Zeit der Einrichtung.
    for (const file of expected.filter((name) => name !== '.minimap/setup.json'))
      expect(await readFile(join(path, file), 'utf8'), file).toBe(await readFile(join(reference, file), 'utf8'))
  })

  it('markiert sie nach dem Commit und erkennt sie wieder', async () => {
    const target = sandboxes({ newId: () => 'abc234' })
    const path = pathOf(await target.create())
    expect(target.git.commits).toEqual([
      {
        folder: join(root, '.anlegen-abc234', 'sandbox-abc234'),
        message: 'Sandbox-Projekt angelegt',
        excluded: ['.minimap/sandbox.json']
      }
    ])
    const marker = { version: 1, id: 'abc234', createdAt, profile: 'profil', firstCommit: FAKE_COMMIT }
    expect(JSON.parse(await readFile(join(path, '.minimap', 'sandbox.json'), 'utf8'))).toEqual(marker)
    expect(await target.markerOf(path)).toEqual(marker)
  })

  it('zieht bei einem vergebenen Namen eine neue Kennung und lässt den fremden Ordner, wie er ist', async () => {
    await mkdir(join(root, 'sandbox-aaaaaa'), { recursive: true })
    await mkdir(join(root, '.anlegen-bbbbbb'))
    await writeFile(join(root, '.anlegen-bbbbbb', 'fremd.txt'), 'x')
    const ids = ['aaaaaa', 'bbbbbb', 'cccccc']
    expect(pathOf(await sandboxes({ newId: () => ids.shift() ?? '' }).create())).toBe(join(root, 'sandbox-cccccc'))
    expect(await readdir(join(root, 'sandbox-aaaaaa'))).toEqual([])
    expect(await readdir(join(root, '.anlegen-bbbbbb'))).toEqual(['fremd.txt'])
  })

  it('gibt nach mehreren vergebenen Namen auf', async () => {
    await mkdir(join(root, 'sandbox-aaaaaa'), { recursive: true })
    expect(await sandboxes({ newId: () => 'aaaaaa' }).create()).toEqual({ reason: 'failed' })
    expect(await readdir(root)).toEqual(['sandbox-aaaaaa'])
  })

  it('legt zwei zugleich an', async () => {
    const target = sandboxes()
    const paths = (await Promise.all([target.create(), target.create()])).map(pathOf)
    expect(new Set(paths).size).toBe(2)
    expect((await readdir(root)).sort()).toEqual(paths.map(nameOf).sort())
  })
})

describe('Anlegen scheitert', () => {
  const refusing = (method: 'create' | 'move', reason: 'denied' | 'no-space'): SandboxFolders => ({
    ...sandboxFolders(),
    [method]: async () => ({ reason })
  })
  const full = { ...environmentFiles, createExclusive: async () => ({ reason: 'no-space' as const }) }
  const throwing = () => {
    throw new Error('unerwartet')
  }
  const cases: [string, string, () => Changes][] = [
    ['kein Git', 'no-git', () => ({ git: fakeSandboxGit({ ready: false }) })],
    ['Git fehlt mitten darin', 'no-git', () => ({ git: fakeSandboxGit({ refusal: { reason: 'missing' } }) })],
    ['kein Platz beim Einrichten', 'no-space', () => ({ files: full })],
    ['kein Platz für den Commit', 'no-space', () => ({ git: fakeSandboxGit({ refusal: { reason: 'no-space' } }) })],
    ['keine Rechte am Ordner', 'denied', () => ({ folders: refusing('create', 'denied') })],
    ['keine Rechte beim Umbenennen', 'denied', () => ({ folders: refusing('move', 'denied') })],
    ['Richtlinie', 'denied', () => ({ setupAllowed: () => false })],
    ['Commit scheitert', 'failed', () => ({ git: fakeSandboxGit({ refusal: { reason: 'failed', detail: 'x' } }) })],
    ['eine Ausnahme', 'failed', () => ({ setup: throwing })]
  ]
  it.each(cases)('%s: Grund %s, nichts bleibt liegen', async (_name, reason, changes) => {
    const target = sandboxes(changes())
    expect(await target.create()).toEqual({ reason })
    expect(await readdir(root).catch(() => [])).toEqual([])
    expect(target.log.error).toHaveBeenCalledTimes(1)
  })
})

describe('Sandbox erkennen', () => {
  const marker = (changes: object = {}) =>
    JSON.stringify({ version: 1, id: 'abc234', createdAt, profile: 'profil', firstCommit: FAKE_COMMIT, ...changes })

  async function marked(folder: string, text?: string): Promise<AbsolutePath> {
    await mkdir(join(folder, '.minimap'), { recursive: true })
    if (text !== undefined) await writeFile(join(folder, '.minimap', 'sandbox.json'), text)
    return absolutePath(folder)
  }

  it('nur im Sandbox-Ordner, mit passendem Namen, gültiger Markierung und eigenem Profil', async () => {
    const { markerOf } = sandboxes()
    const inside = join(root, 'sandbox-abc234')
    expect(await markerOf(await marked(inside, marker()))).toMatchObject({ createdAt })
    expect(await markerOf(await marked(join(temp, 'sandbox-abc234'), marker()))).toBeUndefined()
    expect(await markerOf(await marked(join(root, 'kopie'), marker()))).toBeUndefined()
    expect(await markerOf(await marked(join(root, 'sandbox-xyz234'), marker()))).toBeUndefined()
    expect(await markerOf(await marked(join(root, 'sandbox-ohne22')))).toBeUndefined()
    expect(await markerOf(await marked(inside, marker({ profile: 'anderes' })))).toBeUndefined()
    expect(await markerOf(await marked(inside, '{'))).toBeUndefined()
  })
})
