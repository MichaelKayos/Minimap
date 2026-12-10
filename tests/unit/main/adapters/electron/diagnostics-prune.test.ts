import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { pruneCrashReports, pruneRecordings } from '@src/main/adapters/electron/diagnostics-prune'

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

describe('Absturzberichte begrenzen', () => {
  let folder: string | undefined
  afterEach(async () => {
    if (folder) await rm(folder, { recursive: true, force: true })
  })

  it('räumt unter Linux pending/ und completed/ auf: behält die neuesten Berichte samt .meta und lässt Fremdes stehen', async () => {
    folder = await mkdtemp(join(tmpdir(), 'minimap-crash-'))
    for (const sub of ['pending', 'completed']) {
      await mkdir(join(folder, sub))
      for (let i = 0; i < 5; i++) {
        for (const ext of ['dmp', 'meta']) await writeFile(join(folder, sub, `bericht-${i}.${ext}`), 'x')
        const when = new Date(2026, 11, i + 1)
        await utimes(join(folder, sub, `bericht-${i}.dmp`), when, when)
      }
    }
    await writeFile(join(folder, 'settings.dat'), 'bleibt')

    await pruneCrashReports(folder, 2)

    for (const sub of ['pending', 'completed']) {
      expect((await readdir(join(folder, sub))).sort()).toEqual([
        'bericht-3.dmp',
        'bericht-3.meta',
        'bericht-4.dmp',
        'bericht-4.meta'
      ])
    }
    expect(await readdir(folder)).toContain('settings.dat')
  })

  /** Legt `count` Berichte in `sub` an, der Index 0 ist der älteste; `extensions` je Bericht. */
  async function fillReports(root: string, sub: string, count: number, extensions: string[]): Promise<void> {
    await mkdir(join(root, sub), { recursive: true })
    for (let i = 0; i < count; i++) {
      for (const ext of extensions) await writeFile(join(root, sub, `bericht-${i}.${ext}`), 'x')
      const when = new Date(2026, 11, i + 1)
      await utimes(join(root, sub, `bericht-${i}.dmp`), when, when)
    }
  }

  it('räumt unter Windows reports/ auf und lässt metadata, settings.dat und new/ stehen', async () => {
    folder = await mkdtemp(join(tmpdir(), 'minimap-crash-'))
    await fillReports(folder, 'reports', 5, ['dmp'])
    await fillReports(folder, 'new', 3, ['dmp'])
    await writeFile(join(folder, 'metadata'), 'alle Berichte')
    await writeFile(join(folder, 'settings.dat'), 'bleibt')

    await pruneCrashReports(folder, 2)

    expect((await readdir(join(folder, 'reports'))).sort()).toEqual(['bericht-3.dmp', 'bericht-4.dmp'])
    expect(await readdir(join(folder, 'new'))).toHaveLength(3)
    expect((await readdir(folder)).sort()).toEqual(['metadata', 'new', 'reports', 'settings.dat'])
  })

  it('räumt unter macOS pending/ und completed/ ohne .meta auf', async () => {
    folder = await mkdtemp(join(tmpdir(), 'minimap-crash-'))
    await fillReports(folder, 'pending', 4, ['dmp'])
    await fillReports(folder, 'completed', 3, ['dmp'])
    await writeFile(join(folder, 'settings.dat'), 'bleibt')

    await pruneCrashReports(folder, 2)

    expect((await readdir(join(folder, 'pending'))).sort()).toEqual(['bericht-2.dmp', 'bericht-3.dmp'])
    expect((await readdir(join(folder, 'completed'))).sort()).toEqual(['bericht-1.dmp', 'bericht-2.dmp'])
    expect(await readdir(folder)).toContain('settings.dat')
  })

  it('tut nichts ohne Ordner', async () => {
    await expect(pruneCrashReports(join(tmpdir(), 'minimap-gibt-es-nicht'), 10)).resolves.toBeUndefined()
  })
})
