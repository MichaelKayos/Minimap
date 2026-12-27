import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { readPreview } from '@src/main/explorer/preview'
import { saveFile } from '@src/main/explorer/save'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

/** Solange `on`, scheitert jedes Schreiben von Bytes mit `code`, wie bei einem Absturz mitten im Speichern. */
const abort = vi.hoisted(() => ({ on: false, code: 'EIO' }))

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs/promises')>()
  const failing = (): Promise<never> =>
    Promise.reject(Object.assign(new Error(`${abort.code}: Abbruch`), { code: abort.code }))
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

let environment: AbsolutePath

beforeAll(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-save-abort-'))))
})

afterEach(() => {
  abort.on = false
  abort.code = 'EIO'
})

afterAll(() => rm(environment, { recursive: true, force: true }))

describe('saveFile bei einem Abbruch (dateien/25)', () => {
  it('lässt die Datei beim alten Stand, wenn das Schreiben mittendrin abbricht', async () => {
    await writeFile(join(environment, 'a.txt'), 'alter Inhalt\n')
    const preview = await readPreview(environmentFiles, environment, entryPath('a.txt'))
    if (preview.kind !== 'text') throw new Error('Kein Text')
    abort.on = true
    const result = await saveFile(
      environmentFiles,
      environment,
      entryPath('a.txt'),
      'neuer Inhalt\n',
      preview.hash,
      false
    )
    abort.on = false
    expect(result).toMatchObject({ ok: false, reason: 'failed' })
    expect(await readFile(join(environment, 'a.txt'), 'utf8')).toBe('alter Inhalt\n')
  })

  // Aus den Gründen des Datei-Ports (architecture/54): voll, nur lesbar, ohne Rechte, sonst eine Meldung aus dem Katalog.
  it.each([
    ['ENOSPC', 'Es ist kein Speicherplatz mehr frei.'],
    ['EROFS', 'Die Datei oder das Laufwerk ist schreibgeschützt.'],
    ['EACCES', 'Dafür fehlen die Rechte.'],
    ['EIO', 'Die Datei ließ sich nicht speichern.']
  ])('meldet %s mit eigenem Text und lässt die Datei, wie sie war', async (code, message) => {
    await writeFile(join(environment, 'b.txt'), 'alter Inhalt\n')
    const preview = await readPreview(environmentFiles, environment, entryPath('b.txt'))
    if (preview.kind !== 'text') throw new Error('Kein Text')
    abort.on = true
    abort.code = code
    const result = await saveFile(
      environmentFiles,
      environment,
      entryPath('b.txt'),
      'neuer Inhalt\n',
      preview.hash,
      false
    )
    abort.on = false
    expect(result).toEqual({ ok: false, reason: 'failed', message })
    expect(await readFile(join(environment, 'b.txt'), 'utf8')).toBe('alter Inhalt\n')
  })
})
