import { describe, expect, it, vi } from 'vitest'
import { routeAutopilot } from '@src/main/ipc/routes/autopilot'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { unknownState, type AutopilotMemory } from '@src/shared/autopilot/watch'
import { absolutePath } from '@src/shared/brands'
import { autopilot as contract } from '@src/shared/contract/autopilot'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

/** Das leere Gedächtnis des Wächters. */
const EMPTY_MEMORY: AutopilotMemory = { streak: 0, failures: [] }

const ENV = absolutePath('/repo')
const window = fakePage(1)
const start = fakePage(2)

function harness() {
  const autopilot = {
    configOf: vi.fn(() => ({ ...DEFAULT_AUTOPILOT, on: true })),
    saveConfig: vi.fn(),
    stateOf: vi.fn(() => ({
      ...unknownState(DEFAULT_AUTOPILOT, EMPTY_MEMORY, new Set()),
      runs: [
        {
          ticket: '.scratch/f/issues/02-t.md',
          title: 'T02',
          sessionId: sid('s-02'),
          start: 1,
          end: 2,
          result: 'in-review' as const
        }
      ],
      stuck: [
        {
          ticket: '.scratch/f/issues/01-t.md',
          failed: { ticket: '.scratch/f/issues/01-t.md', reason: 'prepare-failed' as const, at: 1, output: 'npm ci' }
        }
      ]
    })),
    retry: vi.fn(async () => ({ sessionId: sid('neu') })),
    resume: vi.fn(),
    dialog: vi.fn()
  }
  const registry = {
    environmentOf: (page: Pick<Page, 'id'>) => (page.id === windowConnectionId(1) ? { path: ENV, name: 'repo' } : null)
  }
  const route = routeHarness<Page>((router) => routeAutopilot(router, autopilot, registry))
  return { autopilot, route }
}

describe('Vertrag des Autopilots für den Ordner des Fensters', () => {
  it('liest und speichert die Konfiguration des Ordners', async () => {
    const { autopilot, route } = harness()
    expect(await route.call(contract.config, undefined, window)).toMatchObject({ on: true })
    const config = { ...DEFAULT_AUTOPILOT, concurrency: 3, permissionMode: 'plan' as const }
    await route.call(contract.saveConfig, config, window)
    expect(autopilot.saveConfig).toHaveBeenCalledWith(ENV, config)
  })

  it('lehnt mehr als 4 Sessions zugleich und „Alles erlauben“ ab', async () => {
    const { autopilot, route } = harness()
    await expect(route.call(contract.saveConfig, { ...DEFAULT_AUTOPILOT, concurrency: 5 }, window)).rejects.toThrow()
    const bypass = { ...DEFAULT_AUTOPILOT, permissionMode: 'bypassPermissions' } as unknown as typeof DEFAULT_AUTOPILOT
    await expect(route.call(contract.saveConfig, bypass, window)).rejects.toThrow()
    expect(autopilot.saveConfig).not.toHaveBeenCalled()
  })

  it('liefert den Stand mit gescheiterten Starts, „Erneut starten“ und „Fortsetzen“', async () => {
    const { autopilot, route } = harness()
    const state = await route.call(contract.state, undefined, window)
    expect(state.stuck[0]?.failed?.reason).toBe('prepare-failed')
    expect(state.runs).toEqual([
      { ticket: '.scratch/f/issues/02-t.md', title: 'T02', sessionId: 's-02', start: 1, end: 2, result: 'in-review' }
    ])
    expect(await route.call(contract.retry, { ticket: '.scratch/f/issues/01-t.md' }, window)).toEqual({
      sessionId: 'neu'
    })
    expect(autopilot.retry).toHaveBeenCalledWith(ENV, '.scratch/f/issues/01-t.md')
    await route.call(contract.resume, undefined, window)
    expect(autopilot.resume).toHaveBeenCalledWith(ENV)
  })

  it('meldet dem Wächter, wenn das Fenster den Dialog öffnet und schließt (Q47)', async () => {
    const { autopilot, route } = harness()
    await route.send(contract.dialog, { open: true }, window)
    await route.send(contract.dialog, { open: false }, window)
    expect(autopilot.dialog.mock.calls).toEqual([
      [ENV, window, true],
      [ENV, window, false]
    ])
  })

  it('scheitert ohne Umgebung am Fenster', async () => {
    const { route } = harness()
    await expect(route.call(contract.state, undefined, start)).rejects.toThrow()
  })
})
