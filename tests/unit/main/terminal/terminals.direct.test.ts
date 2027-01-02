import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'
import {
  attached,
  disposeTerminals,
  log,
  notAttached,
  platform,
  terminalsFor,
  window,
  type Current
} from './terminals.testutil'

describe('Direktes PTY-Spawning in createTerminals', () => {
  let current: Current
  let built: ReturnType<typeof terminalsFor>

  afterEach(() => {
    if (built) disposeTerminals(built.scopes)
  })

  it('startet einen direkten TerminalCommand ohne attachId und beendet ihn über closeTerminal', async () => {
    const fake = fakePtyPort()
    current = { platform, port: fake.port, log }
    built = terminalsFor(() => current)
    const page = window()
    const id = sid('gem-direct-1')
    const command = {
      file: '/opt/homebrew/bin/agy',
      args: ['--model', 'gemini-4-neon-high'],
      env: { MINIMAP_WORKTREE: 'wt-1' },
      startMarker: null
    }

    const done = built.terminals.beginStart(page, '/repo', 'posix')
    done({ id, direct: true, directCommand: { command, cwd: '/repo' } })

    const result = await built.terminals.attachSession(id, { cols: 100, rows: 30 }, page, {
      environment: '/repo',
      lookUp: async () => undefined,
      check: async ({ direct }) => {
        expect(direct).toBe(true)
        const taken = built.terminals.takeDirectCommand(id, page)
        expect(taken).toEqual({ command, cwd: '/repo' })
        return { id, command: taken!.command, cwd: taken!.cwd }
      }
    })

    expect(result).toEqual(attached)
    expect(built.terminals.isAttached(id)).toBe(true)
    expect(built.terminals.isDirectTerminal(id)).toBe(true)
    expect(fake.spawned).toHaveLength(1)
    expect(fake.spawned[0]?.request).toMatchObject({
      file: '/opt/homebrew/bin/agy',
      args: ['--model', 'gemini-4-neon-high'],
      cwd: '/repo',
      tree: 'session'
    })

    // Zweites Fenster kann dieselbe Session nicht parallel anhängen.
    const otherPage = window()
    const second = await built.terminals.attachSession(id, { cols: 80, rows: 24 }, otherPage, {
      environment: '/repo',
      lookUp: async () => undefined,
      check: async () => ({ id, command, cwd: '/repo' })
    })
    expect(second).toEqual(notAttached)
    expect(fake.spawned).toHaveLength(1)

    // closeTerminal beendet den PTY-Prozess sauber.
    const pty = fake.spawned[0]!
    pty.start()
    await Promise.resolve()
    const closing = built.terminals.closeTerminal(id)
    expect(pty.kills).toContain('hangup')
    pty.exit({ kind: 'exited', code: 0, beforeOutput: false, killed: true })
    expect(await closing).toBeUndefined()
    expect(built.terminals.isAttached(id)).toBe(false)
    expect(built.terminals.isDirectTerminal(id)).toBe(false)
  })
  it('automatische Eingabe (terminalForInput) geht durch den Lebenszyklus: nichts in ein gehaltenes direktes Terminal', async () => {
    const fake = fakePtyPort()
    current = { platform, port: fake.port, log }
    built = terminalsFor(() => current)
    const page = window()
    const id = sid('gem-direct-2')
    const command = { file: '/opt/homebrew/bin/agy', args: [], env: {}, startMarker: null }
    built.terminals.beginStart(page, '/repo', 'posix')({ id, direct: true, directCommand: { command, cwd: '/repo' } })
    await built.terminals.attachSession(id, { cols: 80, rows: 24 }, page, {
      environment: '/repo',
      lookUp: async () => undefined,
      check: async () => ({ id, command, cwd: '/repo' })
    })
    const pty = fake.spawned[0]!
    const slot = built.terminals.terminalForInput(id)!
    expect(slot.write('vorher')).toBe(true)
    // Das Fenster lädt neu (terminal/73): Das direkte Terminal läuft weiter, gehalten (`away`), bis die neue Seite es anhängt.
    built.scopes.endScopeOf(page, 'reload')
    expect(built.terminals.terminalForInput(id)?.write('gehalten') ?? false).toBe(false)
    expect(slot.write('gehalten')).toBe(false)
    expect(pty.written).toEqual(['vorher'])
  })

  it.each([true, false])('erzwingt das Ende nur auf Klick und wartet auf einen Beleg (Ende %s)', async (ends) => {
    vi.useFakeTimers()
    const fake = fakePtyPort({
      onKill: (pty, mode) => {
        if (ends && mode === 'force') pty.exit({ code: 137 })
      }
    })
    try {
      current = { platform, port: fake.port, log }
      built = terminalsFor(() => current)
      const page = window()
      const id = sid('geduld')
      const command = { file: 'agent', args: [], env: {}, startMarker: null }
      const { terminals } = built
      await terminals.attachSession(id, { cols: 80, rows: 24 }, page, {
        environment: '/repo',
        lookUp: async () => undefined,
        check: async () => ({ id, command, cwd: '/repo' })
      })
      const pty = fake.last()
      pty.start()
      await vi.advanceTimersByTimeAsync(0)
      const close = terminals.closeTerminal(id)
      await vi.advanceTimersByTimeAsync(12000)
      expect(await close).toMatchObject({ kind: 'busy' })
      expect(pty.kills).toEqual(['hangup'])
      expect(terminals.hasTerminalWork(id)).toBe(true)
      expect(await terminals.closeTerminal(id, async () => false)).toMatchObject({ kind: 'busy' })
      expect(pty.kills).toEqual(['hangup'])
      const forced = terminals.closeTerminal(id, async () => true)
      await vi.advanceTimersByTimeAsync(3000)
      expect(pty.kills).toEqual(['hangup', 'force'])
      expect((await forced)?.kind).toBe(ends ? undefined : 'busy')
      expect(terminals.hasTerminalWork(id)).toBe(!ends)
      if (!ends) pty.exit()
    } finally {
      vi.useRealTimers()
    }
  })
})
