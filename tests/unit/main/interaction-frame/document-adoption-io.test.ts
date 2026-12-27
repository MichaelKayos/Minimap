// Ticket 38: Unterbrochene Schreibvorgänge der Übernahme mit dem echten Datei-Adapter in einem temporären
// Testprojekt. Scheitert das Ersetzen nach der Temp-Datei, bleibt das Original Byte für Byte und lesbar, und der
// nächste Versuch schreibt genau einen Eintrag. Eine liegengebliebene Temp-Datei eines Absturzes hält nichts auf.
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { answeredRound, pilot, pilotAnswers } from './adoption-harness'

// Das Ersetzen lässt sich so einmal scheitern lassen, ohne `chmod` (das unter Windows nicht sperrt).
vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return { ...actual, link: vi.fn(actual.link), rename: vi.fn(actual.rename) }
})

const fs = await import('node:fs/promises')
const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

const TICKET = '.scratch/release/issues/07-pilot.md'
const CONFIG = '.minimap/release.json'
const BEFORE = '# 07: Pilot\n\n## Comments\n'
const failure = (): NodeJS.ErrnoException => Object.assign(new Error('EIO: unterbrochen'), { code: 'EIO' })

let temp: string
let project: string
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-adoption-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
beforeEach(async () => {
  project = join(temp, `projekt-${++counter}`)
  await mkdir(join(project, '.scratch/release/issues'), { recursive: true })
  await mkdir(join(project, '.minimap'))
  await writeFile(join(project, TICKET), BEFORE)
})
afterEach(() => {
  vi.mocked(fs.link).mockReset().mockImplementation(actual.link)
  vi.mocked(fs.rename).mockReset().mockImplementation(actual.rename)
})

const leftovers = async (folder: string) => (await readdir(folder)).filter((name) => name.endsWith('.tmp'))

describe('Unterbrochene Übernahme im Testprojekt', () => {
  it('lässt ein Ticket bei einem gescheiterten Ersetzen unverändert und schreibt beim nächsten Versuch einmal', async () => {
    const app = await answeredRound(project, { kind: 'ticket', path: TICKET }, environmentFiles, pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    vi.mocked(fs.rename).mockRejectedValueOnce(failure())
    vi.mocked(fs.link).mockRejectedValueOnce(failure())
    const confirm = { version: 1, fileVersion: preview.fileVersion }
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ reason: 'unavailable' })
    expect(await readFile(join(project, TICKET), 'utf8')).toBe(BEFORE)
    expect(await leftovers(join(project, '.scratch/release/issues'))).toEqual([])
    // Wieder lesbar: Die Vorschau zeigt denselben Stand, der Versuch danach schreibt genau einen Abschnitt.
    expect(await app.adoption.preview(app.interaction(), 1)).toMatchObject({ fileVersion: preview.fileVersion })
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: true })
    expect(await app.adoption.adopt(app.interaction(), confirm)).toEqual({ written: false })
    const text = await readFile(join(project, TICKET), 'utf8')
    expect(text.startsWith(BEFORE)).toBe(true)
    expect(text.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
  })

  it('legt eine neue Konfiguration bei einem Abbruch nicht halb an', async () => {
    const document = { kind: 'config', path: CONFIG, pointer: '/release' }
    const app = await answeredRound(project, document, environmentFiles, pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.fileVersion).toBeNull()
    vi.mocked(fs.link).mockRejectedValueOnce(failure())
    vi.mocked(fs.rename).mockRejectedValueOnce(failure())
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({
      reason: 'unavailable'
    })
    expect(await readdir(join(project, '.minimap'))).toEqual([])
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: null })).toEqual({ written: true })
    expect(JSON.parse(await readFile(join(project, CONFIG), 'utf8'))).toEqual({
      release: { audience: 'pilot', feedback: 'inbox', duration: 'two' }
    })
  })

  it('übernimmt trotz einer Temp-Datei, die ein Absturz liegen ließ', async () => {
    const stale = join(project, '.scratch/release/issues/.07-pilot.md.minimap-0123456789ab.tmp')
    await writeFile(stale, '# 07: halb geschr')
    const app = await answeredRound(project, { kind: 'ticket', path: TICKET }, environmentFiles, pilot, pilotAnswers)
    const preview = await app.adoption.preview(app.interaction(), 1)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(await app.adoption.adopt(app.interaction(), { version: 1, fileVersion: preview.fileVersion })).toEqual({
      written: true
    })
    const text = await readFile(join(project, TICKET), 'utf8')
    expect(text).toContain(BEFORE.trimEnd())
    expect(text).not.toContain('halb geschr')
  })
})
