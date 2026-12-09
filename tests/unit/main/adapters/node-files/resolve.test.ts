import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../../file-symlink'
import fixture from '../../../../../fixtures/files/resolve.json'
import { checkReference, resolve } from '../../../../../src/main/adapters/node-files/resolve'

let root: string
let env: string
/** Datei-Verweise brauchen unter Windows gegebenenfalls Rechte; ohne sie fehlen die Fälle damit. */
const fileLinks = new Set<string>()

/** Ein Pfad aus der Fixture (`env/src/a.ts`) auf der Platte. */
const onDisk = (path: string): string => join(root, ...path.split('/'))

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-resolve-')))
  env = onDisk('env')
  for (const node of fixture.tree) {
    const path = onDisk(node.path)
    await mkdir(dirname(path), { recursive: true })
    if (node.kind === 'file') await writeFile(path, node.path)
    else if (node.kind === 'folder') await mkdir(path, { recursive: true })
    else if (node.type === 'dir') await symlink(onDisk(node.to!), path, process.platform === 'win32' ? 'junction' : 'dir')
    else if (await tryFileSymlink(onDisk(node.to!), path)) fileLinks.add(node.path)
  }
})

afterAll(() => rm(root, { recursive: true, force: true }))

/** Das erwartete Ergebnis mit Pfaden auf der Platte. */
function expected(result: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, key === 'path' || key === 'target' ? onDisk(value) : value]))
}

/** Braucht der Fall einen Datei-Verweis, den es hier nicht gibt? */
const lacksLink = (entry: string): boolean =>
  fixture.tree.some((node) => node.kind === 'link' && node.type === 'file' && !fileLinks.has(node.path) && `env/${entry}`.startsWith(node.path))

describe('Auflösen über den Datei-Port (technik/71)', () => {
  describe.each(fixture.cases)('$entry', (example) => {
    const skip = (): boolean => ('skipOn' in example && example.skipOn.includes(process.platform)) || lacksLink(example.entry)

    it('resolve', async (context) => {
      if (skip()) context.skip()
      expect(await resolve(env, example.entry)).toEqual(expected(example.resolve))
    })

    it('checkReference', async (context) => {
      if (skip()) context.skip()
      expect((await checkReference(env, example.entry)) ?? null).toBe(example.reference)
    })
  })

  it('lehnt einen Pfad ab, der kein Text ist', async () => {
    expect(await resolve(env, 42)).toEqual({ kind: 'outside' })
    expect(await resolve(env, undefined)).toEqual({ kind: 'outside' })
  })

  // Beide prüfen gegen die Umgebung, wie sie dasteht (technik/111): Hinter einem Verweis liegt sie nicht in sich selbst.
  it('nimmt die Umgebung bei resolve und checkReference, wie sie dasteht', async () => {
    const alias = join(root, 'env-verweis')
    await symlink(env, alias, process.platform === 'win32' ? 'junction' : 'dir')
    expect(await resolve(alias, 'src')).toEqual({ kind: 'outside' })
    expect(await checkReference(alias, 'src')).toBeUndefined()
    expect(await checkReference(env, 'src')).toBe('src')
  })

  // Unter Windows ist `../ENV` die Umgebung selbst (containsPath faltet die Schreibung), anderswo liegt es draußen.
  it('lehnt die Umgebung selbst ab, auch unter anderem Namen', async () => {
    expect(await resolve(env, '../env')).toEqual({ kind: 'outside' })
    expect(await resolve(env, '../ENV')).toEqual({ kind: 'outside' })
  })
})
