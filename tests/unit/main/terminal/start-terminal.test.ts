import { EventEmitter } from 'node:events'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { describe, expect, it, vi } from 'vitest'
import { terminal } from '@src/shared/contract/terminal'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { COLLECTED_LIMIT, runInStartTerminal } from '@src/main/terminal/start-terminal'
import { createTerminals } from '@src/main/terminal/terminals'
import { terminalCall } from '@src/shared/claude/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { fakePtyPort } from '../../../fakes/pty'
import { SHOW_ALL_AFTER_MS } from '@src/shared/terminal/terminal-lifecycle'
import type { TerminalSize } from '@src/shared/terminal'
import { fakePage } from '@tests/fakes/connection'

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

let nextId = 1

/** Ein Fenster, das sich merkt, was es bekommen hat. */
function window() {
  const sent: { channel: string; value: unknown }[] = []
  const owner = Object.assign(new EventEmitter(), {
    ...fakePage(nextId++),
    isClosed: () => false,
    send: (channel: string, value: unknown) => void sent.push({ channel, value })
  })
  return { owner: owner as unknown as Page & EventEmitter, sent }
}

/** `claude --bg` über den Weg `claude.terminal` (cli-aufrufe/03). */
const call = terminalCall({ folder: '' })
if ('reason' in call) throw new Error('Start ohne Prompt abgelehnt')
const bg = call

/** Ein Port, dessen PTYs beim Beenden mit Code 1 enden. Ausgabe und Ende bestimmt der Test. */
const fakePorts = () => fakePtyPort({ onKill: (pty) => pty.exit({ code: 1 }) })

const platform = {
  claudeTerminal: (args: readonly string[]) => ({
    file: 'claude',
    args: [...args],
    env: {},
    startMarker: null
  })
}
/** Die Terminals, einmal wie im Zusammenbau; die PTY des Starts kommt vom Port jedes Falls. */
const terminals = createTerminals({
  attachSession: ({ attachId }) => platform.claudeTerminal(['attach', attachId!]),
  pty: fakePtyPort().port,
  log,
  scopeOf: scopes.scopeOf
})
/** Der eine Weg hinein (terminal/76) für das Start-Terminal `requestId` des Fensters. */
const start = (requestId: number) => ({ kind: 'start', requestId }) as const
const writeStartTerminal = (owner: Page, requestId: number, data: string) =>
  terminals.write(start(requestId), data, owner)
const resizeStartTerminal = (owner: Page, requestId: number, size: TerminalSize) =>
  terminals.resize(start(requestId), size, owner)
const closeStartTerminal = (owner: Page, requestId: number) => terminals.close(start(requestId), owner)
const size = { cols: 100, rows: 30 }
const connection = '6f1d1c55-3c3e-4a1e-9a43-1f0f6d2b7c11'
const screen = { size, connection }
/** Was das Fenster über den Vertrag der Terminals bekam (terminal/77). */
const toTerminal = (sent: { channel: string; value: unknown }[]) =>
  sent.filter((one) => one.channel.startsWith('terminal.'))
const opened = {
  channel: terminal.opened.channel,
  value: { connection, terminalId: expect.any(String), kind: 'start' }
}
const output = (data: string) => ({
  channel: terminal.data.channel,
  value: { terminalId: expect.any(String), connection, phase: 'live', data }
})
const ended = (exit: unknown) => ({
  channel: terminal.exit.channel,
  value: { terminalId: expect.any(String), kind: 'start', connection, exit }
})
/** Der Startdienst bereitet den Aufruf vor, bevor die PTY entsteht (cli-aufrufe/52); hier ohne echtes Warten. */
async function prepared(): Promise<void> {
  for (let turn = 0; turn < 20; turn++) await Promise.resolve()
}
const ok = { kind: 'exited', code: 0, beforeOutput: false, killed: false }

describe('claude --bg im Terminal des Fensters', () => {
  it('die Variablen des Worktrees kommen zu denen der Plattform dazu (worktree-management/07)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const env = { MINIMAP_WORKTREE: '07-x', MINIMAP_PORT_BASE: '41020' }
    const run = runInStartTerminal(
      cliCallsOn(platform),
      bg,
      'C:\\w',
      screen,
      owner,
      8,
      ptys.port,
      log,
      terminals,
      undefined,
      env
    )
    await prepared()
    const pty = ptys.last()
    expect(pty.request).toMatchObject({ cwd: 'C:\\w', env: expect.objectContaining(env) })
    pty.exit({ code: 0 })
    await run
  })

  it('eine Zusatzvariable des Nutzers geht der des Worktrees vor (cli-aufrufe/52)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const calls = cliCallsOn(platform, () => ({ env: [{ name: 'ORT', value: 'nutzer' }] }))
    const worktree = { ORT: 'worktree', NUR_WORKTREE: '1' }
    const run = runInStartTerminal(calls, bg, '/w', screen, owner, 8, ptys.port, log, terminals, undefined, worktree)
    await prepared()
    expect(ptys.last().request.env).toMatchObject({ ORT: 'nutzer', NUR_WORKTREE: '1' })
    ptys.last().exit({ code: 0 })
    await run
  })

  it('startet nichts, wenn sich der Aufruf nicht zusammensetzen lässt, und nennt den Grund als Wort (cli-aufrufe/03, 08)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const spawn = vi.spyOn(ptys.port, 'spawn')
    const broken = { values: { background: 'present' }, input: { kind: 'argument', value: 'a\0b' } } as const
    const result = await runInStartTerminal(
      cliCallsOn(platform),
      broken,
      '/tmp',
      screen,
      owner,
      9,
      ptys.port,
      log,
      terminals
    )
    expect(result).toMatchObject({ exitCode: 1, failure: { kind: 'value-invalid', message: 'Wert ungültig' } })
    expect(spawn).not.toHaveBeenCalled()
  })

  it('öffnet keine PTY, wenn das Konto dagegen spricht (mehrere-konten/04)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const spawn = vi.spyOn(ptys.port, 'spawn')
    const checkStart = vi.fn(async () => ({ kind: 'account-duplicate' as const, message: 'doppelt' }))
    const calls = { ...cliCallsOn(platform), checkStart }
    const result = await runInStartTerminal(calls, bg, '/repo', screen, owner, 10, ptys.port, log, terminals)
    expect(result).toMatchObject({ exitCode: 1, failure: { kind: 'account-duplicate' } })
    expect(checkStart).toHaveBeenCalledExactlyOnceWith({ path: 'claude.terminal', cwd: '/repo' })
    expect(spawn).not.toHaveBeenCalled()
  })

  it('zeigt die Ausgabe nur diesem Fenster und liefert sie am Ende zurück', async () => {
    const { owner, sent } = window()
    const other = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, 'C:\\projekt', screen, owner, 7, ptys.port, log, terminals)
    await prepared()
    const pty = ptys.last()
    // Nur die Nachkommen enden mit ihm, nie der Hintergrunddienst, den `claude --bg` startet (entschieden 2026-12-10).
    expect(pty.request).toEqual({
      file: 'claude',
      args: ['--bg'],
      cwd: 'C:\\projekt',
      env: {},
      cols: 100,
      rows: 30,
      tree: 'descendants'
    })

    pty.output('Trust this folder?')
    writeStartTerminal(other.owner, 7, '\r')
    resizeStartTerminal(other.owner, 7, { cols: 10, rows: 10 })
    expect(pty.written).toEqual([])
    expect(pty.resized).toEqual([])
    writeStartTerminal(owner, 7, '\r')
    resizeStartTerminal(owner, 7, { cols: 120, rows: 40 })
    expect(pty.written).toEqual(['\r'])
    expect(pty.resized).toEqual([[120, 40]])

    pty.output('backgrounded · abc')
    pty.exit({ code: 0 })
    await expect(run).resolves.toEqual({ stdout: 'Trust this folder?backgrounded · abc', stderr: '', exitCode: 0 })
    expect(toTerminal(sent)).toEqual([opened, output('Trust this folder?'), output('backgrounded · abc'), ended(ok)])
    expect(owner.eventNames()).toEqual([])
  })

  it('verbirgt die Schreibmarke im Fenster nicht für ein Bild, das Ergebnis behält die Ausgabe (terminal/26)', async () => {
    vi.useFakeTimers()
    try {
      const { owner, sent } = window()
      const ptys = fakePorts()
      const run = runInStartTerminal(
        cliCallsOn(platform),
        bg,
        'C:\\projekt',
        screen,
        owner,
        8,
        ptys.port,
        log,
        terminals
      )
      await prepared()
      const pty = ptys.last()
      pty.output('\x1b[?25lTrust?')
      vi.advanceTimersByTime(100)
      pty.output('\x1b[?25h')
      pty.exit({ code: 0 })
      await expect(run).resolves.toMatchObject({ stdout: '\x1b[?25lTrust?\x1b[?25h' })
      expect(toTerminal(sent)).toEqual([opened, output('Trust?'), ended(ok)])
    } finally {
      vi.useRealTimers()
    }
  })

  it('zwei Objekte mit derselben id sind ein Fenster (architecture/40)', async () => {
    const { owner } = window()
    const same = { ...fakePage(owner.pageId), isClosed: () => false } as Page
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, 'C:\\projekt', screen, owner, 3, ptys.port, log, terminals)
    await prepared()
    writeStartTerminal(same, 3, '\r')
    resizeStartTerminal(same, 3, { cols: 120, rows: 40 })
    expect(ptys.last().written).toEqual(['\r'])
    expect(ptys.last().resized).toEqual([[120, 40]])
    closeStartTerminal(same, 3)
    expect(ptys.last().kills).toEqual(['terminate'])
    await expect(run).resolves.toMatchObject({ exitCode: 1 })
  })

  it('bricht ab, wenn das Fenster die Bestätigung verlässt', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, 'C:\\projekt', screen, owner, 1, ptys.port, log, terminals)
    await prepared()
    closeStartTerminal(owner, 1)
    expect(ptys.last().kills).toEqual(['terminate'])
    await expect(run).resolves.toMatchObject({ exitCode: 1 })
  })

  it('bricht ab, wenn der Bereich des Fensters endet (Schließen, Absturz, Neuladen)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, 'C:\\projekt', screen, owner, 1, ptys.port, log, terminals)
    await prepared()
    scopes.endScopeOf(owner)
    expect(ptys.last().kills).toEqual(['terminate'])
    await expect(run).resolves.toMatchObject({ exitCode: 1 })
  })

  it('hebt nur das Ende der Ausgabe auf (A14)', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, 'C:\\projekt', screen, owner, 2, ptys.port, log, terminals)
    await prepared()
    const pty = ptys.last()
    for (let i = 0; i < 40; i++) pty.output('x'.repeat(10_000))
    pty.output('backgrounded · abc')
    pty.exit({ code: 0 })
    const { stdout } = await run
    expect(stdout.length).toBe(COLLECTED_LIMIT)
    expect(stdout.endsWith('backgrounded · abc')).toBe(true)
  })

  it('meldet ein Signal wie die Shell und eine verlorene Verbindung mit 1', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const signalled = runInStartTerminal(cliCallsOn(platform), bg, '/tmp', screen, owner, 3, ptys.port, log, terminals)
    await prepared()
    ptys.last().exit({ code: 0, signal: 15 })
    await expect(signalled).resolves.toMatchObject({ exitCode: 143, failure: { kind: 'unclear-start' } })
    const lost = runInStartTerminal(cliCallsOn(platform), bg, '/tmp', screen, owner, 4, ptys.port, log, terminals)
    await prepared()
    ptys.last().exit({ kind: 'host-lost' })
    await expect(lost).resolves.toMatchObject({ exitCode: 1, failure: { kind: 'unclear-start' } })
  })

  it('meldet das Ende dem Fenster als Tatsache; den Hinweis schreibt das Fenster', async () => {
    const { owner, sent } = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(platform), bg, '/tmp', screen, owner, 5, ptys.port, log, terminals)
    await prepared()
    ptys.last().exit({ kind: 'open-failed', error: 'Error: EINVAL' })
    await expect(run).resolves.toEqual({
      stdout: '',
      stderr: '',
      exitCode: 1,
      failure: { kind: 'not-started', message: expect.stringContaining('EINVAL') }
    })
    expect(toTerminal(sent)).toEqual([opened, ended({ kind: 'open-failed', error: 'Error: EINVAL' })])
  })
})

describe('Start-Terminal über die Login-Shell: Startmarke', () => {
  const shell = {
    claudeTerminal: (args: readonly string[]) => ({ file: 'zsh', args: [...args], env: {}, startMarker: 'MARKE' })
  }
  const data = (sent: { channel: string; value: unknown }[]) =>
    sent.filter(({ channel }) => channel === terminal.data.channel).map(({ value }) => (value as { data: string }).data)

  it('verwirft die Startdateien bis zur Marke', async () => {
    const { owner, sent } = window()
    const ptys = fakePorts()
    const run = runInStartTerminal(cliCallsOn(shell), bg, '/tmp', screen, owner, 8, ptys.port, log, terminals)
    await prepared()
    ptys.last().output('Gruß aus .zshrc\r\nMARKE')
    ptys.last().output('Trust this folder?')
    ptys.last().exit({ code: 0 })
    await expect(run).resolves.toMatchObject({ stdout: 'Trust this folder?' })
    expect(data(sent)).toEqual(['Trust this folder?'])
  })

  it('kommt die Marke nicht, zeigt es nach derselben Zeit wie das Anhängen alles', async () => {
    vi.useFakeTimers()
    try {
      const { owner, sent } = window()
      const ptys = fakePorts()
      const run = runInStartTerminal(cliCallsOn(shell), bg, '/tmp', screen, owner, 9, ptys.port, log, terminals)
      await prepared()
      ptys.last().output('zsh: Rückfrage der Shell? ')
      await vi.advanceTimersByTimeAsync(SHOW_ALL_AFTER_MS - 1)
      expect(data(sent)).toEqual([])
      await vi.advanceTimersByTimeAsync(1)
      expect(data(sent)).toEqual(['zsh: Rückfrage der Shell? '])
      ptys.last().output('j')
      expect(data(sent)).toEqual(['zsh: Rückfrage der Shell? ', 'j'])
      ptys.last().exit({ code: 0 })
      await run
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Start-Terminal: die App beendet den Prozess selbst', () => {
  it('beendet den Prozess, sobald `stop` auslöst, und liefert sein Ende', async () => {
    const { owner } = window()
    const ptys = fakePorts()
    const stop = new AbortController()
    const run = runInStartTerminal(
      cliCallsOn(platform),
      terminalCall('bypass-disclaimer'),
      '/tmp',
      screen,
      owner,
      1,
      ptys.port,
      log,
      terminals,
      stop.signal
    )
    await prepared()
    expect(ptys.last().kills).toEqual([])
    stop.abort()
    expect(ptys.last().kills).toEqual(['terminate'])
    expect(await run).toMatchObject({ exitCode: 1 })
    scopes.endScopeOf(owner)
  })
})

describe('Start-Terminal: endet der Prozess auf die Bitte nicht (architecture/70)', () => {
  it('beendet ihn nach 3 s hart und liefert dann sein Ende', async () => {
    vi.useFakeTimers()
    try {
      const { owner } = window()
      // Ein Prozess, der `terminate` überhört und erst auf `force` endet.
      const ptys = fakePtyPort({ onKill: (pty, mode) => mode === 'force' && pty.exit({ code: 137 }) })
      const run = runInStartTerminal(cliCallsOn(platform), bg, '/tmp', screen, owner, 1, ptys.port, log, terminals)
      await prepared()
      await vi.advanceTimersByTimeAsync(0)
      closeStartTerminal(owner, 1)
      expect(ptys.last().kills).toEqual(['terminate'])
      await vi.advanceTimersByTimeAsync(2_999)
      expect(ptys.last().kills).toEqual(['terminate'])
      await vi.advanceTimersByTimeAsync(1)
      expect(ptys.last().kills).toEqual(['terminate', 'force'])
      await expect(run).resolves.toMatchObject({ exitCode: 137 })
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Start-Terminal: überlebt der Prozess das harte Beenden (terminal/29)', () => {
  it('endet der Start nach der Frist mit einem Ergebnis, statt für immer zu hängen', async () => {
    vi.useFakeTimers()
    try {
      const { owner, sent } = window()
      // Ein Prozess, der jede Bitte und auch `force` überhört.
      const ptys = fakePtyPort({ startedAtOnce: true })
      const run = runInStartTerminal(cliCallsOn(platform), bg, '/tmp', screen, owner, 1, ptys.port, log, terminals)
      await prepared()
      ptys.last().output('Trust this folder?')
      await vi.advanceTimersByTimeAsync(0)
      closeStartTerminal(owner, 1)
      await vi.advanceTimersByTimeAsync(3_000)
      expect(ptys.last().kills).toEqual(['terminate', 'force'])
      const pending = Symbol('hängt')
      await vi.advanceTimersByTimeAsync(4_999)
      await expect(Promise.race([run, Promise.resolve(pending)])).resolves.toBe(pending)
      await vi.advanceTimersByTimeAsync(1)
      await expect(Promise.race([run, Promise.resolve(pending)])).resolves.toEqual({
        stdout: 'Trust this folder?',
        stderr: '',
        exitCode: 1,
        failure: { kind: 'unclear-start', message: expect.any(String) }
      })
      expect(log.info).toHaveBeenCalledWith('Terminal verloren', expect.anything())
      // Ein Ende kam nie: Das Fenster bekommt keines erfunden.
      expect(sent.map(({ channel }) => channel)).not.toContain(terminal.exit.channel)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
