/**
 * Der Einstieg des Hauptprozesses: `ecs` als erstes Argument ist das Programm `minimap` und fragt das Tor der laufenden
 * App (studio-ecs/35). Es rechnet nichts selbst und öffnet kein Fenster.
 */
import { resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

const { compose, exit } = vi.hoisted(() => ({ compose: vi.fn(), exit: vi.fn() }))
vi.mock('@src/main/app/compose', () => ({ compose }))
vi.mock('@src/main/app/host-parts', () => ({
  hostParts: () => ({}),
  hostShell: { info: () => ({ packaged: true }), exit },
  prepareAutopilotProcess: () => {}
}))

const argv = process.argv
afterEach(() => {
  process.argv = argv
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

it('ecs ohne laufende App: der Grund des Tors auf stdout, Exitcode 5, kein Fenster', async () => {
  vi.stubEnv('MINIMAP_AGENT_DOOR', resolve('/gibt-es-nicht/door.sock'))
  process.argv = ['Minimap', 'ecs', 'list', '--json']
  const said: string[] = []
  const write = (text: string | Uint8Array, done?: unknown) => {
    said.push(String(text))
    if (typeof done === 'function') done()
    return true
  }
  vi.spyOn(process.stdout, 'write').mockImplementation(write)
  await import('@src/main/index')
  await vi.waitFor(() => expect(exit).toHaveBeenCalled())
  expect(exit).toHaveBeenCalledWith(5)
  expect(said.join('')).toContain('"reason":"app-not-running"')
  expect(compose).not.toHaveBeenCalled()
})
