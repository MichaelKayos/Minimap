import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowFiles } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { buildTree } from '@tests/files/tree'

const project = absolutePath('/projekt')
const base = '.minimap/workflows'
const from = 'Start.bpmn'
const to = 'Freigabe.bpmn'
const source = base + '/' + from
const target = base + '/' + to
const xml = '<definitions/>'

function setup(extra: Record<string, string> = {}, readOnly: string[] = []) {
  const files = memoryFiles({ [source]: xml, ...extra }, readOnly)
  const store = createWorkflowFiles(files, project)
  return { files, store, version: files.hash.sha256OfText(xml) }
}

describe('Projektdateien für Workflows', () => {
  it('öffnet eine leere Bibliothek ohne Verzeichnisse anzulegen', async () => {
    const files = memoryFiles({})
    const store = createWorkflowFiles(files, project)
    expect(await store.list()).toEqual([])
    expect(await store.read(from)).toEqual({ reason: 'missing' })
    expect(files.contents().size).toBe(0)
  })

  it('liest nur unmittelbare BPMN-Dateien der gewählten Umgebung mit ihrem Stand', async () => {
    const { files, store, version } = setup({ [source + '.tmp']: '', [base + '/ordner.bpmn/' + to]: '', [to]: '' })
    const read = vi.spyOn(files, 'readText')
    expect(await store.list()).toEqual([from])
    expect(await store.read(from)).toEqual({ text: xml, version })
    expect(read).toHaveBeenCalledWith(project, source)
    expect(await store.read('ordner.bpmn')).toEqual({ reason: 'not-a-file' })
  })

  it.each([
    '../aus.bpmn',
    'a/b.bpmn',
    '..\\a.bpmn',
    '/a.bpmn',
    'C:a.bpmn',
    'con.bpmn',
    'a.xml',
    '.bpmn',
    'a:strom.bpmn'
  ])('weist den Namen %s vor dem Zugriff ab', async (name) => {
    const { files, store, version } = setup()
    const kind = vi.spyOn(files, 'kind')
    const outside = { reason: 'outside' }
    expect(await store.read(name)).toEqual(outside)
    expect(await store.create(name, xml)).toEqual(outside)
    expect(await store.save(name, xml, version)).toEqual(outside)
    expect(await store.rename(from, name, version)).toEqual(outside)
    expect(await store.rename(name, to, version)).toEqual(outside)
    expect(kind).not.toHaveBeenCalled()
  })

  it.each(['.minimap', base, source])('weist einen Verweis bei %s auch bei einem Ziel im Projekt ab', async (link) => {
    const { files, store, version } = setup()
    const kind = files.kind
    files.kind = async (env, path, options) =>
      path === link && options?.follow === false ? 'link' : kind(env, path, options)
    const outside = { reason: 'outside' }
    expect(await store.read(from)).toEqual(outside)
    expect(await store.save(from, 'neu', version)).toEqual(outside)
    expect(await store.create(from, xml)).toEqual(outside)
    expect(await store.rename(from, to, version)).toEqual(outside)
    if (link !== source) expect(await store.list()).toEqual(outside)
  })

  it('bewahrt vorhandene Ziele und verweigert veraltete Änderungen', async () => {
    const { store, version } = setup({ [target]: 'fremd' })
    expect(await store.create(to, xml)).toEqual({ reason: 'exists' })
    expect(await store.rename(from, to, version)).toEqual({ reason: 'exists' })
    expect(await store.save(from, 'neu', version)).toMatchObject({ text: 'neu' })
    expect(await store.save(from, 'alt', version)).toEqual({ reason: 'changed' })
    expect(await store.rename(from, 'neu.bpmn', version)).toEqual({ reason: 'changed' })
    expect(await store.read(from)).toMatchObject({ text: 'neu' })
    expect(await store.read(to)).toMatchObject({ text: 'fremd' })
  })

  it('meldet fehlende Schreibrechte beim ersten Anlegen und erstellt keine Datei', async () => {
    const files = memoryFiles({})
    files.makeFolder = async () => ({ reason: 'denied' })
    const store = createWorkflowFiles(files, project)
    expect(await store.create(from, xml)).toEqual({ reason: 'denied' })
    expect(await store.save(from, xml, 'veraltet')).toEqual({ reason: 'changed' })
    expect(files.contents().size).toBe(0)
  })

  it('verweigert Texte, die der Dateiport nicht wieder lesen könnte', async () => {
    const { store, version } = setup()
    expect(await store.create(to, 'a\0b')).toEqual({ reason: 'not-text' })
    expect(await store.save(from, 'ä'.repeat(500001), version)).toEqual({ reason: 'too-large' })
    expect(await store.read(from)).toEqual({ text: xml, version })
  })

  it('erhält die Quelle, wenn das neue Ziel vor dem Entfernen ersetzt wird', async () => {
    const { files, store, version } = setup()
    const write = files.writeText
    files.writeText = async (env, path, text, expectation) => {
      const result = await write(env, path, text, expectation)
      await write(env, path, 'extern', 'any')
      return result
    }
    expect(await store.rename(from, to, version)).toEqual({ reason: 'changed', created: to })
    expect(await store.read(from)).toEqual({ text: xml, version })
    expect(await store.read(to)).toMatchObject({ text: 'extern' })
  })

  it('respektiert den Schreibschutz auch beim Umbenennen', async () => {
    const { store, version } = setup({}, [source])
    expect(await store.save(from, 'neu', version)).toEqual({ reason: 'read-only' })
    expect(await store.rename(from, to, version)).toEqual({ reason: 'read-only' })
    expect(await store.list()).toEqual([from])
  })

  it('meldet die Kopie und erhält die Änderung an der Quelle, wenn das Entfernen scheitert', async () => {
    const { store, files, version } = setup()
    files.remove = async (env, path, options) => {
      expect(options).toEqual({ expect: { version } })
      await files.update(env, path, () => 'extern')
      return { reason: 'changed' }
    }
    expect(await store.rename(from, to, version)).toEqual({ reason: 'changed', created: to })
    expect(await store.read(from)).toMatchObject({ text: 'extern' })
    expect(await store.read(to)).toEqual({ text: xml, version })
  })

  it('legt die Verzeichnisse beim ersten Anlegen an und benennt die Datei auf der Platte um', async ({
    onTestFinished
  }) => {
    const folder = await mkdtemp(join(tmpdir(), 'minimap-workflows-'))
    onTestFinished(() => rm(folder, { recursive: true, force: true }))
    const store = createWorkflowFiles(environmentFiles, absolutePath(await realpath(folder)))
    const version = environmentFiles.hash.sha256OfText(xml)
    expect(await store.create(from, xml)).toMatchObject({ version })
    expect(await store.rename(from, to, version)).toMatchObject({ version })
    await buildTree(folder, [{ kind: 'link', path: base + '/Link.bpmn', to: '.minimap' }])
    expect(await store.list()).toEqual([to])
    expect(await store.read(to)).toEqual({ text: xml, version })
  })
})
