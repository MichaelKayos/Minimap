import { describe, expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSessionOwnership } from '@src/main/providers'
import { createTerminals } from '@src/main/terminal/terminals'
import type { HostPlatform } from '@src/main/ports/host-platform'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort, type FakePtyOptions } from '@tests/fakes/pty'
import { aid, sid } from '@tests/fakes/session-id'
import type { AttachId } from '@src/shared/claude/claude-cli'

const sessionId = sid('schreiber')
const busy = { kind: 'busy' }
const attached = { ok: true, attached: true }
const stopped = { ok: true, stopped: true } as const

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

function world({
  wrapper = false,
  claudeTerminal,
  ...options
}: FakePtyOptions & {
  wrapper?: boolean
  claudeTerminal?: HostPlatform['claudeTerminal']
} = {}) {
  const ptys = fakePtyPort(options)
  const scopes = createConnectionScopes(vi.fn())
  const log = { info: vi.fn() }
  const ownership = createSessionOwnership()
  const terminals = createTerminals({
    ownership,
    attachSession: ({ attachId }) =>
      claudeTerminal?.(['attach', attachId!]) ?? {
        file: 'claude',
        args: [],
        env: {},
        startMarker: wrapper ? 'MARKE' : null
      },
    pty: ptys.port,
    log,
    scopeOf: scopes.scopeOf
  })
  const a = fakePage(1)
  const b = fakePage(2)
  const target = { id: sessionId, attachId: aid('abc'), cwd: '' }
  const attach = (owner = a) =>
    terminals.attachSession(sessionId, { cols: 80, rows: 24 }, owner, {
      lookUp: async () => target.attachId,
      check: async () => target
    })
  return { ptys, scopes, terminals, a, b, attach, log, ownership }
}

describe('Schreibfreigabe nach Beendigung (terminal/70)', () => {
  it('bindet die Workflow-Anweisung an denselben Schreiber wie die Umbenennung und den nativen Chat', () => {
    const { terminals, ownership } = world()
    const chat = ownership.reserve(sessionId)!
    expect(terminals.beginPrompt(sessionId)).toBe(false)
    chat.release(true)
    expect(terminals.beginPrompt(sessionId)).toBe(true)
    expect(terminals.beginRename(sessionId)).toBe(false)
    expect(ownership.reserve(sessionId)).toBeUndefined()
    terminals.endPrompt(sessionId)
    expect(terminals.beginRename(sessionId)).toBe(true)
    expect(terminals.beginPrompt(sessionId)).toBe(false)
    terminals.endRename(sessionId)
    expect(ownership.reserve(sessionId)).toBeDefined()
  })
  it('sperrt während der Hintergrundarbeit beide Fenster und den gemeinsamen Anbieterzugriff', async () => {
    const app = world()
    const done = deferred<string>()
    const first = app.terminals.withBackgroundLease(sessionId, () => done.promise)
    const duplicate = vi.fn(async () => 'zweite Antwort')
    expect(app.ownership.reserve(sessionId)).toBeUndefined()
    expect(await app.terminals.withBackgroundLease(sessionId, duplicate)).toBeUndefined()
    expect(duplicate).not.toHaveBeenCalled()
    expect(await app.attach(app.a)).toEqual({ ok: true, attached: false })
    expect(await app.attach(app.b)).toEqual({ ok: true, attached: false })
    expect(app.ptys.spawned).toHaveLength(0)
    done.resolve('erste Antwort')
    expect(await first).toBe('erste Antwort')
    expect(await app.attach(app.b)).toEqual(attached)
    expect(await app.terminals.withBackgroundLease(sessionId, duplicate)).toBeUndefined()
    app.ptys.last().exit({ kind: 'host-lost' })
    expect(await app.terminals.withBackgroundLease(sessionId, duplicate)).toBeUndefined()
    expect(duplicate).not.toHaveBeenCalled()
  })

  it('gibt eine abgelehnte Hintergrundreservierung nach Ende der fremden Bindung wieder frei', async () => {
    const app = world()
    const other = app.ownership.reserve(sessionId)
    const work = vi.fn(async () => true)
    expect(await app.terminals.withBackgroundLease(sessionId, work)).toBeUndefined()
    expect(work).not.toHaveBeenCalled()
    other?.release(true)
    expect(await app.terminals.withBackgroundLease(sessionId, work)).toBe(true)
    expect(work).toHaveBeenCalledOnce()
    expect(app.ownership.reserve(sessionId)).toBeDefined()
  })

  it('reserviert vor der ersten Abfrage und hält die Bindung über das Fensterende hinaus', async () => {
    const app = world()
    const pending = app.attach()
    expect(app.ownership.reserve(sessionId)).toBeUndefined()
    await expect(pending).resolves.toEqual(attached)
    await expect(app.attach(app.b)).resolves.toEqual({ ok: true, attached: false })
    app.scopes.endScopeOf(app.a)
    expect(app.ownership.reserve(sessionId)).toBeUndefined()
    app.ptys.last().exit()
    expect(app.ownership.reserve(sessionId)).toBeDefined()
    await expect(app.attach(app.b)).resolves.toEqual({ ok: true, attached: false })
    expect(app.ptys.spawned).toHaveLength(1)
  })
  it('beendet das Warten begrenzt und lässt erst nach dem tatsächlichen Exit einen neuen Schreiber zu', async () => {
    vi.useFakeTimers()
    try {
      const app = world()
      await expect(app.attach()).resolves.toEqual(attached)
      const writer = app.ptys.last()
      const close = app.terminals.closeTerminal(sessionId)
      const run = vi.fn(async () => ({}))
      const resume = app.terminals.beginResume(sessionId, app.b, run)
      await vi.advanceTimersByTimeAsync(4_000)
      expect(await close).toMatchObject(busy)
      await expect(resume).resolves.toMatchObject({ outcome: 'failed', failure: busy })
      expect(run).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(4_000)
      expect(app.terminals.pendingTerminalExits()).toHaveLength(0)
      expect(app.log.info).toHaveBeenCalledWith('Terminal verloren', { afterForceMs: 5_000 })
      await expect(app.attach(app.b)).resolves.toMatchObject({ ok: false, failure: busy })
      expect(app.ptys.spawned).toHaveLength(1)
      writer.exit()

      await expect(app.attach(app.b)).resolves.toEqual(attached)
      expect(app.ptys.spawned).toHaveLength(2)
      writer.exit()
      expect(app.terminals.isAttached(sessionId)).toBe(true)
      app.scopes.endScopeOf(app.b)
      app.ptys.last().exit()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each(['host-lost', 'start-timeout'] as const)('blockiert nach %s ohne Prozessnachweis', async (kind) => {
    const app = world()
    await app.attach()
    app.ptys.last().exit({ kind })
    expect(app.ownership.reserve(sessionId)).toBeUndefined()
    expect(app.terminals.isAttached(sessionId)).toBe(false)
    await expect(app.attach(app.b)).resolves.toMatchObject({ ok: false, failure: busy })
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it('ein Exit des Shell-Wrappers belegt nicht das Ende des Schreibers', async () => {
    const app = world({ wrapper: true })
    await app.attach()
    app.ptys.last().exit()
    await expect(app.attach(app.b)).resolves.toMatchObject({ ok: false, failure: busy })
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it('ein bestätigter Startfehler ohne Prozess blockiert keinen neuen Versuch', async () => {
    const app = world({ wrapper: true, startedAtOnce: false })
    await app.attach()
    app.ptys.last().exit({ kind: 'open-failed', error: 'Start gescheitert' })
    await expect(app.attach(app.b)).resolves.toEqual(attached)
    expect(app.ptys.spawned).toHaveLength(2)
  })

  it('gibt nach einem Fehler beim Aufbauen des Startbefehls die Schreibfreigabe zurück', async () => {
    const failure = new Error('Das Claude-Programm fehlt.')
    const claudeTerminal = vi
      .fn<HostPlatform['claudeTerminal']>((args) => ({
        file: 'claude',
        args: [...args],
        env: {},
        startMarker: null
      }))
      .mockImplementationOnce(() => {
        throw failure
      })
    const app = world({ claudeTerminal })
    try {
      await expect(app.attach()).rejects.toBe(failure)
      expect(app.ptys.spawned).toHaveLength(0)
      await expect(app.attach(app.b)).resolves.toEqual(attached)
      expect(app.ptys.spawned).toHaveLength(1)
      expect(claudeTerminal).toHaveBeenCalledTimes(2)
    } finally {
      app.scopes.dispose()
      for (const pty of app.ptys.spawned) pty.exit()
    }
  })

  it('schließt beim Bereichsende das Ergebnis des wartenden Fortsetzens ab', async () => {
    const app = world()
    await app.attach()
    app.terminals.close({ kind: 'session', sessionId }, app.a)
    const run = vi.fn(async () => ({}))
    const result = app.terminals.beginResume(sessionId, app.b, run)
    app.scopes.endScopeOf(app.b)

    await expect(result).resolves.toMatchObject({ outcome: 'failed', failure: busy })
    app.ptys.last().exit()
    expect(run).not.toHaveBeenCalled()
  })

  it('hält ein gestartetes Fortsetzen trotz Bereichsende bis zu seinem Ergebnis reserviert', async () => {
    const app = world()
    const held = deferred<{ attachId?: AttachId }>()
    const running = app.terminals.beginResume(sessionId, app.a, () => held.promise)
    app.scopes.endScopeOf(app.a)
    const stop = vi.fn(async () => stopped)
    await expect(app.terminals.stopSession(sessionId, stop)).resolves.toMatchObject({ ok: false, failure: busy })
    expect(stop).not.toHaveBeenCalled()
    const retry = vi.fn(async () => ({}))
    await expect(app.terminals.beginResume(sessionId, app.b, retry)).resolves.toEqual({ outcome: 'elsewhere' })
    held.resolve({})
    await expect(running).resolves.toEqual({ outcome: 'resumed' })
    await expect(app.terminals.beginResume(sessionId, app.b, retry)).resolves.toEqual({ outcome: 'resumed' })
    expect(retry).toHaveBeenCalledOnce()
  })

  it('gibt einem Beenden vor einem wartenden Fortsetzen Vorrang', async () => {
    const app = world()
    await app.attach()
    app.terminals.close({ kind: 'session', sessionId }, app.a)
    const run = vi.fn(async () => ({}))
    const waiting = app.terminals.beginResume(sessionId, app.b, run)
    const held = deferred<typeof stopped>()
    const stopping = app.terminals.stopSession(sessionId, () => held.promise)
    await expect(waiting).resolves.toMatchObject({ outcome: 'failed', failure: busy })
    app.ptys.last().exit()
    await expect(app.terminals.beginResume(sessionId, app.b, run)).resolves.toMatchObject({
      outcome: 'failed',
      failure: busy
    })
    expect(run).not.toHaveBeenCalled()
    held.resolve(stopped)
    await expect(stopping).resolves.toEqual(stopped)
  })
})
