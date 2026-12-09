import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '../../../../../src/main/adapters/node-files/text-files'

let root: string
let counter = 0
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-probe-')))
})
afterAll(() => rm(root, { recursive: true, force: true }))
afterEach(() => vi.useRealTimers())

async function folder(): Promise<string> {
  const path = join(root, `case-${++counter}`)
  await mkdir(path)
  return path
}

const STRANDED = '.a.md.minimap-0123456789ab.probe'

describe('probeMove räumt liegengebliebene Proben auf', () => {
  it('benennt eine alte Probe zurück, wenn ihr Name frei ist, und löscht nichts', async () => {
    const env = await folder()
    await writeFile(join(env, STRANDED), 'mein Text')
    await writeFile(join(env, 'b.md'), 'b')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, 'b.md')).toBe('movable')
    expect((await readdir(env)).sort()).toEqual(['a.md', 'b.md'])
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('mein Text')
  })

  it('lässt eine frische Probe stehen: Sie gehört einer laufenden', async () => {
    const env = await folder()
    await writeFile(join(env, STRANDED), 'mein Text')
    await writeFile(join(env, 'b.md'), 'b')
    expect(await files.probeMove(env, 'b.md')).toBe('movable')
    expect((await readdir(env)).sort()).toEqual([STRANDED, 'b.md'])
  })

  it('lässt eine alte Probe stehen, wenn ihr Name schon wieder belegt ist, und überschreibt nichts', async () => {
    const env = await folder()
    await writeFile(join(env, STRANDED), 'alt')
    await writeFile(join(env, 'a.md'), 'neu')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, 'a.md')).toBe('movable')
    expect((await readdir(env)).sort()).toEqual([STRANDED, 'a.md'])
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('neu')
    expect(await readFile(join(env, STRANDED), 'utf8')).toBe('alt')
  })
})
