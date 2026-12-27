import { cp, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { canvasFilesOf } from '@src/main/ipc/plugins/canvas/watch'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { parseCanvas } from '@src/shared/canvas/parse'

// Das Beispiel `fixtures/whiteboards/quellen.canvas` mit echten Dateizugriffen (whiteboard-canvas/04, Kriterium 5).

let environment: AbsolutePath

beforeEach(async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-quellen-')))
  await cp(join(process.cwd(), 'fixtures/whiteboards'), folder, { recursive: true })
  environment = absolutePath(folder)
})
afterEach(() => rm(environment, { recursive: true, force: true }))

/** Je Dateiknoten des Beispiels, was die App liest; `files` steht für den Zugriff auf die Platte. */
async function previews(files: EnvironmentFiles = environmentFiles) {
  const read = parseCanvas(await readFile(join(environment, 'quellen.canvas'), 'utf8'))
  if (!read.ok) throw new Error('Beispiel nicht lesbar')
  const nodes = read.file.doc.nodes.filter((node) => node.type === 'file')
  const access = canvasFilesOf(files)
  return Object.fromEntries(
    await Promise.all(
      nodes.map(async (node) => [node.id, await access.preview(environment, entryPath(node.file ?? ''))] as const)
    )
  )
}

describe('Beispiel der Quellen: Ticket, Markdown und Bild', () => {
  it('erlaubt: jede Zieldatei liegt bei und ist lesbar', async () => {
    const { ticket, markdown, bild, ...rest } = await previews()
    expect(rest).toEqual({})
    expect(ticket).toMatchObject({ kind: 'text', text: expect.stringContaining('Quellen verknüpfen') })
    expect(markdown).toMatchObject({ kind: 'text', text: expect.stringContaining('# Notiz') })
    expect(bild).toMatchObject({ kind: 'image' })
  })

  it('fehlend: ohne die Datei gibt es sie nicht', async () => {
    for (const folder of ['docs', 'bilder', '.scratch']) await rm(join(environment, folder), { recursive: true })
    const missing = { kind: 'unavailable', reason: 'missing' }
    expect(await previews()).toEqual({ ticket: missing, markdown: missing, bild: missing })
  })

  it('verweigert: die Datei liegt da, das System lässt sie nicht lesen', async () => {
    const refused = () => Promise.resolve({ reason: 'failed' as const })
    const locked: EnvironmentFiles = { ...environmentFiles, readBytes: refused, readText: refused }
    const denied = { kind: 'unavailable', reason: 'unreadable' }
    expect(await previews(locked)).toEqual({ ticket: denied, markdown: denied, bild: denied })
  })
})
