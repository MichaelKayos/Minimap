/**
 * Die Route der Einrichtung im Projekt (mcp-server/08): die Umgebung ist die des Fensters, ohne sie
 * `folder-not-open`, und nichts wird geschrieben. Nur Fenster dürfen fragen.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { mcpProject as contract } from '@src/shared/contract/mcp-project'
import { routeMcpProject } from '@src/main/ipc/routes/mcp-project'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'

function setup(open: boolean) {
  const files = memoryFiles({})
  const environment = { path: absolutePath('/projekt'), name: 'projekt' }
  const route = routeHarness((router) =>
    routeMcpProject(router, {
      files,
      registry: { environmentOf: () => (open ? environment : null) },
      port: () => 47615
    })
  )
  return { files, route, page: fakePage(1) }
}

describe('Route der Einrichtung im Projekt', () => {
  it('ohne offenen Ordner: folder-not-open beim Lesen und beim Schreiben, nichts geschrieben', async () => {
    const { route, page, files } = setup(false)
    expect(await route.call(contract.status, undefined, page)).toEqual({ reason: 'folder-not-open' })
    const command = { file: '.mcp.json', action: 'set-up', version: 'v', replace: false } as const
    expect(await route.call(contract.apply, command, page)).toEqual({ reason: 'folder-not-open' })
    expect(files.contents().size).toBe(0)
  })

  it('mit offenem Ordner: Stand in der Form des Vertrags, Einrichten schreibt .mcp.json', async () => {
    const { route, page, files } = setup(true)
    const status = await route.call(contract.status, undefined, page)
    const shown = 'files' in status ? status.files : []
    expect(shown[0]).toMatchObject({ file: '.mcp.json', state: 'ready', exists: false })
    const version = shown[0]?.state === 'ready' ? shown[0].version : ''
    const command = { file: '.mcp.json', action: 'set-up', version, replace: false } as const
    expect(await route.call(contract.apply, command, page)).toEqual({ ok: true })
    expect(files.contents().has('.mcp.json')).toBe(true)
  })

  it('nur Fenster; der Stand liest nur', () => {
    expect(contract.status.clients).toEqual(['window'])
    expect(contract.apply.clients).toEqual(['window'])
    expect(contract.status.reads).toBe(true)
    expect(contract.apply.reads).toBe(false)
  })
})
