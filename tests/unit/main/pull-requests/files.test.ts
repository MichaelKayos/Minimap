import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { persist, scan } from '@src/main/pull-requests/files'
import { absolutePath } from '@src/shared/brands'
import { fakeGit } from '@tests/fakes/git'

let folder = ''
beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pr-akten-')))
})
afterEach(() => rm(folder, { recursive: true, force: true }))

// Eine einzelne Klammer beendet den Kopf für `yaml`; was dahinter steht, ginge beim Speichern verloren.
it.each(['notiz: > %5', 'notiz: | %TAG !i! x'])(
  'überschreibt keine Akte, deren Kopf sie nicht ganz versteht (KIT-26): %s',
  async (line) => {
    const root = absolutePath(folder)
    const path = join(folder, '.minimap', 'pull-requests', 'csv.md')
    const text = `---\nschema_version: 3\nid: csv\ntitle: Test\n}\n${line}\neigen: bleibt\n---\nText\n`
    await mkdir(join(path, '..'), { recursive: true })
    await writeFile(path, text)
    const { records } = await scan(environmentFiles, root, fakeGit())
    for (const source of records.values())
      await persist(environmentFiles, root, { ...source.item, stage: 'design' }, source)
    expect(await readFile(path, 'utf8')).toBe(text)
  }
)
