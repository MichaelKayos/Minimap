import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { readPreview } from '../../../../src/main/explorer/preview'
import { saveFile } from '../../../../src/main/explorer/save'

/** Solange `on`, scheitert jedes Schreiben von Bytes, wie bei einem Absturz mitten im Speichern. */
const abort = vi.hoisted(() => ({ on: false }))

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs/promises')>()
  const failing = (): Promise<never> => Promise.reject(Object.assign(new Error('EIO: Abbruch'), { code: 'EIO' }))
  return {
    ...real,
    open: async (...args: Parameters<typeof real.open>) => {
      const file = await real.open(...args)
      if (abort.on) Object.assign(file, { writeFile: failing, write: failing })
      return file
    },
    writeFile: (...args: Parameters<typeof real.writeFile>) => (abort.on ? failing() : real.writeFile(...args))
  }
})

let environment: string

beforeAll(async () => {
  environment = await realpath(await mkdtemp(join(tmpdir(), 'minimap-save-abort-')))
})

afterEach(() => {
  abort.on = false
})

afterAll(() => rm(environment, { recursive: true, force: true }))

describe('saveFile bei einem Abbruch (dateien/25)', () => {
  it('lässt die Datei beim alten Stand, wenn das Schreiben mittendrin abbricht', async () => {
    await writeFile(join(environment, 'a.txt'), 'alter Inhalt\n')
    const preview = await readPreview(environment, 'a.txt')
    if (preview.kind !== 'text') throw new Error('Kein Text')
    abort.on = true
    const result = await saveFile(environment, 'a.txt', 'neuer Inhalt\n', preview.hash, false)
    abort.on = false
    expect(result).toMatchObject({ ok: false, reason: 'failed' })
    expect(await readFile(join(environment, 'a.txt'), 'utf8')).toBe('alter Inhalt\n')
  })
})
