import { createHash } from 'node:crypto'
import { chmod, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '../../../../../src/main/adapters/node-files/fixtures/text-files.json'
import { environmentFiles as files } from '../../../../../src/main/adapters/node-files/text-files'

// Ersetzen und Temp-Datei lassen sich so scheitern oder dazwischenfunken lassen,
// ohne `chmod` (das unter Windows und als Administrator nicht sperrt).
vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return { ...actual, link: vi.fn(actual.link), rename: vi.fn(actual.rename), writeFile: vi.fn(actual.writeFile) }
})

const fs = await import('node:fs/promises')
const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')
const busy = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: busy`), { code })

let temp: string
let folder: string
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-text-files-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
beforeEach(async () => {
  folder = join(temp, `case-${++counter}`)
  await mkdir(folder)
})
afterEach(() => {
  vi.mocked(fs.link).mockReset().mockImplementation(actual.link)
  vi.mocked(fs.rename).mockReset().mockImplementation(actual.rename)
  vi.mocked(fs.writeFile).mockReset().mockImplementation(actual.writeFile)
})

/** Ein Fall der Tabelle, beschrieben in ihrem `$comment`. */
interface Case {
  name: string
  before?: { text: string; mode?: string }
  temps?: { name: string; minutes: number }[]
  call: { text: string; expect: 'any' | 'absent' | { sha256Of: string }; times?: number }
  disturb?: { at: 'link' | 'rename' | 'writeFile'; write?: string; error?: string; always?: boolean }[]
  result: string[] | { error: string }
  after?: { text: string; mode?: string }
  files?: string[]
  calls?: Partial<Record<'link' | 'rename' | 'writeFile', number>>
  skipOn?: string[]
}

/** Hängt die Störungen der Reihe nach an die nachgebildeten Funktionen. */
function disturb(target: string, steps: NonNullable<Case['disturb']>): void {
  for (const step of steps) {
    const real = actual[step.at] as (...args: unknown[]) => Promise<unknown>
    const run = async (...args: unknown[]): Promise<never | undefined> => {
      if (step.write !== undefined) await actual.writeFile(target, step.write)
      if (step.error) throw busy(step.error)
      return (await real(...args)) as undefined
    }
    const mock = vi.mocked(fs[step.at]) as unknown as { mockImplementation(f: typeof run): void; mockImplementationOnce(f: typeof run): void }
    if (step.always) mock.mockImplementation(run)
    else mock.mockImplementationOnce(run)
  }
}

/** Legt den Ausgangszustand eines Falls an. */
async function arrange(target: string, example: Case): Promise<void> {
  if (example.before) {
    await writeFile(target, example.before.text, 'utf8')
    if (example.before.mode) await chmod(target, parseInt(example.before.mode, 8))
  }
  for (const temp of example.temps ?? []) {
    const path = join(folder, temp.name)
    await writeFile(path, 'liegengeblieben')
    const then = new Date(Date.now() - temp.minutes * 60_000)
    await utimes(path, then, then)
  }
  disturb(target, example.disturb ?? [])
}

/** Prüft Datei, Ordner und Aufrufe nach einem Fall. */
async function verify(target: string, example: Case): Promise<void> {
  if (example.after) expect(await readFile(target, 'utf8')).toBe(example.after.text)
  if (example.after?.mode) expect(((await stat(target)).mode & 0o777).toString(8)).toBe(example.after.mode)
  expect((await readdir(folder)).sort()).toEqual(example.files ?? (example.after ? ['a.md'] : []))
  for (const [name, count] of Object.entries(example.calls ?? {})) expect(fs[name as 'rename']).toHaveBeenCalledTimes(count)
}

describe('writeText (Fälle aus fixtures/text-files.json, technik/95)', () => {
  it.for(fixture.cases as unknown as Case[])('$name', async (example, context) => {
    if (example.skipOn?.includes(process.platform)) context.skip()
    const target = join(folder, 'a.md')
    await arrange(target, example)
    const { expect: condition, text, times = 1 } = example.call
    const expectation = typeof condition === 'string' ? condition : { sha256: sha256(condition.sha256Of) }
    const calls = Promise.all(Array.from({ length: times }, () => files.writeText(target, text, expectation)))
    if (Array.isArray(example.result)) expect((await calls).sort()).toEqual(example.result)
    else await expect(calls).rejects.toMatchObject({ code: example.result.error })
    await verify(target, example)
  })

  it('meldet sich als schreibend, solange es schreibt', async () => {
    const target = join(folder, 'a.md')
    const before = files.writing()
    let during: { busy: boolean; stamp: number } | undefined
    vi.mocked(fs.rename).mockImplementationOnce(async (...args) => {
      during = files.writing()
      return actual.rename(...args)
    })
    await files.writeText(target, 'neu', 'any')
    expect(before.busy).toBe(false)
    expect(during).toMatchObject({ busy: true })
    expect(during!.stamp).not.toBe(before.stamp)
    expect(files.writing()).toMatchObject({ busy: false })
    expect(files.writing().stamp).not.toBe(during!.stamp)
  })
})

describe('createExclusive, makeFolder, remove', () => {
  it('legt Text und Bytes an, nie über eine vorhandene Datei', async () => {
    const text = join(folder, 'a.md')
    const bytes = join(folder, 'b.png')
    expect(await files.createExclusive(text, 'eins')).toBe('created')
    expect(await files.createExclusive(text, 'zwei')).toBe('exists')
    expect(await readFile(text, 'utf8')).toBe('eins')
    expect(await files.createExclusive(bytes, new Uint8Array([1, 2, 3]))).toBe('created')
    expect([...(await readFile(bytes))]).toEqual([1, 2, 3])
  })

  it('legt einen Ordner an und meldet einen vorhandenen', async () => {
    expect(await files.makeFolder(join(folder, 'x'))).toBe('created')
    expect(await files.makeFolder(join(folder, 'x'))).toBe('exists')
    await expect(files.makeFolder(join(folder, 'fehlt', 'x'))).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('löscht eine Datei und meldet eine fehlende', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'x')
    expect(await files.remove(target)).toBe('removed')
    expect(await files.remove(target)).toBe('missing')
  })
})
