import { copyMarkingDraft, readMarkingDraft, moveMarkingRow } from '@src/shared/studio/marking-draft'
import { APP_FILES } from '@src/main/ports/app-data'
import { mkdir, readFile, writeFile, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { memoryAppData } from '@tests/fakes/app-data'
import { activeMarking, productModel } from '@src/main/studio/product-model'
import { absolutePath } from '@src/shared/brands'
import { markingDecision, THRESHOLDS } from '@src/shared/studio/marking-rule'
import { emptyModel, type ProductCommand } from '@src/shared/studio/product-model'

async function open() {
  const root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'studio-model-'))))
  onTestFinished(() => rm(root, { recursive: true, force: true }))
  const { appData } = memoryAppData()
  const profile = () => jsonStudio(appData)
  const run = (command: ProductCommand) => productModel(files, profile(), root)(JSON.stringify(command))
  const decide = (env = root) => markingDecision(95, 64, true, profile().activeRule(env)?.gap ?? THRESHOLDS.gap)
  return { root, run, decide, profile, appData }
}

it('wendet genau die geprüfte Kopie pro Umgebung an und behält sie beim Zurücksetzen', async () => {
  const { run, decide, root, profile } = await open()
  expect(await activeMarking(files, profile(), root)).toBeUndefined()
  expect(decide()).toBe('attached')
  const model = { ...emptyModel(), copy: { major: 1, base: 30, gap: 32 } }
  const save = await run({ action: 'save', origin: 'copy', expected: null, model })
  if ('reason' in save || !save.expected) throw Error('Kopie fehlt')
  expect(decide()).toBe('attached')
  expect(await run({ action: 'activate', expected: save.expected })).toMatchObject({ active: { gap: 32, revision: 1 } })
  expect(decide()).toBe('ambiguous')
  expect(await activeMarking(files, profile(), root)).toBe(32)
  expect(await activeMarking(files, profile(), absolutePath('/anders'))).toBeUndefined()
  expect(decide(absolutePath('/anders'))).toBe('attached')
  expect(await run({ action: 'load' })).toEqual({ ...save, active: { gap: 32, revision: 1 } })
  expect(await run({ action: 'reset' })).toEqual(save)
  expect(await activeMarking(files, profile(), root)).toBeUndefined()
  expect(decide()).toBe('attached')
})

it('lässt nur einen Vorschlag derselben Basis zu und lehnt eine veraltete Aktivierung ab', async () => {
  const { run, decide } = await open()
  const model = { ...emptyModel(), copy: { major: 1, base: 30, gap: 32 } }
  const first = await run({ action: 'save', origin: 'manual', expected: null, model })
  if ('reason' in first || !first.expected) throw Error('Fassung fehlt')
  const expected = first.expected
  const edit = (idea: string) => run({ action: 'save', expected, model: { ...model, idea }, origin: 'proposal' })
  const results = await Promise.all([edit('a'), edit('b')])
  expect(results.filter((x) => 'reason' in x)).toEqual([{ reason: 'conflict' }])
  expect(await run({ action: 'activate', expected })).toEqual({ reason: 'conflict' })
  expect(decide()).toBe('attached')
})

it('verwirft fremde Objektdaten und aktiviert keine unbekannte Hauptversion', async () => {
  const { run, decide } = await open()
  expect(
    await run({ action: 'save', origin: 'manual', expected: null, model: { ...emptyModel(), objects: '{}' } })
  ).toEqual({ reason: 'invalid' })
  const saved = await run({
    action: 'save',
    origin: 'copy',
    expected: null,
    model: { ...emptyModel(), copy: { major: 2, base: 30, gap: 32 } }
  })
  if ('reason' in saved || !saved.expected) throw Error('Fassung fehlt')
  expect(await run({ action: 'activate', expected: saved.expected })).toEqual({ reason: 'incompatible' })
  expect(decide()).toBe('attached')
})

it('bindet die Auswahl an den Tabelleninhalt und aktiviert nie eine unbekannte Fassung', async () => {
  const { root, run, profile, appData } = await open()
  const model = { ...emptyModel(), copy: { major: 1, base: 30, gap: 32 } }
  const save = await run({ action: 'save', origin: 'copy', expected: null, model })
  if ('reason' in save || !save.expected) throw Error('Kopie fehlt')
  const activate = () => run({ action: 'activate', expected: save.expected! })
  await activate()
  const stored = profile().activeRule(root)
  expect(stored?.definition).toMatch(/^[a-f0-9]{64}$/)
  const choice = { revision: 1, gap: 32 }
  for (const replacement of [
    { version: 2, ...choice, definition: '0'.repeat(64) },
    { version: 2, ...choice },
    { version: 3, ...choice }
  ]) {
    appData.setKey(APP_FILES.studioRules, root, replacement)
    expect(await activeMarking(files, profile(), root)).toBeUndefined()
    expect(await run({ action: 'load' })).toMatchObject({ active: null, model })
  }
  appData.setKey(APP_FILES.studioRules, root, { version: 1, ...choice })
  expect(await activeMarking(files, profile(), root)).toBe(32)
  expect(profile().activeRule(root)).toEqual(choice)
  expect(await activate()).toMatchObject({ active: choice })
  expect(profile().activeRule(root)).toEqual(stored)
})

it('liest den Altstand bytegleich und erhält fremde Komponenten beim expliziten Speichern und Wiederherstellen', async () => {
  const { root, run } = await open()
  const dir = join(root, '.minimap', 'studio', 'ecs')
  await mkdir(dir, { recursive: true })
  const file = join(dir, files.hash.sha256OfText(JSON.stringify(['studio:model', 'product'])) + '.json')
  const original = { ...emptyModel(), idea: 'Original' }
  const revision = (number: number, document: unknown) => {
    const raw = JSON.stringify({
      id: 'studio:model',
      version: { major: 1, minor: 0 },
      payload: { document: JSON.stringify(document) }
    })
    return {
      revision: number,
      parent: number === 1 ? null : 1,
      origin: 'manual',
      graph: { nodes: [{ id: 'product', raw }], edges: [] }
    }
  }
  const first = revision(1, original)
  const history = { type: 'studio:model', id: 'product', schema_version: 1, generation: 1, head: 1, revisions: [first] }
  const before = JSON.stringify(history, null, 2)
  await writeFile(file, before)
  const loaded = await run({ action: 'load' })
  expect(loaded).toMatchObject({ model: original })
  expect(await readFile(file, 'utf8')).toBe(before)
  if ('reason' in loaded) throw Error('Altstand fehlt')
  const model = { ...original, idea: 'Neu' }
  await run({ action: 'save', expected: loaded.expected, origin: 'manual', model })
  const stored = JSON.parse(await readFile(file, 'utf8'))
  expect(stored.revisions[0]).toEqual(first)
  const document = JSON.parse(JSON.parse(stored.revisions[1].graph.nodes[0].raw).payload.document)
  expect(document).toMatchObject({ format: 2, definitions: [{ kind: 'idea', value: 'Neu' }] })
  const unknown = { id: 'foreign', version: 4, kind: 'plugin', value: { name: 'Fremd' } }
  document.definitions.push(unknown)
  stored.revisions[1] = revision(2, document)
  await writeFile(file, JSON.stringify(stored))
  const current = await run({ action: 'load' })
  if ('reason' in current) throw Error('Neue Fassung fehlt')
  const restore = await run({ action: 'save', expected: current.expected, origin: 'manual', model: original })
  expect(restore).toMatchObject({ model: original, expected: { revision: 3 } })
  const final = JSON.parse(await readFile(file, 'utf8'))
  expect(final.revisions.slice(0, 2)).toEqual(stored.revisions)
  expect(JSON.parse(JSON.parse(final.revisions[2].graph.nodes[0].raw).payload.document).definitions).toContainEqual(
    unknown
  )
})

it('erhält die Reihenfolge im Entwurf beim erneuten Öffnen ohne aktivierbare Auswahl', async () => {
  const { run, root, profile } = await open()
  const template = readMarkingDraft(copyMarkingDraft(32))
  if (!template) throw Error('Vorlage fehlt')
  const moved = moveMarkingRow(template, 'attached', 1)
  if (!moved) throw Error('Entwurf fehlt')
  const model = { ...emptyModel(), decisionDraft: JSON.stringify(moved) }
  const saved = await run({ action: 'save', origin: 'copy', expected: null, model })
  if ('reason' in saved || !saved.expected) throw Error('Speichern fehlgeschlagen')
  const loaded = await run({ action: 'load' })
  if ('reason' in loaded || !loaded.model.decisionDraft) throw Error('Entwurf fehlt')
  const draft = readMarkingDraft(loaded.model.decisionDraft)
  expect(draft?.table.rows.map((row) => row.id)).toEqual(['missing', 'ambiguous', 'attached'])
  expect(draft?.table.fallback).toEqual(template.table.fallback)
  expect(await run({ action: 'activate', expected: saved.expected })).toEqual({ reason: 'incompatible' })
  expect(await activeMarking(files, profile(), root)).toBeUndefined()
  expect(
    await run({ action: 'save', origin: 'manual', expected: saved.expected, model: { ...model, decisionDraft: '{}' } })
  ).toEqual({ reason: 'invalid' })
  expect(await run({ action: 'load' })).toEqual(loaded)
})
