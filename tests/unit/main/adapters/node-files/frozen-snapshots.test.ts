// Eingefrorene Stände nur lesen (agent-driven-interactions/20): Die Kopie einer Fassung ins Studio nimmt die Bytes,
// die der Nutzer sah, nie die heutigen aus dem Arbeitsordner.
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { frozenSnapshots, interactionPackages } from '@src/main/adapters/node-files/interaction-packages'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'

const index = childEntry(ROOT_ENTRY, 'index.html')!
let base = ''
let workdir = ''
let appData = ''

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-staende-')))
  workdir = join(base, 'projekt')
  appData = join(base, 'app-daten')
  await mkdir(join(workdir, 'fragen', 'css'), { recursive: true })
  await writeFile(join(workdir, 'fragen', 'index.html'), '<h1>Fassung 1</h1>')
  await writeFile(join(workdir, 'fragen', 'css', 'app.css'), 'h1 {}')
})
afterEach(() => rm(base, { recursive: true, force: true }))

const decoded = (files: ReadonlyMap<string, Uint8Array>) =>
  Object.fromEntries([...files].map(([path, data]) => [path, new TextDecoder().decode(data)]))

describe('Eingefrorene Stände lesen', () => {
  it('liefert die Dateien der eingefrorenen Fassung, auch wenn sich das Paket seither änderte', async () => {
    await interactionPackages(appData).snapshot({
      interactionId: 'i1',
      version: 1,
      workdir,
      packagePath: 'fragen',
      entry: index
    })
    await writeFile(join(workdir, 'fragen', 'index.html'), '<h1>heute</h1>')
    const files = await frozenSnapshots(appData).files('i1', 1)
    expect('reason' in files ? files : decoded(files)).toEqual({
      'index.html': '<h1>Fassung 1</h1>',
      'css/app.css': 'h1 {}'
    })
  })

  it('kopiert ohne Stand nichts neu aus dem Arbeitsordner', async () => {
    expect(await frozenSnapshots(appData).files('i1', 2)).toEqual({ reason: 'missing' })
    expect(await frozenSnapshots(appData).files('../i1', 1)).toEqual({ reason: 'missing' })
    expect(await frozenSnapshots(appData).files('.drafts', 1)).toEqual({ reason: 'missing' })
  })
})
