import { readFile, writeFile, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createEcsRevisions } from '@src/main/studio/ecs-revisions'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { createEcsRegistry } from '@src/shared/studio/ecs-registry'

let environment: AbsolutePath
beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-ecs-'))))
})
afterEach(async () => {
  await rm(environment, { recursive: true, force: true })
})

const registry = createEcsRegistry()
const version = { major: 1, minor: 0 }
registry.register('studio', [
  {
    owner: 'studio',
    name: 'score',
    kind: 'component',
    version,
    schema: [{ name: 'score', type: 'number' }],
    inputs: [],
    outputs: [],
    capabilities: []
  }
])
const node = (id: string, score: number) => ({
  id,
  raw: JSON.stringify({ id: 'studio:score', version, payload: { score } })
})
const start = { nodes: [node('a', 1), node('b', 2)], edges: [{ id: 'ab', from: 'a', to: 'b' }] }
const next = { nodes: [node('a', 3)], edges: [] }
const target = () => ({ environment, type: 'rule', id: '../test' })
const open = () => createEcsRevisions(files, environment, target(), registry)
const create = () => open().edit({ expected: null, graph: start, origin: 'manual', selection: ['ab'] })

it('lässt nur einen Beitrag durch und vergleicht den anderen mit der aktuellen Fassung', async () => {
  const base = await create()
  if ('reason' in base) throw new Error(base.reason)
  const results = await Promise.all(
    [next, { nodes: [], edges: [] }].map((graph) =>
      open().edit({ expected: base.expected, graph, origin: 'proposal', selection: [] })
    )
  )
  const winner = results.find((item) => !('reason' in item))
  expect(winner).toMatchObject({ head: { revision: 2, parent: 1, origin: 'proposal' } })
  const index = results.findIndex((item) => 'reason' in item)
  expect(results[index]).toMatchObject({
    reason: 'conflict',
    current: winner,
    proposed: { graph: index === 0 ? next : { nodes: [], edges: [] } }
  })
  expect(await open().read()).toMatchObject({ head: { revision: 2 }, revisions: [{ graph: start }, { revision: 2 }] })
})

it('stellt Graph und Auswahl wieder her und bewahrt beide Zweige beim Neustart', async () => {
  const editor = open()
  const a = await editor.edit({ expected: null, graph: start, origin: 'manual', selection: ['ab'] })
  if ('reason' in a) throw new Error(a.reason)
  const b = await editor.edit({ expected: a.expected, graph: next, origin: 'manual', selection: ['a'] })
  if ('reason' in b) throw new Error(b.reason)
  const back = await editor.undo(b.expected)
  expect(back).toMatchObject({ head: { graph: start }, selection: ['ab'] })
  if ('reason' in back) throw new Error(back.reason)
  const again = await editor.redo(back.expected)
  expect(again).toMatchObject({ head: { graph: next }, selection: ['a'] })
  if ('reason' in again) throw new Error(again.reason)
  const fork = await editor.undo(again.expected)
  if ('reason' in fork) throw new Error(fork.reason)
  const branch = await editor.edit({
    expected: fork.expected,
    graph: { nodes: [], edges: [] },
    origin: 'manual',
    selection: []
  })
  if ('reason' in branch) throw new Error(branch.reason)
  expect(await editor.redo(branch.expected)).toEqual({ reason: 'no-history' })
  expect(await open().read()).toMatchObject({
    selection: [],
    head: { revision: 3, parent: 1 },
    revisions: [{ graph: start }, { graph: next }, { revision: 3 }]
  })
})

const location = () =>
  join(
    environment,
    '.minimap',
    'studio',
    'ecs',
    files.hash.sha256OfText(JSON.stringify([target().type, target().id])) + '.json'
  )
const change = { graph: next, origin: 'proposal', selection: ['a'] } as const satisfies {
  graph: typeof next
  origin: string
  selection: string[]
}

it('hält beim Abbruch vor dem Ersetzen Datei, Auswahl und Rücknahmestapel unverändert', async () => {
  let failed = false
  const failWrite: typeof files.update = async (env, entry, mutate) => {
    await files.update(env, entry, async (text, version) => {
      const proposed = await mutate(text, version)
      expect(proposed).toContain('"generation":3')
      return undefined
    })
    return { reason: 'no-space' }
  }
  const editor = createEcsRevisions(
    {
      ...files,
      get update() {
        return failed ? failWrite : files.update
      }
    },
    environment,
    target(),
    registry
  )
  const base = await editor.edit({ expected: null, graph: start, origin: 'manual', selection: ['ab'] })
  if ('reason' in base) throw new Error(base.reason)
  const second = await editor.edit({ ...change, expected: base.expected })
  if ('reason' in second) throw new Error(second.reason)
  const prior = await readFile(location(), 'utf8')
  expect(prior).not.toContain('selection')
  expect(prior).not.toContain(JSON.stringify(environment))
  failed = true
  expect(await editor.undo(second.expected)).toEqual({ reason: 'no-space' })
  expect(await readFile(location(), 'utf8')).toBe(prior)
  expect(await editor.read()).toEqual(second)
  expect(await open().read()).toEqual({ ...second, selection: [] })
  failed = false
  expect(await editor.undo(second.expected)).toMatchObject({ selection: ['ab'], head: { graph: start } })
})

it('erkennt auch denselben Kopf nach Rücknahme und entwertet den lokalen Stapel bei fremder Bearbeitung', async () => {
  const base = await create()
  if ('reason' in base) throw new Error(base.reason)
  const editor = open()
  const b = await editor.edit({ ...change, expected: base.expected })
  if ('reason' in b) throw new Error(b.reason)
  const back = await editor.undo(b.expected)
  if ('reason' in back) throw new Error(back.reason)
  expect(await open().edit({ ...change, expected: base.expected })).toMatchObject({
    reason: 'conflict',
    current: back,
    proposed: change
  })
  const other = await open().edit({ ...change, expected: back.expected })
  if ('reason' in other) throw new Error(other.reason)
  expect(await editor.read()).toMatchObject({ selection: [] })
  expect(await editor.redo(back.expected)).toMatchObject({ reason: 'conflict' })
  expect(await editor.redo(other.expected)).toEqual({ reason: 'no-history' })
})

it('schützt eine fremde Hauptversion und behält ihren Originaltext bei einer unabhängigen Änderung', async () => {
  await create()
  const raw = ' { "id":"studio:score", "version":{"major":2,"minor":0}, "payload":{"score":2} } '
  const prior = await readFile(location(), 'utf8')
  await writeFile(location(), prior.replace(JSON.stringify(node('b', 2).raw), JSON.stringify(raw)))
  const editor = open()
  const loaded = await editor.read()
  if ('reason' in loaded) throw new Error(loaded.reason)
  const expected = loaded.expected
  expect(await editor.edit({ ...change, expected })).toEqual({ reason: 'unsupported-version' })
  expect(await editor.edit({ ...change, graph: start, expected })).toEqual({ reason: 'unsupported-version' })
  const graph = { nodes: [node('a', 4), { id: 'b', raw }], edges: [] }
  expect(await editor.edit({ ...change, graph, expected })).toMatchObject({ head: { graph } })
  expect(await open().read()).toMatchObject({ head: { graph } })
})

it('weist ungültige Gruppen, doppelte Anlage, andere Umgebung und neueres Dateischema ab', async () => {
  const editor = open()
  const invalid = { ...change, expected: null, graph: { ...next, edges: start.edges } }
  expect(await editor.edit(invalid)).toEqual({ reason: 'invalid-command' })
  expect(await editor.edit({ ...invalid, graph: { ...next, nodes: [{ id: 'a', raw: '{}' }] } })).toEqual({
    reason: 'invalid-payload'
  })
  expect(await editor.read()).toEqual({ reason: 'missing' })
  expect(
    await createEcsRevisions(
      files,
      environment,
      { ...target(), environment: absolutePath(join(environment, 'other')) },
      registry
    ).read()
  ).toEqual({ reason: 'wrong-environment' })
  await create()
  expect(await create()).toMatchObject({ reason: 'conflict' })
  const future = (await readFile(location(), 'utf8')).replace('"schema_version":1', '"schema_version":2')
  await writeFile(location(), future)
  expect(await create()).toEqual({ reason: 'invalid-format' })
  expect(await readFile(location(), 'utf8')).toBe(future)
})
