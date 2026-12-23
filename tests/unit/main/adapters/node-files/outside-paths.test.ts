import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { inspectSource, inspectTarget } from '@src/main/adapters/node-files/outside-paths'

let root = '',
  env = '',
  source = ''
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-import-')))
  env = join(root, 'projekt')
  source = join(root, 'quelle')
  await mkdir(env)
  await mkdir(source)
  await writeFile(join(source, 'text'), 'abc')
  await symlink(source, join(env, 'link'), 'junction')
  await symlink(env, join(source, 'link'), 'junction')
})
afterAll(() => rm(root, { recursive: true, force: true }))
it.each(['../x', 'x/../y', '/x', 'C:/x', 'x/C:/y', 'x//y', 'x\\..\\y', 'link', 'link/neu', ''])(
  'verweigert das Ziel %s',
  async (name) => {
    expect(await inspectTarget(env, name)).toHaveProperty('reason')
  }
)
it('verweigert Quellen im Projekt und darüber sowie Verweise', async () => {
  for (const path of [env, root, join(source, 'link'), join(source, 'link', 'neu'), 'text']) {
    expect(await inspectSource(env, path)).toHaveProperty('reason')
  }
})
it('prüft fehlende Zielteile und unterscheidet Datei und Ordner', async () => {
  expect(await inspectTarget(env, 'neu/x')).toMatchObject({ value: { path: join(env, 'neu', 'x'), stamp: '' } })
  expect(await inspectSource(env, source)).toMatchObject({ value: { directory: true } })
  expect(await inspectSource(env, join(source, 'text'))).toMatchObject({
    value: { directory: false, size: 3, stamp: expect.any(String) }
  })
  expect(await inspectSource(env, join(source, 'text', 'x'))).toHaveProperty('reason')
  expect(await inspectSource(env, join(source, 'fehlt'))).toEqual({ reason: 'missing' })
})
