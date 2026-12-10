import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { pruneRecordings } from '../../../../../src/main/adapters/electron/diagnostics-prune'

describe('Ordner der Aufzeichnungen begrenzen', () => {
  let folder: string | undefined
  afterEach(async () => {
    if (folder) await rm(folder, { recursive: true, force: true })
  })

  it('behält die zehn neuesten Aufzeichnungen und lässt Fremdes stehen', async () => {
    folder = await mkdtemp(join(tmpdir(), 'minimap-diag-'))
    const names = Array.from({ length: 13 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}T10-00-00.000Z`)
    for (const name of names) {
      await mkdir(join(folder, name))
      await writeFile(join(folder, name, 'operations.jsonl'), '{}\n')
    }
    await mkdir(join(folder, 'eigener Ordner'))
    await writeFile(join(folder, 'notiz.txt'), 'bleibt')

    await pruneRecordings(folder, 10)

    expect((await readdir(folder)).sort()).toEqual([...names.slice(3), 'eigener Ordner', 'notiz.txt'].sort())
  })

  it('tut nichts ohne Ordner', async () => {
    await expect(pruneRecordings(join(tmpdir(), 'minimap-gibt-es-nicht'), 10)).resolves.toBeUndefined()
  })
})
