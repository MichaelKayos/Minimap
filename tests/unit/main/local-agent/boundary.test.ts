// Die harte Grenze des Arbeitsordners (G4) und das Schreiben ohne halbe Datei (G16) gegen echte Ordner, mit dem
// Node-Adapter des Datei-Ports und Verweisen.
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createToolRegistry, ownTools, type ToolStep } from '@src/main/local-agent'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { fakeTextSearch } from '@tests/fakes/text-search'

let root: string
let folder: AbsolutePath
const registry = createToolRegistry(ownTools({ files: environmentFiles, search: fakeTextSearch() }))
const call = (name: string, input: unknown): Promise<ToolStep> => registry.call(name, input, { folder })
const kind = process.platform === 'win32' ? 'junction' : 'dir'

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-local-agent-')))
  folder = absolutePath(join(root, 'arbeit'))
  await mkdir(join(folder, 'src'), { recursive: true })
  await mkdir(join(root, 'draussen'))
  await writeFile(join(root, 'draussen', 'geheim.txt'), 'geheim\n')
  await writeFile(join(folder, 'src', 'a.ts'), 'eins\nzwei\n')
  await symlink(join(root, 'draussen'), join(folder, 'raus'), kind)
  await symlink(join(folder, 'src'), join(folder, 'quelle'), kind)
  if (process.platform !== 'win32') {
    await symlink(join(root, 'draussen', 'geheim.txt'), join(folder, 'geheim.txt'))
  }
})

afterAll(() => rm(root, { recursive: true, force: true }))

const refusal = (step: ToolStep): unknown => (step.kind === 'result' ? step.result : step.kind)

describe('Arbeitsordner als harte Grenze (G4)', () => {
  it('liest über einen Verweis im Arbeitsordner, nicht über einen nach draußen', async () => {
    expect(refusal(await call('read_file', { path: 'quelle/a.ts' }))).toEqual({ text: '1\teins\n2\tzwei' })
    expect(refusal(await call('read_file', { path: 'raus/geheim.txt' }))).toEqual({ reason: 'outside' })
    expect(refusal(await call('read_file', { path: join(root, 'draussen', 'geheim.txt') }))).toEqual({
      reason: 'outside'
    })
    expect(refusal(await call('read_file', { path: '../draussen/geheim.txt' }))).toEqual({ reason: 'outside' })
  })

  it.skipIf(process.platform === 'win32')('weist einen Datei-Verweis nach draußen ab', async () => {
    expect(refusal(await call('read_file', { path: 'geheim.txt' }))).toEqual({ reason: 'outside' })
    expect(refusal(await call('edit_file', { path: 'geheim.txt', old: 'geheim', new: 'x' }))).toEqual({
      reason: 'outside'
    })
    expect(refusal(await call('write_file', { path: 'geheim.txt', content: 'x' }))).toEqual({ reason: 'exists' })
    expect(await readFile(join(root, 'draussen', 'geheim.txt'), 'utf8')).toBe('geheim\n')
  })

  it('listet den Arbeitsordner, zeigt Verweise nach draußen nicht und listet sie nicht', async () => {
    const listed = refusal(await call('list_dir', { path: '.' })) as { text: string }
    expect(listed.text.split('\n')).toEqual(['quelle/', 'src/'])
    expect(refusal(await call('list_dir', { path: 'raus' }))).toEqual({ reason: 'outside' })
  })

  it('schreibt keine neue Datei hinter einem Verweis nach draußen', async () => {
    expect(refusal(await call('write_file', { path: 'raus/neu.txt', content: 'x' }))).toEqual({ reason: 'outside' })
    expect(refusal(await call('search', { pattern: 'x', path: 'raus' }))).toEqual({ reason: 'outside' })
    expect(await readdir(join(root, 'draussen'))).toEqual(['geheim.txt'])
  })
})

describe('Schreiben nie halb (G16)', () => {
  it('ändert und legt an über den Port, ohne Temp-Datei danach', async () => {
    const edit = await call('edit_file', { path: 'src/a.ts', old: 'zwei', new: 'drei' })
    if (edit.kind !== 'approval') throw new Error('erwartet eine Freigabe')
    expect(await edit.apply()).toEqual({ text: 'Edited src/a.ts.' })
    const create = await call('write_file', { path: 'src/neu.ts', content: 'neu\n' })
    if (create.kind !== 'approval') throw new Error('erwartet eine Freigabe')
    expect(await create.apply()).toEqual({ text: 'Created src/neu.ts.' })
    expect(await readFile(join(folder, 'src', 'a.ts'), 'utf8')).toBe('eins\ndrei\n')
    expect(await readFile(join(folder, 'src', 'neu.ts'), 'utf8')).toBe('neu\n')
    expect((await readdir(join(folder, 'src'))).toSorted()).toEqual(['a.ts', 'neu.ts'])
  })

  it('schreibt nichts, wenn die Datei seit der Vorschau geändert wurde', async () => {
    const edit = await call('edit_file', { path: 'src/a.ts', old: 'eins', new: '1' })
    if (edit.kind !== 'approval') throw new Error('erwartet eine Freigabe')
    await writeFile(join(folder, 'src', 'a.ts'), 'von außen\n')
    expect(await edit.apply()).toEqual({ reason: 'changed' })
    expect(await readFile(join(folder, 'src', 'a.ts'), 'utf8')).toBe('von außen\n')
  })
})
