import { expect, it, vi } from 'vitest'
import { testSessionRegister } from '@tests/fakes/session-service'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createTerminals } from '@src/main/terminal'
import { absolutePath } from '@src/shared/brands'
import type { AttachId } from '@src/shared/claude/claude-cli'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'

it('meldet Shell und direktes Terminal an dasselbe Register, ohne Eingabe oder Größenänderung', async () => {
  const root = absolutePath('/repo')
  const book = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
  const ownership = book.ownership
  const ptys = fakePtyPort()
  const scopes = createConnectionScopes(vi.fn())
  const page = fakePage(1)
  const command = { file: 'demo', args: [], env: {}, startMarker: null }
  const terminals = createTerminals({
    ownership,
    prepareSession: book.commands.prepareTerminal,
    trackSession: book.reports.terminal,
    sessionStarted: book.background,
    runtimeEnvironment: () => root,
    scopeOf: scopes.scopeOf,
    pty: ptys.port,
    log: { info: vi.fn() },
    attachSession: () => command
  })
  const size = { cols: 100, rows: 30 }
  try {
    terminals.openShell(page, 'shell', size, { command: { ...command, name: 'demo' }, cwd: root })
    const shell = ptys.last()
    shell.start()
    const id = sid('gemini')
    terminals.beginStart(page, root, 'posix')({ id, direct: true, directCommand: { command, cwd: root } })
    expect(
      await terminals.attachSession(id, size, page, {
        environment: root,
        lookUp: async () => undefined,
        check: async () => ({ id, command, cwd: root })
      })
    ).toEqual({ ok: true, attached: true })
    const direct = ptys.last()
    direct.start()
    await Promise.resolve()
    expect(ownership.reserve(id, 'agent')).toBeUndefined()
    expect(book.get(id)).toMatchObject({
      kind: 'terminal',
      holder: 'core',
      lifecycle: 'live',
      writer: { by: 'terminal' }
    })
    expect(book.snapshot().records.map((row) => row.kind)).toEqual(['shell', 'terminal'])
    // Eine Shell ist kein Chat; der Agent in der eigenen PTY schon (sessions/104).
    expect(book.snapshot().records.map((row) => row.own)).toEqual([undefined, true])
    // Der eine Weg jedes Starts mit `claude --bg`: Dialog, Katalog, Autopilot und Workflow (`startNewSession`).
    const job = sid('hintergrund')
    book.project(root, { id: job, cwd: root, lastActivity: 1, archived: false, status: 'running' })
    expect(book.get(job)?.own).toBe(false)
    terminals.beginStart(page, root, 'posix')({ id: job, attachId: 'abcd1234' as AttachId })
    expect(book.get(job)?.own).toBe(true)
    book.finish(job, 'exited')
    expect(book.get(job)?.own).toBe(true)
    book.shutdown()
    for (const pty of [shell, direct]) {
      expect(pty.written).toEqual([])
      expect(pty.resized).toEqual([])
      expect(pty.kills).toEqual([])
      pty.exit()
    }
    expect(book.snapshot().records.map((row) => row.reason)).toEqual(['exited', 'exited', 'exited'])
  } finally {
    scopes.dispose()
    ptys.port.shutdown()
  }
})
