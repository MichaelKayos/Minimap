import { mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library/routes'
import type { Connection } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { whiteboardLibrary } from '@src/shared/contract/whiteboard-library'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

// Übertragen über den Vertrag (whiteboards/07): Projekt ist die Umgebung des Fensters, Persönlich das Profil.
let directory: string
let project: AbsolutePath
const page = fakePage(1)

function route() {
  const folder = join(directory, 'profil')
  mkdirSync(folder, { recursive: true })
  const appData = createAppData((file) => join(folder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  const harness = routeHarness<Connection>((router) =>
    routeWhiteboardLibrary(router, {
      files: environmentFiles,
      stored: jsonWhiteboards(appData),
      appFiles: { file: (...parts) => absolutePath(join(folder, ...parts)) },
      registry: { environmentOf: () => ({ path: project }) as never },
      watch: { show: vi.fn(), watchFiles: vi.fn() } as never,
      saved: vi.fn()
    })
  )
  return { folder, harness }
}

const text = `${JSON.stringify({ nodes: [{ id: 'n', type: 'text', text: 'Hallo', x: 0, y: 0, width: 9, height: 9 }], edges: [] })}\n`

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-route-transfer-')))
  project = absolutePath(join(directory, 'projekt'))
  await mkdir(join(project, 'docs'), { recursive: true })
  await writeFile(join(project, 'docs', 'plan.canvas'), text)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Route whiteboards.transfer', () => {
  it('verschiebt ein Projektboard nach der Vorschau ins Profil', async () => {
    const { folder, harness } = route()
    const source = { from: 'project', path: 'docs/plan.canvas', to: 'personal' } as const

    const preview = await harness.call(whiteboardLibrary.transferPreview, source, page)
    expect(preview).toMatchObject({ ok: true, replaced: [] })
    if (!('ok' in preview)) return
    const result = await harness.call(
      whiteboardLibrary.transfer,
      { ...source, name: 'Plan', id: 'docs/plan.canvas', hash: preview.hash, move: true },
      page
    )

    expect(result).toEqual({
      ok: true,
      board: { id: 'Plan.canvas', path: 'Plan.canvas', name: 'Plan', archived: false },
      source: 'removed'
    })
    expect(await readFile(join(folder, 'whiteboards', 'Plan.canvas'), 'utf8')).toBe(text)
    const library = await harness.call(whiteboardLibrary.library, { scope: 'project' }, page)
    expect(library.boards).toEqual([])
  })
})
