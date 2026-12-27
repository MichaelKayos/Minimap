/**
 * Die Variablen des MCP-Endpunkts in jeder PTY, die Minimap startet (mcp-server/03, Q9): Terminals, Shells und
 * Session-Terminals gehen alle über den PTY-Port; Programm und Argumente bleiben unberührt (Q6: eigene Sessions
 * behalten `--mcp-config` und `--strict-mcp-config`).
 */
import { describe, expect, it } from 'vitest'
import { withEnvironment } from '@src/main/mcp-endpoint'
import type { PtyPort, PtySpawnRequest } from '@src/main/ports/pty'

function recordingPty(): PtyPort & { requests: PtySpawnRequest[] } {
  const requests: PtySpawnRequest[] = []
  return {
    requests,
    spawn(request) {
      requests.push(request)
      return {} as ReturnType<PtyPort['spawn']>
    },
    warmUp: () => {},
    waitsForExitsOnQuit: true,
    beginQuit: () => {},
    shutdown: () => {}
  }
}

const request: PtySpawnRequest = {
  file: 'claude',
  args: ['--mcp-config', '/tmp/a.json', '--strict-mcp-config'],
  cwd: '/work',
  env: { PATH: '/bin', MINIMAP_MCP_TOKEN: 'alt' },
  cols: 80,
  rows: 24,
  tree: 'session'
}

describe('Variablen des Endpunkts in der PTY', () => {
  it('setzt Token und Port in die Umgebung, ändert Programm und Argumente nicht', () => {
    const pty = recordingPty()
    const wrapped = withEnvironment(pty, () => ({ MINIMAP_MCP_TOKEN: 'mm_neu', MINIMAP_MCP_PORT: '47615' }))
    wrapped.spawn(request)
    expect(pty.requests).toEqual([
      { ...request, env: { PATH: '/bin', MINIMAP_MCP_TOKEN: 'mm_neu', MINIMAP_MCP_PORT: '47615' } }
    ])
  })

  it('fragt die Werte bei jedem Start neu (etwa nach „Token erneuern“)', () => {
    const pty = recordingPty()
    let token = 'mm_eins'
    const wrapped = withEnvironment(pty, () => ({ MINIMAP_MCP_TOKEN: token }))
    wrapped.spawn(request)
    token = 'mm_zwei'
    wrapped.spawn(request)
    expect(pty.requests.map((spawned) => spawned.env['MINIMAP_MCP_TOKEN'])).toEqual(['mm_eins', 'mm_zwei'])
  })

  it('reicht alles andere unverändert durch', () => {
    const pty = recordingPty()
    const wrapped = withEnvironment(pty, () => ({}))
    expect(wrapped.waitsForExitsOnQuit).toBe(true)
    expect(wrapped.shutdown).toBe(pty.shutdown)
  })
})
