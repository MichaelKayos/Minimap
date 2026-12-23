import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { defaultImportOptions, type ImportItem, type ImportOptions } from '@src/shared/outside-import'
import { scan } from '@src/main/adapters/node-files/outside-scan'

let root = '',
  env = absolutePath(''),
  source = ''
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-auswahl-')))
  env = absolutePath(join(root, 'projekt'))
  source = join(root, 'quelle')
  for (const dir of [env, source, join(source, 'leer'), join(source, 'texte'), join(source, 'node_modules')])
    await mkdir(dir)
  for (const name of ['bericht.md', '.env', 'texte/lies.md', 'texte/id_ed25519', 'node_modules/weg.md'])
    await writeFile(join(source, name), 'abc')
  await symlink(env, join(source, 'link'), 'junction')
})
it('behält Zielnamen, abgewählte Einträge und lokal gelöschte Dateien beim Wiederholen im Blick', async () => {
  const paths = [join(source, 'bericht.md'), join(source, 'texte', 'lies.md')]
  const { items } = await read({}, paths)
  const [first, second] = items
  if (!first || !second) throw Error()
  const copied = { ...first, target: 'bericht (2).md', written: 'früher', status: 'copied' as const }
  const previous = [copied, { ...second, status: 'skipped' as const }]
  const found: ImportItem[] = []
  await scan(env, paths, defaultImportOptions(), new AbortController().signal, (page) => found.push(...page), {
    copied: [copied],
    previous
  })
  expect(found[0]).toMatchObject({ target: copied.target, conflict: 'local' })
  expect(found[1]?.deselected).toBe(true)
})
it('schützt ein lokales Ziel auch bei zwei Quellen mit demselben Namen', async () => {
  const path = join(source, 'bericht.md')
  const { items } = await read({}, [path])
  const found: ImportItem[] = []
  const copied = { ...items[0]!, written: 'früher' }
  await scan(env, [path, path], defaultImportOptions(), new AbortController().signal, (page) => found.push(...page), {
    copied: [copied],
    previous: []
  })
  expect(found.map((i) => i.conflict)).toEqual(['local', 'local'])
})
afterAll(() => rm(root, { recursive: true, force: true }))

async function read(options: Partial<ImportOptions> = {}, sources = [source]) {
  const items: ImportItem[] = []
  const result = await scan(
    env,
    sources,
    { ...defaultImportOptions(), ...options },
    new AbortController().signal,
    (page) => items.push(...page)
  )
  return { items, result }
}
it('bewahrt leere Ordner, markiert Schlüssel und überspringt Verweise', async () => {
  const { items, result } = await read({ target: 'material' })
  expect(result).toEqual({ value: true })
  expect(items.map((item) => item.target)).toContain('material/quelle/leer')
  expect(
    items
      .filter((item) => item.sensitive)
      .map((item) => item.target)
      .sort()
  ).toEqual(['material/quelle/.env', 'material/quelle/texte/id_ed25519'])
  expect(items.find((item) => item.target.endsWith('link'))?.status).toBe('skipped')
  expect(items.some((item) => item.target.includes('node_modules'))).toBe(false)
})
it('bezieht Muster auf den Inhalt und gibt Ausschlüssen Vorrang', async () => {
  const { items } = await read({ contents: true, include: ['**/*.md'], exclude: ['texte/**'] })
  expect(
    items
      .filter((item) => !item.directory && item.status === 'pending')
      .map((item) => item.target)
      .sort()
  ).toEqual(['bericht.md', 'node_modules/weg.md'])
})
it('meldet fehlende Quellen und ungültige Ziele', async () => {
  expect((await read({}, [join(root, 'fehlt')])).result).toEqual({ value: false })
  expect((await read({ target: '../weg' })).result).toHaveProperty('reason')
})
it('liefert vor dem Ende eine Seite und lässt sich abbrechen', async () => {
  const controller = new AbortController()
  const result = await scan(
    env,
    Array<string>(160).fill(join(source, 'bericht.md')),
    defaultImportOptions(),
    controller.signal,
    () => controller.abort()
  )
  expect(result).toEqual({ reason: 'cancelled' })
})
