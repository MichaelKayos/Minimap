import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { rolldown } from 'rolldown'
import { describe, expect, it } from 'vitest'
import { writeBpmn } from '@src/shared/workflows/bpmn'
import { publicationFile, readWorkflowFile } from '@src/shared/workflows/file'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const box = { x: 0, y: 0, width: 40, height: 40 }
const draft: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'e', kind: 'end' }
  ],
  lanes: [],
  flows: [{ id: 's-e', sourceId: 's', targetId: 'e' }]
}
const published = { ...draft, version: 'v1' }

const digestOf = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex')
function xmlOf(definition: WorkflowDefinition): string {
  const xml = writeBpmn(definition)
  if ('reason' in xml) throw new Error(xml.reason)
  return xml.text
}
const read = (file: string, text: string) => readWorkflowFile(file, text, digestOf)

describe('Eine Workflow-Datei lesen', () => {
  it('liest einen Entwurf unter jedem Namen', () => {
    expect(read('Review.bpmn', xmlOf(draft))).toMatchObject({ file: 'Review.bpmn', definition: draft })
  })

  it('liest eine veröffentlichte Fassung unter ihrer Prüfsumme', () => {
    const text = xmlOf(published)
    const file = publicationFile(digestOf(text))
    expect(read(file, text)).toMatchObject({ file, definition: published })
  })

  // Git für Windows schreibt mit `core.autocrlf` jede Zeile mit CRLF.
  it('liest eine veröffentlichte Fassung mit CRLF genau wie die mit LF', () => {
    const prompt = 'Lies genau.\nDann antworte.'
    const nodes = published.nodes.map((node) => (node.id === 's' ? { ...node, settings: { prompt } } : node))
    const text = xmlOf({ ...published, nodes })
    const file = publicationFile(digestOf(text))
    expect(read(file, text.replaceAll('\n', '\r\n'))).toEqual(read(file, text))
    expect(read(file, text.replaceAll('\n', '\r\n').replace('Lies', 'Schreib'))).toEqual({ reason: 'integrity' })
  })

  it('liest eine Fassung, die selbst mit CRLF veröffentlicht ist', () => {
    const text = xmlOf(published).replaceAll('\n', '\r\n')
    const file = publicationFile(digestOf(text))
    expect(read(file, text)).toMatchObject({ file, definition: published })
  })

  it.each([
    ['ein falscher Name', 'alias.published.bpmn'],
    ['die Prüfsumme eines anderen Textes', publicationFile(digestOf('anders'))],
    ['ein Name wie bei einem Entwurf', 'Review.bpmn']
  ])('verweigert eine veröffentlichte Datei: %s', (_, file) => {
    expect(read(file, xmlOf(published))).toEqual({ reason: 'integrity' })
  })

  it('verweigert einen Entwurf unter dem Namen einer Fassung, auch bei passender Prüfsumme', () => {
    const text = xmlOf(draft)
    expect(read(publicationFile(digestOf(text)), text)).toEqual({ reason: 'integrity' })
  })

  it.each([
    ['xml', '<!DOCTYPE x>'],
    ['unsupported', xmlOf(draft).replace(/<(\/?)([\w:]*)endEvent/g, '<$1$2subChoreography')],
    ['invalid', xmlOf(draft).replaceAll('"review"', '"s"')]
  ])('nennt den Grund %s', (reason, text) => {
    expect(read('Review.bpmn', text)).toEqual({ reason })
  })
})

it('ein Bündel nur zum Lesen einer Datei bleibt unter 80 KB minifiziert', async () => {
  const entry = 'virtual:lesen'
  const source = join(process.cwd(), 'src/shared/workflows').replaceAll('\\', '/')
  const bundle = await rolldown({
    input: entry,
    platform: 'node',
    plugins: [
      {
        name: 'eingang',
        resolveId: (id) => (id === entry ? id : undefined),
        load: (id) =>
          id === entry
            ? `export { readWorkflowFile } from '${source}/file.ts'\nexport { readBpmn } from '${source}/bpmn/index.ts'`
            : undefined
      }
    ]
  })
  try {
    const { output } = await bundle.generate({ format: 'esm', codeSplitting: false, minify: true })
    const bytes = Buffer.byteLength(output[0].code)
    expect(bytes).toBeGreaterThan(10_000)
    expect(bytes).toBeLessThan(80_000)
  } finally {
    await bundle.close()
  }
})
