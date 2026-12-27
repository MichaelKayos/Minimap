// Ticket 10: Stand und Wahl der Aktivierung gelten nur für die Umgebung des Fensters, geprüft am Vertrag.
// Ticket 35: Netzaufrufe zeigt und entscheidet nur das Fenster der Umgebung der Frage.
import { describe, expect, it, vi } from 'vitest'
import { createInteractionSettings, interactionAccessOf } from '@src/main/interaction-mcp'
import { routeInteractionAccess } from '@src/main/ipc/routes/interaction-access'
import type { WindowConnection } from '@src/main/ports/connection'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { interactionAccess } from '@src/shared/contract/interaction-access'
import { routeHarness } from '@tests/support/route-harness'
import { memoryAppData } from '@tests/fakes/app-data'
import { createFileGrants, createNetworkGrants, type FileGrants, type NetworkGrants } from '@src/main/interaction-frame'
import type { Interaction } from '@src/shared/interactions/interaction'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'
import { fakePage } from '@tests/fakes/connection'
import { fakeNetworkTransport } from '@tests/fakes/network-transport'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const here = fakePage(1)
const elsewhere = fakePage(2)
const empty = fakePage(3)

function setup(interactions: Record<string, Interaction> = {}, fileGrants?: FileGrants, networkGrants?: NetworkGrants) {
  const { appData, files } = memoryAppData()
  const settings = createInteractionSettings(
    interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings,
    () => false
  )
  const changed = vi.fn()
  const access = interactionAccessOf(settings, { available: true, globalDefault: () => false, changed })
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders' }
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionAccess(router, {
      access,
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = paths[sender.id]
          return path ? { path: absolutePath(path), id: String(sender.id) } : undefined
        }
      } as never,
      fileGrants,
      networkGrants,
      interactionOf: (id) => interactions[id],
      worktrees: { rootsOf: (path) => (path === '/projekt' ? ['/wt/projekt-a'] : []) },
      platform: { id: 'linux' }
    })
  )
  return { route, files, changed }
}

describe('Routen der Aktivierung', () => {
  it('wählt für die Umgebung des Fensters, ein anderes Fenster sieht seine eigene', async () => {
    const { route, files, changed } = setup()
    expect(await route.call(interactionAccess.choose, { choice: 'on' }, here)).toMatchObject({
      choice: 'on',
      active: true
    })
    expect(await route.call(interactionAccess.state, undefined, elsewhere)).toMatchObject({
      choice: 'default',
      active: false
    })
    expect(files.get(APP_FILES.interactionSettings)).toEqual({ '/projekt': { enabled: true } })
    expect(changed).toHaveBeenCalledOnce()
  })

  it('ohne Umgebung im Fenster `no-environment`, ohne zu speichern', async () => {
    const { route, files } = setup()
    expect(await route.call(interactionAccess.state, undefined, empty)).toEqual({ reason: 'no-environment' })
    expect(await route.call(interactionAccess.choose, { choice: 'on' }, empty)).toEqual({ reason: 'no-environment' })
    expect(files.has(APP_FILES.interactionSettings)).toBe(false)
  })
})

describe('Routen der Dateikopien', () => {
  const page = {
    requestKey: 'seite',
    content: {
      type: 'custom',
      package: 'fragen',
      question: {
        id: 'wahl',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      },
      files: [{ id: 'plan', path: 'docs/plan.json', purpose: 'Plan zeigen' }]
    }
  }
  const grants = () =>
    createFileGrants({
      locate: async () => '/wt/projekt-a/docs/plan.json#1:1',
      copy: async () => ({ root: '/kopien' })
    })
  const inWorktree = { ...opened(page, 'i1'), owner: { ...owner, environmentId: '/wt/projekt-a' } }

  it('zeigt und entscheidet nur für eine Frage der eigenen Umgebung, auch aus ihrem Worktree', async () => {
    const { route } = setup({ i1: inWorktree }, grants())
    expect(await route.call(interactionAccess.files, { interactionId: 'i1' }, here)).toMatchObject([
      { id: 'plan', decision: 'ask', target: 'ok' }
    ])
    const decide = { interactionId: 'i1', version: 1, fileId: 'plan', choice: 'once' } as const
    expect(await route.call(interactionAccess.decideFile, decide, elsewhere)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionAccess.decideFile, decide, here)).toMatchObject([{ decision: 'once' }])
    expect(await route.call(interactionAccess.files, { interactionId: 'i1' }, elsewhere)).toEqual({
      reason: 'unauthorized'
    })
    expect(await route.call(interactionAccess.files, { interactionId: 'fehlt' }, here)).toEqual({
      reason: 'unauthorized'
    })
  })

  it('ohne Kopien in diesem Build `unavailable`', async () => {
    const { route } = setup({ i1: inWorktree })
    expect(await route.call(interactionAccess.files, { interactionId: 'i1' }, here)).toEqual({ reason: 'unavailable' })
  })
})

describe('Routen der Netzaufrufe', () => {
  const stand = { id: 'stand', purpose: 'Stand zeigen', method: 'GET', url: 'https://api.example.com/stand' }
  const page = {
    requestKey: 'netz',
    content: {
      type: 'custom',
      package: 'fragen',
      question: {
        id: 'wahl',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      },
      network: [stand]
    }
  }
  const asked = opened(page, 'i2')
  const inProject = { ...asked, owner: { ...owner, environmentId: '/projekt' } }

  it('zeigt Zweck, Methode und Ziel und entscheidet nur für eine Frage der eigenen Umgebung', async () => {
    const { route } = setup({ i2: inProject }, undefined, createNetworkGrants(fakeNetworkTransport().transport))
    expect(await route.call(interactionAccess.network, { interactionId: 'i2' }, here)).toEqual([
      { ...stand, decision: 'ask' }
    ])
    const decide = { interactionId: 'i2', version: 1, requestId: 'stand', choice: 'interaction' } as const
    expect(await route.call(interactionAccess.decideNetwork, decide, elsewhere)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionAccess.decideNetwork, decide, here)).toMatchObject([{ decision: 'interaction' }])
    expect(await route.call(interactionAccess.network, { interactionId: 'i2' }, elsewhere)).toEqual({
      reason: 'unauthorized'
    })
  })

  it('ohne Transport in diesem Build `unavailable`', async () => {
    const { route } = setup({ i2: inProject })
    expect(await route.call(interactionAccess.network, { interactionId: 'i2' }, here)).toEqual({
      reason: 'unavailable'
    })
  })
})
