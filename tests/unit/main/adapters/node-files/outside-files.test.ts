import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { defaultImportOptions, type ImportItem, type ImportDecision } from '@src/shared/outside-import'
import { outsideFiles } from '@src/main/adapters/node-files/outside-files'

const api = outsideFiles()
let root = '',
  env = absolutePath(''),
  source = ''
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-konflikte-')))
  env = absolutePath(join(root, 'projekt'))
  source = join(root, 'quelle')
  await mkdir(env)
  await mkdir(source)
  for (const name of ['x.txt', 'neu', '.env', 'block']) await writeFile(join(source, name), 'abc')
  for (const name of ['x.txt', 'x (2).txt']) await writeFile(join(env, name), 'alt')
  await mkdir(join(env, 'block'))
})
afterAll(() => rm(root, { recursive: true, force: true }))
const preview = async (...names: string[]) => {
  const items: ImportItem[] = []
  await api.scan(
    env,
    names.map((name) => join(source, name)),
    defaultImportOptions(),
    new AbortController().signal,
    (page) => items.push(...page)
  )
  return items
}
const decision = (index: number, choice: ImportDecision['choice'] = 'ask', confirmed = false) => ({
  index,
  choice,
  confirmed
})
it('reserviert freie Namen und behält die Zuordnung', async () => {
  const items = await preview('x.txt', 'x.txt')
  expect(items.map((item) => item.conflict)).toEqual(['exists', 'duplicate'])
  expect(await api.plan(env, items, [decision(0, 'both'), decision(1, 'both')])).toMatchObject({
    value: [
      { target: 'x (3).txt', targetStamp: '' },
      { target: 'x (4).txt', targetStamp: '' }
    ]
  })
  expect(await api.plan(env, items, [decision(0, 'overwrite'), decision(1, 'overwrite')])).toMatchObject({
    value: [{ status: 'skipped' }, { status: 'pending' }]
  })
  expect(await api.plan(env, items, [decision(0)])).toEqual({ reason: 'conflict' })
})
it('lässt nur bestätigte sensible oder lokal geänderte Dateien durch', async () => {
  const items = await preview('.env', 'x.txt')
  for (const item of items) if (item.targetStamp) item.conflict = 'local'
  expect(await api.plan(env, items, [decision(0)])).toHaveProperty('reason')
  expect(await api.plan(env, items, [decision(1, 'overwrite')])).toHaveProperty('reason')
  expect(await api.plan(env, items, [decision(0, 'ask', true), decision(1, 'overwrite', true)])).toMatchObject({
    value: [{ status: 'pending' }, { status: 'pending' }]
  })
})
it('verweigert ungültige Auswahl und schützt Ordner', async () => {
  const items = await preview('block', 'neu')
  expect(items[0]?.conflict).toBe('blocked')
  expect(await api.plan(env, items, [decision(0, 'overwrite')])).toHaveProperty('reason')
  expect(await api.plan(env, items, [decision(3)])).toHaveProperty('reason')
  expect(await api.plan(env, items, [decision(1), decision(1)])).toHaveProperty('reason')
  expect(await api.plan(env, items, [decision(1, 'skip')])).toMatchObject({
    value: [{ status: 'skipped' }, { status: 'skipped' }]
  })
})
it('prüft zwischenzeitliche Änderungen am Ziel', async () => {
  const items = await preview('neu')
  await writeFile(join(env, 'neu'), 'fremd')
  expect(await api.plan(env, items, [decision(0, 'overwrite')])).toEqual({ reason: 'changed' })
})
it('führt gleichnamige Ordner zusammen und trennt ihre Dateien', async () => {
  for (const name of ['eins', 'zwei']) {
    const dir = join(source, name, 'ordner')
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'x'), name)
  }
  const items = await preview('eins/ordner', 'zwei/ordner')
  expect(items.map((item) => item.conflict)).toEqual(['none', 'none', 'none', 'duplicate'])
  expect(await api.plan(env, items, [decision(0), decision(1), decision(2), decision(3, 'both')])).toMatchObject({
    value: [{ status: 'pending' }, { target: 'ordner/x' }, { status: 'skipped' }, { target: 'ordner/x (2)' }]
  })
})
