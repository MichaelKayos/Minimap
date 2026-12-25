import { describe, expect, it, vi } from 'vitest'
import { routeWhiteboards } from '@src/main/ipc/routes/whiteboards'
import type { WhiteboardFiles } from '@src/main/whiteboards'
import { whiteboards as contract } from '@src/shared/contract/whiteboards'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const file = { path: 'Whiteboards/Skizze.canvas', name: 'Skizze', version: 'v1' }
const save = { target: { kind: 'new' as const, name: 'Skizze' }, board: { strokes: [], notes: [] } }

function routes(environment?: { name: string; path: string }) {
  const files = {
    list: vi.fn(async () => ({ files: [], unreadable: [] })),
    listProject: vi.fn(async () => ({ files: [], unreadable: [] })),
    open: vi.fn(async () => ({ reason: 'gone' as const })),
    save: vi.fn(async () => file)
  }
  const registry = { environmentOf: () => environment }
  const { call } = routeHarness((router) =>
    routeWhiteboards(router, { whiteboards: files as unknown as WhiteboardFiles, registry: registry as never })
  )
  return { files, call }
}

describe('Routen der Whiteboards (app-whiteboards/05)', () => {
  it('ein Fenster ohne Ordner bekommt `folder-not-open`, und nichts wird gelesen oder geschrieben', async () => {
    const { files, call } = routes()
    const notOpen = { reason: 'folder-not-open' }
    expect(await call(contract.list, undefined, fakePage(1))).toEqual(notOpen)
    expect(await call(contract.listProject, undefined, fakePage(1))).toEqual(notOpen)
    expect(await call(contract.open, { path: file.path }, fakePage(1))).toEqual(notOpen)
    expect(await call(contract.save, save, fakePage(1))).toEqual(notOpen)
    for (const one of Object.values(files)) expect(one).not.toHaveBeenCalled()
  })

  it('sonst gilt die Umgebung des Fensters, das fragt', async () => {
    const { files, call } = routes({ name: 'Nordlicht', path: '/p/Nordlicht' })
    expect(await call(contract.save, save, fakePage(1))).toEqual(file)
    expect(files.save).toHaveBeenCalledWith('/p/Nordlicht', save)
  })
})
