import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  utimes,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '@fixtures/files/text-files.json'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { writeTextAt } from '@src/main/adapters/node-files/write'

// Ersetzen und Temp-Datei lassen sich so scheitern oder dazwischenfunken lassen,
// ohne `chmod` (das unter Windows und als Administrator nicht sperrt).
vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return { ...actual, link: vi.fn(actual.link), rename: vi.fn(actual.rename), writeFile: vi.fn(actual.writeFile) }
})

const fs = await import('node:fs/promises')
const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

const sha256 = sha256OfText
const busy = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: busy`), { code })

let temp: string
let folder: AbsolutePath
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-text-files-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
beforeEach(async () => {
  folder = absolutePath(join(temp, `case-${++counter}`))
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
    const mock = vi.mocked(fs[step.at]) as unknown as {
      mockImplementation(f: typeof run): void
      mockImplementationOnce(f: typeof run): void
    }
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
  for (const [name, count] of Object.entries(example.calls ?? {}))
    expect(fs[name as 'rename']).toHaveBeenCalledTimes(count)
}

describe('writeTextAt (Fälle aus fixtures/text-files.json, reliability/03)', () => {
  it.for(fixture.cases as unknown as Case[])('$name', async (example, context) => {
    context.skip(
      !!example.skipOn?.includes(process.platform),
      `gilt nicht unter ${process.platform} (skipOn der Fixture)`
    )
    const target = join(folder, 'a.md')
    await arrange(target, example)
    const { expect: condition, text, times = 1 } = example.call
    const expectation = typeof condition === 'string' ? condition : { sha256: sha256(condition.sha256Of) }
    const calls = Promise.all(Array.from({ length: times }, () => writeTextAt(target, text, expectation)))
    if (Array.isArray(example.result)) expect((await calls).sort()).toEqual(example.result)
    else await expect(calls).rejects.toMatchObject({ code: example.result.error })
    await verify(target, example)
  })

  it('meldet sich als schreibend, solange es schreibt, nur in der eigenen Umgebung', async () => {
    const other = absolutePath(join(temp, 'andere'))
    await mkdir(other, { recursive: true })
    const before = files.writing(folder)
    const elsewhere = files.writing(other)
    let during: { busy: boolean; stamp: number } | undefined
    let duringElsewhere: { busy: boolean; stamp: number } | undefined
    vi.mocked(fs.rename).mockImplementationOnce(async (...args) => {
      during = files.writing(folder)
      duringElsewhere = files.writing(other)
      return actual.rename(...args)
    })
    expect('version' in (await files.writeText(folder, entryPath('a.md'), 'neu', 'any'))).toBe(true)
    expect(before.busy).toBe(false)
    expect(during).toMatchObject({ busy: true })
    expect(during!.stamp).not.toBe(before.stamp)
    expect(files.writing(folder)).toMatchObject({ busy: false })
    expect(files.writing(folder).stamp).not.toBe(during!.stamp)
    expect(duringElsewhere).toEqual(elsewhere)
  })
})

describe('Einträge der Umgebung (architecture/52)', () => {
  it('liest Text mit Version und nennt sonst einen Grund', async () => {
    await writeFile(join(folder, 'a.md'), '\uFEFFalt\r\n')
    await writeFile(join(folder, 'bin'), new Uint8Array([0x41, 0]))
    await writeFile(join(folder, 'gross'), 'x'.repeat(20))
    await mkdir(join(folder, 'ordner'))
    expect(await files.readText(folder, entryPath('a.md'))).toEqual({
      text: '\uFEFFalt\r\n',
      version: sha256('\uFEFFalt\r\n')
    })
    expect(await files.readText(folder, entryPath('bin'))).toEqual({ reason: 'not-text' })
    expect(await files.readText(folder, entryPath('gross'), { maxBytes: 10 })).toEqual({ reason: 'too-large' })
    expect(await files.readText(folder, entryPath('ordner'))).toEqual({ reason: 'not-a-file' })
    expect(await files.readText(folder, entryPath('fehlt.md'))).toEqual({ reason: 'missing' })
    expect(await files.readText(folder, entryPath('fehlt/a.md'))).toEqual({ reason: 'missing' })
    expect(await files.readText(folder, entryPath('../a.md'))).toEqual({ reason: 'outside' })
  })

  it('schreibt gegen die gelesene Version und nennt die neue', async () => {
    await writeFile(join(folder, 'a.md'), 'eins')
    const read = await files.readText(folder, entryPath('a.md'))
    if (!('version' in read)) throw new Error('nicht gelesen')
    const written = await files.writeText(folder, entryPath('a.md'), 'zwei', { version: read.version })
    expect(written).toEqual({ version: sha256('zwei') })
    expect(await files.writeText(folder, entryPath('a.md'), 'drei', { version: read.version })).toEqual({
      reason: 'changed'
    })
    expect(await files.writeText(folder, entryPath('a.md'), 'drei', 'absent')).toEqual({ reason: 'exists' })
    expect(await files.writeText(folder, entryPath('neu/a.md'), 'drei', 'any')).toEqual({ reason: 'missing' })
    expect(await files.writeText(folder, entryPath('../a.md'), 'drei', 'any')).toEqual({ reason: 'outside' })
    expect(await readFile(join(folder, 'a.md'), 'utf8')).toBe('zwei')
  })

  it('nennt einen Grund statt eines Fehlers des Systems', async () => {
    vi.mocked(fs.rename).mockRejectedValue(busy('EBUSY'))
    expect(await files.writeText(folder, entryPath('a.md'), 'x', 'any')).toEqual({ reason: 'locked' })
    vi.mocked(fs.rename).mockRejectedValue(busy('EIO'))
    expect(await files.writeText(folder, entryPath('a.md'), 'x', 'any')).toEqual({ reason: 'failed' })
    // Rechte und Laufwerk (architecture/54).
    vi.mocked(fs.rename).mockRejectedValue(busy('ENOSPC'))
    expect(await files.writeText(folder, entryPath('a.md'), 'x', 'any')).toEqual({ reason: 'no-space' })
    vi.mocked(fs.rename).mockRejectedValue(busy('EROFS'))
    expect(await files.writeText(folder, entryPath('a.md'), 'x', 'any')).toEqual({ reason: 'read-only' })
    vi.mocked(fs.rename).mockRejectedValue(busy('EACCES'))
    expect(await files.writeText(folder, entryPath('a.md'), 'x', 'any')).toEqual({ reason: 'denied' })
    expect(await readdir(folder)).toEqual([])
  })

  it('update ändert unter der Sperre und schreibt nichts ohne Änderung', async () => {
    await writeFile(join(folder, 'a.md'), 'eins')
    expect(await files.update(folder, entryPath('a.md'), (text) => `${text} zwei`)).toEqual({
      text: 'eins zwei',
      version: sha256('eins zwei'),
      written: true
    })
    expect(await files.update(folder, entryPath('a.md'), () => undefined)).toEqual({
      text: 'eins zwei',
      version: sha256('eins zwei'),
      written: false
    })
    const change = vi.fn((text: string) => text)
    expect(await files.update(folder, entryPath('fehlt.md'), change)).toEqual({ reason: 'missing' })
    expect(change).not.toHaveBeenCalled()
  })

  it('update beginnt neu, wenn sich die Datei von außen ändert', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'eins')
    let outside = true
    const seen: string[] = []
    // Zwischen Lesen und Ersetzen (beim Schreiben der Temp-Datei) schreibt ein anderes Programm, einmal.
    vi.mocked(fs.writeFile).mockImplementationOnce(async (...args) => {
      if (outside) await actual.writeFile(target, 'von außen')
      outside = false
      return actual.writeFile(...args)
    })
    const result = await files.update(folder, entryPath('a.md'), (text) => {
      seen.push(text)
      return `${text}!`
    })
    expect(seen).toEqual(['eins', 'von außen'])
    expect(result).toEqual({ text: 'von außen!', version: sha256('von außen!'), written: true })
    expect(await readFile(target, 'utf8')).toBe('von außen!')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('update gibt nach der Grenze mit `changed` auf und lässt die Datei stehen', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'eins')
    let round = 0
    vi.mocked(fs.writeFile).mockImplementation(async (...args) => {
      await actual.writeFile(target, `von außen ${++round}`)
      return actual.writeFile(...args)
    })
    let calls = 0
    expect(await files.update(folder, entryPath('a.md'), (text) => `${text}!${++calls}`)).toEqual({ reason: 'changed' })
    expect(calls).toBe(3)
    expect(await readFile(target, 'utf8')).toBe(`von außen ${round}`)
    expect(await readdir(folder)).toEqual(['a.md'])
  })
})

describe('createExclusive, makeFolder, remove, list', () => {
  it('legt Text und Bytes an, nie über eine vorhandene Datei', async () => {
    expect(await files.createExclusive(folder, entryPath('a.md'), 'eins')).toEqual({ version: sha256('eins') })
    expect(await files.createExclusive(folder, entryPath('a.md'), 'zwei')).toEqual({ reason: 'exists' })
    expect(await readFile(join(folder, 'a.md'), 'utf8')).toBe('eins')
    expect(await files.createExclusive(folder, entryPath('b.png'), new Uint8Array([1, 2, 3]))).toMatchObject({
      version: expect.any(String)
    })
    expect([...(await readFile(join(folder, 'b.png')))]).toEqual([1, 2, 3])
    expect(await files.createExclusive(folder, entryPath('../c.md'), 'x')).toEqual({ reason: 'outside' })
  })

  it.for([
    ['Text', 'erste Hälfte, zweite Hälfte'],
    ['Bytes', new Uint8Array([1, 2, 3, 4, 5, 6])]
  ] as const)(
    'legt %s ganz oder gar nicht an: Ein Leser sieht nie einen halben Stand (dateien/28)',
    async ([, data]) => {
      const target = join(folder, 'neu.md')
      const whole = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data)
      const seen: (Buffer | undefined)[] = []
      // Jeden Schreibvorgang in zwei Hälften teilen und dazwischen lesen, was am Ziel liegt.
      vi.mocked(fs.writeFile).mockImplementation(async (path, content, options) => {
        const bytes = Buffer.from(content as string | Uint8Array)
        const half = Math.ceil(bytes.length / 2)
        await actual.writeFile(path, bytes.subarray(0, half), { flag: 'wx' })
        seen.push(await readFile(target).catch(() => undefined))
        await actual.writeFile(path, bytes.subarray(half), {
          ...(typeof options === 'object' ? options : {}),
          flag: 'a'
        })
      })
      expect(await files.createExclusive(folder, entryPath('neu.md'), data)).toMatchObject({
        version: expect.any(String)
      })
      expect(seen.length).toBeGreaterThan(0)
      for (const one of seen) expect(one === undefined || one.equals(whole)).toBe(true)
      expect(await readFile(target)).toEqual(whole)
      expect(await readdir(folder)).toEqual(['neu.md'])
    }
  )

  it('verweigert eine atomare Veröffentlichung ohne harte Verweise und räumt die Temp-Datei auf', async () => {
    vi.mocked(fs.link).mockRejectedValue(busy('ENOTSUP'))
    expect(await files.createExclusive(folder, entryPath('neu.md'), 'eins', undefined, 'atomic')).toEqual({
      reason: 'failed'
    })
    expect(await readdir(folder)).toEqual([])
  })

  it('legt ohne harte Verweise mit `wx` an und räumt die Temp-Datei weg', async () => {
    vi.mocked(fs.link).mockRejectedValue(busy('EPERM'))
    expect(await files.createExclusive(folder, entryPath('neu.md'), 'eins')).toEqual({ version: sha256('eins') })
    expect(await files.createExclusive(folder, entryPath('neu.md'), 'zwei')).toEqual({ reason: 'exists' })
    expect(await readFile(join(folder, 'neu.md'), 'utf8')).toBe('eins')
    expect(await readdir(folder)).toEqual(['neu.md'])
  })

  it('legt einen Ordner an und meldet einen vorhandenen', async () => {
    expect(await files.makeFolder(folder, entryPath('x'))).toBe('created')
    expect(await files.makeFolder(folder, entryPath('x'))).toBe('exists')
    expect(await files.makeFolder(folder, entryPath('fehlt/x'))).toEqual({ reason: 'missing' })
  })

  it('löscht eine Datei und meldet eine fehlende', async () => {
    await writeFile(join(folder, 'a.md'), 'x')
    expect(await files.remove(folder, entryPath('a.md'))).toBe('removed')
    expect(await files.remove(folder, entryPath('a.md'))).toEqual({ reason: 'missing' })
    expect(await files.remove(folder, entryPath('../a.md'))).toEqual({ reason: 'outside' })
  })

  it('removeEmptyFolder löscht nur einen leeren Ordner, nie seinen Inhalt (mcp-server/13)', async () => {
    await mkdir(join(folder, 'leer'))
    expect(await files.removeEmptyFolder(folder, entryPath('leer'))).toBe('removed')
    expect(await readdir(folder)).toEqual([])
    expect(await files.removeEmptyFolder(folder, entryPath('leer'))).toEqual({ reason: 'missing' })
    await mkdir(join(folder, 'voll'))
    await writeFile(join(folder, 'voll', 'a.md'), 'x')
    expect(await files.removeEmptyFolder(folder, entryPath('voll'))).toEqual({ reason: 'exists' })
    expect(await readFile(join(folder, 'voll', 'a.md'), 'utf8')).toBe('x')
    expect(await files.removeEmptyFolder(folder, entryPath('voll/a.md'))).toEqual({ reason: 'not-a-file' })
    expect(await files.removeEmptyFolder(folder, entryPath('../leer'))).toEqual({ reason: 'outside' })
  })

  it('removeEmptyFolder löscht keinen Verweis auf einen leeren Ordner, auch keine Junction', async () => {
    await mkdir(join(folder, 'ziel'))
    await symlink(join(folder, 'ziel'), join(folder, 'verweis'), 'junction')
    expect(await files.removeEmptyFolder(folder, entryPath('verweis'))).toEqual({ reason: 'not-a-file' })
    expect((await readdir(folder)).sort()).toEqual(['verweis', 'ziel'])
  })
})
