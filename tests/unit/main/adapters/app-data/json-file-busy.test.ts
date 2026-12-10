import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { writeJsonFile } from '../../../../../src/main/adapters/app-data/json-file'

// `rename` lässt sich so scheitern lassen, wie es nur Windows tut (Datei gehalten).
vi.mock('node:fs', async (original) => {
  const actual = await original<typeof import('node:fs')>()
  return { ...actual, renameSync: vi.fn(actual.renameSync) }
})

const fs = await import('node:fs')
const actual = await vi.importActual<typeof import('node:fs')>('node:fs')
const busy = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: busy`), { code })

let folder: string | undefined
afterEach(() => {
  vi.mocked(fs.renameSync).mockReset().mockImplementation(actual.renameSync)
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
