import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createWorkflowLibrary, createWorkflowFiles } from '@src/main/workflows'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { writeBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const box = { x: 0, y: 0, width: 40, height: 40 }
const file = 'Review.bpmn'
const flow = (sourceId: string, targetId: string) => ({ id: sourceId + '-' + targetId, sourceId, targetId })
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'e', kind: 'end' }
  ],
  lanes: [],
  flows: [flow('s', 'e')]
}
const metadata = { id: 'process', targetNamespace: 'urn:projekt', isExecutable: 'false' }
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup() {
  const env = absolutePath('/projekt')
  const files = memoryFiles({ ['.minimap/workflows/' + file]: value(writeBpmn(definition, metadata)).text })
  return { library: createWorkflowLibrary(files, env), raw: createWorkflowFiles(files, env) }
}
describe('Projektbibliothek', () => {
  it('liefert Vorschauen ohne Prompt, Agenten oder weitere Konfiguration', async () => {
    const { library } = setup()
    const base = value(await library.open({ file }))
    value(
      await library.save({
        ...base,
        definition: { ...definition, nodes: definition.nodes.map((n) => ({ ...n, settings: { prompt: 'geheim' } })) }
      })
    )
    const { items } = value(await library.list())
    expect(items[0]?.preview).toEqual({
      nodes: [
        { ...box, kind: 'start' },
        { ...box, kind: 'end' }
      ],
      flows: [{ from: 0, to: 1 }]
    })
    expect(JSON.stringify(items)).not.toContain('geheim')
  })

  it('nennt den Auslöser am Start, ohne Angabe „von Hand“ (workflows/76)', async () => {
    const { library } = setup()
    const base = value(await library.open({ file }))
    expect(value(await library.list()).items[0]?.trigger).toEqual({ kind: 'manual' })
    const trigger = { kind: 'event', event: 'ticket.moved', where: { to: 'done' } }
    const nodes = definition.nodes.map((n) => (n.kind === 'start' ? { ...n, settings: { trigger } } : n))
    value(await library.save({ ...base, definition: { ...definition, nodes } }))
    expect(value(await library.list()).items[0]?.trigger).toEqual(trigger)
  })

  it('legt zu veröffentlichten Fassungen ohne Entwurf wieder einen Entwurf an, nie einen zweiten (workflows/76)', async () => {
    const { library } = setup()
    const base = value(await library.open({ file }))
    expect(await library.create({ file: 'Zwei.bpmn', definition })).toMatchObject({ reason: 'exists' })
    value(await library.publish({ ...base, version: 'v1' }))
    value(await library.remove(base))
    value(await library.create({ file: 'Zwei.bpmn', definition }))
    expect(await library.create({ file: 'Drei.bpmn', definition })).toMatchObject({ reason: 'exists' })
  })

  // Nacheinander stünde jede Datei einzeln hinter dem übrigen Lesen der App an; das Einschalten dauerte Minuten.
  it('liest seine Dateien gleichzeitig und nennt sie in fester Reihenfolge', async () => {
    const names = ['A.bpmn', 'B.bpmn', 'C.bpmn']
    const texts = names.map((name) => value(writeBpmn({ ...definition, id: name, name }, metadata)).text)
    const files = memoryFiles(Object.fromEntries(names.map((name, i) => ['.minimap/workflows/' + name, texts[i]!])))
    let release = () => {}
    const all = new Promise<void>((resolve) => (release = resolve))
    let reading = 0
    const library = createWorkflowLibrary(
      {
        ...files,
        readText: async (...input) => {
          if (++reading === names.length) release()
          await all
          return files.readText(...input)
        }
      },
      absolutePath('/projekt')
    )
    expect(value(await library.list()).items.map((item) => item.file)).toEqual(names)
  })

  it('speichert einen Entwurf mit seinen XML-Metadaten und schützt einen externen Stand', async () => {
    const { library } = setup()
    const base = value(await library.open({ file }))
    const incomplete = { ...definition, flows: [] }
    const saved = value(await library.save({ ...base, definition: incomplete }))
    expect(saved.metadata).toEqual(metadata)
    expect(await library.open({ file })).toMatchObject({ metadata, definition: incomplete })
    expect(await library.publish({ ...saved, version: 'v1' })).toMatchObject({ reason: 'invalid' })
    expect(await library.save(base)).toMatchObject({ reason: 'changed' })
    expect(await library.publish({ ...base, version: 'v1' })).toMatchObject({ reason: 'changed' })
  })
  it('erhält frühere Stände, schützt ihre Dateinamen und stellt einen eigenen Entwurf wieder her', async () => {
    const { library } = setup()
    const base = value(await library.open({ file }))
    const published = value(await library.publish({ ...base, version: 'v1' }))
    expect(await library.version({ id: 'review', version: 'v1' })).toEqual(published)
    expect(await library.publish({ ...base, version: 'v1' })).toMatchObject({ reason: 'exists' })
    expect(await library.save({ ...published, definition })).toMatchObject({ reason: 'immutable' })
    expect(await library.remove(published)).toMatchObject({ reason: 'immutable' })
    expect(await library.rename({ ...base, next: 'alias.published.bpmn' })).toMatchObject({ reason: 'immutable' })
    const archived = value(await library.archive({ ...base, archived: true }))
    expect(await library.publish({ ...archived, version: 'v2' })).toMatchObject({ reason: 'archived' })
    const restored = value(await library.restore({ ...published, next: 'Neu.bpmn', id: 'neu' }))
    expect(restored.definition.version).toBeUndefined()
    expect(restored.definition.id).toBe('neu')
    expect(await library.open(published)).toEqual(published)
    expect(value(await library.list()).items).toHaveLength(3)
  })
  it('nimmt eine veröffentlichte Fassung auch mit CRLF, wie sie ein Windows-Klon hat', async () => {
    const { library, raw } = setup()
    const base = value(await library.open({ file }))
    const published = value(await library.publish({ ...base, version: 'v1' }))
    const { text } = value(await raw.read(published.file))
    expect(text).toContain('\n')
    const { version } = value(await raw.save(published.file, text.replaceAll('\n', '\r\n'), published.revision))
    const cloned = { ...published, revision: version }
    expect(await library.open(published)).toEqual(cloned)
    expect(await library.version({ id: 'review', version: 'v1' })).toEqual(cloned)
    expect(value(await library.list()).problems).toEqual([])
  })
  it('verweigert geänderte Veröffentlichungen auch unter derselben Versionsnummer', async () => {
    const { library, raw } = setup()
    const base = value(await library.open({ file }))
    const published = value(await library.publish({ ...base, version: 'v1' }))
    await raw.save(
      published.file,
      value(writeBpmn({ ...published.definition, name: 'Extern' })).text,
      published.revision
    )
    expect(await library.open(published)).toMatchObject({ reason: 'integrity' })
    expect(value(await library.list()).problems).toContainEqual({ entry: published.file, reason: 'integrity' })
    expect(await library.version({ id: 'review', version: 'v1' })).toHaveProperty('reason')
  })
  it('verweigert zwei unterschiedliche Fassungen derselben Kennung und Versionsnummer', async () => {
    const { library, raw } = setup()
    const base = value(await library.open({ file }))
    const published = value(await library.publish({ ...base, version: 'v1' }))
    const other = value(writeBpmn({ ...published.definition, name: 'Andere Fassung' }))
    const next = environmentFiles.hash.sha256OfText(other.text) + '.published.bpmn'
    value(await raw.create(next, other.text))
    expect(await library.version({ id: 'review', version: 'v1' })).toMatchObject({ reason: 'binding' })
    expect(await library.open(published)).toMatchObject({ reason: 'binding' })
    expect(await library.open({ file: next })).toMatchObject({ reason: 'binding' })
  })

  it('bindet Aufrufe an die geprüfte Fassung und sperrt bei späterer Änderung', async () => {
    const { library, raw } = setup()
    const sub = value(await library.open({ file }))
    const caller: WorkflowDefinition = {
      ...definition,
      id: 'caller',
      nodes: [
        ...definition.nodes,
        { ...box, id: 'call', kind: 'call', calledWorkflowId: 'review', calledVersion: 'v1' }
      ],
      flows: [flow('s', 'call'), flow('call', 'e')]
    }
    const draft = value(await library.create({ file: 'Aufruf.bpmn', definition: caller }))
    expect(await library.publish({ ...draft, version: 'v2' })).toMatchObject({ reason: 'binding' })
    const pinned = value(await library.publish({ ...sub, version: 'v1' }))
    const result = value(await library.publish({ ...draft, version: 'v2' }))
    expect(await library.remove(sub)).toMatchObject({ reason: 'referenced' })
    expect(await library.version({ id: 'caller', version: 'v2' })).toEqual(result)
    await raw.save(pinned.file, 'extern', pinned.revision)
    expect(await library.version({ id: 'caller', version: 'v2' })).toHaveProperty('reason')
  })
  it(
    'kopiert und benennt mit Kollisionsschutz um, löscht nur unveränderte Entwürfe',
    { timeout: 30000 },
    async ({ onTestFinished }) => {
      const temp = await mkdtemp(join(tmpdir(), 'minimap-workflow-library-'))
      onTestFinished(() => rm(temp, { recursive: true, force: true }))
      const library = createWorkflowLibrary(environmentFiles, absolutePath(await realpath(temp)))
      const draft = value(await library.create({ file, definition }))
      const copy = value(await library.copy({ ...draft, next: 'Kopie.bpmn', id: 'kopie' }))
      expect(await library.rename({ ...draft, next: copy.file })).toMatchObject({ reason: 'exists' })
      const changed = value(await library.rename({ ...copy, next: 'Neu.bpmn' }))
      expect(await library.remove({ ...changed, revision: 'alt' })).toMatchObject({ reason: 'changed' })
      expect(await library.remove(changed)).toEqual({ removed: true })
      expect(value(await library.list()).items).toHaveLength(1)
    }
  )
})
