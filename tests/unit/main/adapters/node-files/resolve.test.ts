import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkReference, resolve } from '../../../../../src/main/adapters/node-files/resolve'

// Die Fälle aus `fixtures/files/resolve.json` laufen in `tests/files/conformance.ts` gegen den Port; hier stehen die Fälle, die den Adapter selbst betreffen.
let root: string
let env: string

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-resolve-')))
  env = join(root, 'env')
  await mkdir(join(env, 'src'), { recursive: true })
  await writeFile(join(env, 'src', 'a.ts'), 'a')
})

afterAll(() => rm(root, { recursive: true, force: true }))

describe('Auflösen über den Datei-Port (technik/71)', () => {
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
