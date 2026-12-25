import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { writeJsonFile } from '@src/main/adapters/app-data/json-file'

// `rename` lässt sich so scheitern lassen, wie es nur Windows tut (Datei gehalten).
vi.mock('node:fs', async (original) => {
  const actual = await original<typeof import('node:fs')>()
  return { ...actual, renameSync: vi.fn(actual.renameSync), writeFileSync: vi.fn(actual.writeFileSync) }
})

const fs = await import('node:fs')
const actual = await vi.importActual<typeof import('node:fs')>('node:fs')
const busy = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: busy`), { code })

let folder: string | undefined
afterEach(() => {
  vi.mocked(fs.renameSync).mockReset().mockImplementation(actual.renameSync)
  vi.mocked(fs.writeFileSync).mockReset().mockImplementation(actual.writeFileSync)
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

describe('Ersetzen einer App-Datei ohne Wiederholen (Linux und macOS)', () => {
  it('wiederholt bei EBUSY, EPERM und EACCES nicht und räumt den Entwurf weg', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-busy-'))
    for (const code of ['EBUSY', 'EPERM', 'EACCES']) {
      vi.mocked(fs.renameSync)
        .mockClear()
        .mockImplementation(() => {
          throw busy(code)
        })
      expect(() => writeJsonFile(join(folder!, 'a.json'), { x: 1 }, { retryBusy: false })).toThrow(code)
      expect(fs.renameSync).toHaveBeenCalledTimes(1)
    }
    expect(readdirSync(folder)).toEqual([])
  })
})

describe('Ersetzen einer App-Datei mit Wiederholen (Windows)', () => {
  it('wiederholt bei EBUSY, bis es gelingt', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-busy-'))
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      throw busy('EBUSY')
    })
    writeJsonFile(join(folder, 'a.json'), { x: 1 }, { retryBusy: true })
    expect(fs.renameSync).toHaveBeenCalledTimes(2)
  })
})

describe('Entwurf einer App-Datei', () => {
  it.for([false, true])(
    'liegt mit flush auf der Platte, bevor er das Original ersetzt (Wiederholen: %s)',
    (retryBusy) => {
      folder = mkdtempSync(join(tmpdir(), 'minimap-json-flush-'))
      writeJsonFile(join(folder, 'a.json'), { x: 1 }, { retryBusy })
      expect(fs.writeFileSync).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/\.tmp$/), expect.any(String), {
        flush: true
      })
      const [written] = vi.mocked(fs.writeFileSync).mock.invocationCallOrder
      const [replaced] = vi.mocked(fs.renameSync).mock.invocationCallOrder
      expect(written).toBeLessThan(replaced!)
    }
  )

  it('bleibt nicht liegen, wenn schon das Schreiben scheitert (volle Platte)', () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-json-flush-'))
    vi.mocked(fs.writeFileSync).mockImplementationOnce((file) => {
      actual.writeFileSync(file, '{')
      throw busy('ENOSPC')
    })
    expect(() => writeJsonFile(join(folder!, 'a.json'), { x: 1 })).toThrow('ENOSPC')
    expect(readdirSync(folder)).toEqual([])
  })
})
