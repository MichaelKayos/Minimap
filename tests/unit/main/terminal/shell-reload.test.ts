import { describe, expect, it, vi } from 'vitest'
import { createWindowScopes } from '@src/main/page/window-scope'
import { createTerminals } from '@src/main/terminal/terminals'
import { SHELL_REPLAY } from '@src/main/terminal/shell-replay'
import { fakePage } from '@tests/fakes/page'
import { fakePtyPort } from '@tests/fakes/pty'

function harness() {
  const scopes = createWindowScopes(vi.fn())
  const owner = fakePage(1)
  const ptys = fakePtyPort()
  const command = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }
  const terminals = createTerminals({
    platform: { claudeTerminal: () => ({ ...command, startMarker: null }) },
    pty: ptys.port,
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const openShell = (shellId: string, connection?: string) =>
    terminals.openShell(
      owner,
      shellId,
      { cols: 80, rows: 24 },
      {
        command,
        cwd: '/projekt',
        ...(connection !== undefined && { connection })
      }
    )
  const data = () => owner.send.mock.calls.filter(([channel]) => channel === 'shell.data').map(([, value]) => value)
  return { owner, ptys, scopes, data, openShell, terminals }
}

describe('Shell-Ausgabe beim Wiederverbinden (terminal/65)', () => {
  it('liefert Puffer, synchrone Ausgabe aus der Größenänderung und Ende genau einmal in dieser Reihenfolge', () => {
    const { owner, ptys, scopes, openShell } = harness()
    openShell('r')
    const shell = ptys.last()
    scopes.endScopeOf(owner, 'reload')
    shell.output('Puffer')
    shell.resize = () => {
      shell.output('Live')
      shell.exit({ code: 1 })
    }
    openShell('r')
    expect(owner.send.mock.calls).toEqual([
      ['shell.data', { shellId: 'r', phase: 'replay', data: 'Puffer' }],
      ['shell.data', { shellId: 'r', phase: 'live', data: 'Live' }],
      ['shell.exit', { shellId: 'r', exit: expect.objectContaining({ code: 1 }) }]
    ])
  })

  it('kennzeichnet auch einen leeren Puffer vor der ersten echten Ausgabe', () => {
    const { owner, ptys, scopes, data, openShell } = harness()
    openShell('leer')
    const shell = ptys.last()
    scopes.endScopeOf(owner, 'reload')
    shell.resize = () => shell.output('Live')
    openShell('leer')
    expect(data()).toEqual([
      { shellId: 'leer', phase: 'replay', data: '' },
      { shellId: 'leer', phase: 'live', data: 'Live' }
    ])
    scopes.endScopeOf(owner)
    shell.exit({ killed: true })
  })

  it('kennzeichnet einen gekürzten Puffer ohne zusätzliches sichtbares Zeichen', () => {
    const { owner, ptys, scopes, data, openShell } = harness()
    const text = 'x'.repeat(SHELL_REPLAY.maxChars)
    openShell('r')
    const pty = ptys.last()
    scopes.endScopeOf(owner, 'reload')
    pty.output('\x1b[31m' + text)
    openShell('r')
    expect(data()).toEqual([{ shellId: 'r', phase: 'replay', data: text }])
    scopes.endScopeOf(owner)
    pty.exit({ killed: true })
  })

  it('verwirft Antwort, Größe und Ausgabebestätigung einer alten Verbindung', () => {
    const { owner, ptys, scopes, data, openShell, terminals } = harness()
    const old = '11c32579-2b7c-42d7-9e97-181c3100ec84'
    const current = '73d50e5f-9f22-4fa9-8ed2-71952b6f610d'
    openShell('r', old)
    const pty = ptys.last()
    openShell('r', current)
    const live = 'x'.repeat(100_001)
    pty.output(live)
    expect(data()).toEqual([
      { shellId: 'r', connection: current, phase: 'replay', data: '' },
      { shellId: 'r', connection: current, phase: 'live', data: live }
    ])
    terminals.writeShell(owner, 'r', '\x1b[5n', old)
    terminals.resizeShell(owner, 'r', { cols: 120, rows: 35 }, old)
    terminals.ackShell(owner, 'r', live.length, old)
    expect(pty.written).toEqual([])
    expect(pty.resized).toEqual([])
    expect(pty.paused).toBe(true)
    terminals.writeShell(owner, 'r', 'dir\r', current)
    terminals.resizeShell(owner, 'r', { cols: 121, rows: 36 }, current)
    terminals.ackShell(owner, 'r', live.length, current)
    expect(pty.written).toEqual(['dir\r'])
    expect(pty.resized).toEqual([[121, 36]])
    expect(pty.paused).toBe(false)
    scopes.endScopeOf(owner)
    pty.exit({ killed: true })
  })

  it('verbindet nach 59 s dieselbe Shell und löscht ihre Ablauffrist', async () => {
    vi.useFakeTimers()
    try {
      const { owner, ptys, scopes, data, openShell } = harness()
      openShell('r')
      const pty = ptys.last()
      scopes.endScopeOf(owner, 'reload')
      pty.output('noch da')
      await vi.advanceTimersByTimeAsync(59_000)
      openShell('r')
      await vi.advanceTimersByTimeAsync(2_000)
      expect(ptys.spawned).toEqual([pty])
      expect(pty.kills).toEqual([])
      expect(data().at(-1)).toEqual({ shellId: 'r', phase: 'replay', data: 'noch da' })
      scopes.endScopeOf(owner)
      pty.exit({ killed: true })
    } finally {
      vi.useRealTimers()
    }
  })
})
