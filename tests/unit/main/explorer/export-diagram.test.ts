import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { AbsolutePath } from '@src/shared/brands'
import { absolutePath, entryPath } from '@src/shared/brands'
import { exportDiagram } from '@src/main/explorer/export-diagram'
import { staticSvg } from '@src/shared/diagram-file'

let root: AbsolutePath
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-diagram-'))))
  await mkdir(join(root, 'docs'))
  await writeFile(join(root, 'docs', 'Plan.md'), '# Plan')
})
afterEach(() => rm(root, { recursive: true, force: true }))
const path = entryPath('docs/Plan.md')
const parts = [
  { tag: 'svg', attributes: { width: '300', height: '100' } },
  { tag: 'text', attributes: { x: '3', y: '10' } },
  '<Text>',
  null,
  null
]

describe('Diagrammdateien', () => {
  it('maskiert Inhalte, lässt nur passive SVG-Elemente zu und überschreibt niemals', async () => {
    const request = { path, name: 'Ablauf', format: 'svg' as const, parts }
    expect(await exportDiagram(files, root, request)).toEqual({ path: 'docs/Ablauf.svg' })
    expect(await files.readText(root, entryPath('docs/Ablauf.svg'))).toMatchObject({
      text: expect.stringContaining('&lt;Text&gt;')
    })
    expect(await exportDiagram(files, root, request)).toEqual({ reason: 'exists' })
    expect(await exportDiagram(files, root, { ...request, name: '../fremd' })).toEqual({ reason: 'invalid' })
  })
  it('verwirft fremde Adressen, aktive Attribute und kaputte Strukturen', () => {
    expect(staticSvg([{ tag: 'svg', attributes: { onload: 'alert(1)' } }, null])).toBeUndefined()
    expect(staticSvg([{ tag: 'svg', attributes: { fill: 'url(https://example.org)' } }, null])).toBeUndefined()
    expect(staticSvg([{ tag: 'svg', attributes: {} }, { tag: 'script', attributes: {} }, null, null])).toBeUndefined()
    expect(staticSvg(parts.slice(0, -1))).toBeUndefined()
  })
  it('schreibt nur PNG mit passender Signatur', async () => {
    const request = {
      path,
      name: 'Bild',
      format: 'png' as const,
      data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    }
    expect(await exportDiagram(files, root, request)).toEqual({ path: 'docs/Bild.png' })
    expect(await exportDiagram(files, root, { ...request, data: new Uint8Array([1]) })).toEqual({ reason: 'invalid' })
  })
})
