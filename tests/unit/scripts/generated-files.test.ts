// Welche erzeugten Dateien weg können und wie viele E2E-Läufe liegen bleiben (infrastructure/40).
import { mkdir, mkdtemp, readdir, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { KEPT_RUNS, entriesOf, expired, newRunFolder, sizeOf } from '../../../scripts/lib/generated-files.mjs'

const DAY = 24 * 60 * 60 * 1000
const now = Date.now()
const entry = (name: string, days: number) => ({ name, modified: now - days * DAY })

describe('expired', () => {
  it('lässt die jüngsten stehen und nennt den ältesten zuerst', () => {
    const entries = [entry('c', 3), entry('a', 9), entry('b', 5)]
    expect(expired(entries, { keep: 1, days: 1 }, now).map(({ name }) => name)).toEqual(['a', 'b'])
  })

  it('nennt nichts, was jünger ist als die Frist, auch über die Zahl hinaus', () => {
    expect(expired([entry('a', 0.5), entry('b', 0.2)], { keep: 0, days: 1 }, now)).toEqual([])
  })
})

describe('sizeOf', () => {
  let root: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-groesse-'))
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  it('zählt Dateien samt Unterordnern, aber nicht das Ziel einer Verknüpfung', async () => {
    await mkdir(join(root, 'lauf', 'bilder'), { recursive: true })
    await mkdir(join(root, 'woanders'))
    await writeFile(join(root, 'lauf', 'a.log'), '12345')
    await writeFile(join(root, 'lauf', 'bilder', 'b.png'), '123')
    await writeFile(join(root, 'woanders', 'gross.bin'), '1234567890')
    await symlink(join(root, 'woanders'), join(root, 'lauf', 'verknuepft'), 'junction')

    expect(await sizeOf(join(root, 'lauf'))).toBe(8)
    expect(await sizeOf(join(root, 'lauf', 'a.log'))).toBe(5)
  })

  it('ist ohne Pfad 0', async () => {
    expect(await sizeOf(join(root, 'fehlt'))).toBe(0)
  })
})

describe('newRunFolder', () => {
  let folder: string
  beforeEach(async () => {
    folder = join(await mkdtemp(join(tmpdir(), 'minimap-laeufe-')), 'e2e')
  })
  afterEach(() => rm(join(folder, '..'), { recursive: true, force: true }))

  const run = async (name: string, days: number) => {
    await mkdir(join(folder, name), { recursive: true })
    await writeFile(join(folder, name, 'bericht.json'), '{}')
    const time = new Date(now - days * DAY)
    await utimes(join(folder, name), time, time)
  }

  it('legt den Ordner auch beim ersten Lauf an', async () => {
    expect(await entriesOf(folder)).toEqual([])
    const created = await newRunFolder(folder)
    expect(await readdir(folder)).toEqual([basename(created)])
  })

  it('behält mit dem neuen Lauf die letzten und fasst anderes nicht an', async () => {
    for (let index = 1; index <= KEPT_RUNS + 2; index++) await run(`run-${index}`, index + 1)
    await run('macos-ci-1', 90)

    const created = basename(await newRunFolder(folder))

    const names = await readdir(folder)
    expect(names.filter((name) => name.startsWith('run-'))).toHaveLength(KEPT_RUNS)
    expect(names).toEqual(expect.arrayContaining([created, 'run-1', 'macos-ci-1']))
    expect(names).not.toContain(`run-${KEPT_RUNS + 2}`)
  })
})
