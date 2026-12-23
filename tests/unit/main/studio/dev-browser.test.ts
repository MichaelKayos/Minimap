/**
 * Der Dev-Browser aus der Session (agent-driven-interactions/61) am echten Gateway: Identität über die Verbindung,
 * Ziel aus dem Register (Fake von `sessionTarget`), Ansicht über einen verzögerbaren Port. Keine echte Session.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath, SessionId } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import type { DevTarget } from '@src/main/studio/sources'
import { createDevBrowser, type DevShow } from '@src/main/studio/dev-browser'
import { createDevVersions, versionKey } from '@src/main/studio/dev-versions'
import { createToolGateway } from '@src/main/studio/tool-gateway'
import { sid } from '../../../fakes/session-id'

const platform = pathPlatformFor('linux')
const env = '/projekt' as AbsolutePath
const kunden = 'pr-01m9fht620fjwa6c2v'
const vite = 'pr-01m9fht620fjwa6c2w'
const sessionA = sid('aaaaaaaa-1111-4111-8111-111111111111')
const sessionB = sid('bbbbbbbb-2222-4222-8222-222222222222')
/** Was nie im Stand stehen darf: Eingaben des Nutzers, Inhalt des Dokuments. */
const SECRET_INPUT = 'Entwurf-des-Nutzers-4711'
const SECRET_DOCUMENT = '<h1>Geheimes Dokument</h1>'

function deferred() {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  return { gate, release }
}

function rig(register: Record<string, Record<string, DevTarget>> = {}) {
  const now = 1_000
  let counter = 0
  const shown: { environment: AbsolutePath; target: DevTarget; view: string }[] = []
  let hold: Promise<void> | undefined
  let targetHold: Promise<void> | undefined
  const show = vi.fn<DevShow>(async (environment, target, view) => {
    shown.push({ environment, target, view })
    await hold
    return { ok: true }
  })
  const sessionTarget = vi.fn(async (_environment: AbsolutePath, session: SessionId, requested?: string) => {
    await targetHold
    const own = register[session] ?? {}
    if (requested !== undefined) {
      if (own[requested]) return own[requested]
      const elsewhere = Object.values(register).some((targets) => requested in targets)
      return { reason: elsewhere ? ('foreign-session' as const) : ('no-prototype' as const) }
    }
    const all = Object.values(own)
    if (all.length > 1) return { reason: 'ambiguous-prototype' as const }
    return all[0] ?? { reason: 'no-prototype' as const }
  })
  // `dev` wird erst bei einem Aufruf gefragt, wie im Zusammenbau.
  const gateway = createToolGateway({
    now: () => now,
    token: () => `token-${++counter}`,
    platform,
    pidOf: async () => undefined,
    report: async () => ({ ok: true }),
    dev: (grant, tool, input) => dev.call(grant, tool, input),
    connectionEnded: (grant) => dev.ended(grant)
  })
  const closeCheck = vi.fn()
  const released = vi.fn()
  const versions = createDevVersions(() => now)
  const dev = createDevBrowser({ sources: { sessionTarget }, show, approvals: gateway, closeCheck, released, versions })

  /** Eine eingelöste Verbindung für `session`, wie der MCP-Prozess sie aufbaut. */
  async function connect(session: SessionId) {
    const { token, grant } = gateway.issue({ key: `k-${session}`, environment: env, root: env, session })
    const peer = gateway.connect()
    await peer.receive({ id: 0, op: 'redeem', token, pid: 2, ppid: 1, cwd: env })
    let id = 0
    const call = (tool: string, input: unknown = {}) => peer.receive({ id: ++id, op: 'call', tool, input })
    return { grant, peer, call }
  }
  return {
    gateway,
    dev,
    versions,
    connect,
    show,
    shown,
    closeCheck,
    released,
    sessionTarget,
    setHold: (next?: Promise<void>) => void (hold = next),
    /** Hält die Suche nach dem Ziel an (vor dem Zeigen). */
    setTargetHold: (next?: Promise<void>) => void (targetHold = next)
  }
}

const target = (prototypeId: string, path = 'docs/a.html'): DevTarget => ({
  prototypeId,
  source: { kind: 'file', path }
})

describe('open_dev_browser (agent-driven-interactions/61)', () => {
  it('öffnet die Quelle aus dem Register; ein zweiter Aufruf bringt dieselbe Ansicht zurück', async () => {
    const { connect, shown } = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const { call } = await connect(sessionA)
    const first = await call('open_dev_browser')
    expect(first).toMatchObject({ ok: true, result: { view: 'dv-1', prototype: kunden, scope: 'none', reused: false } })
    const second = await call('open_dev_browser', { prototype: kunden })
    expect(second).toMatchObject({ ok: true, result: { view: 'dv-1', reused: true } })
    expect(shown.map(({ view, target: { prototypeId } }) => [view, prototypeId])).toEqual([
      ['dv-1', kunden],
      ['dv-1', kunden]
    ])
  })

  it('lehnt freie URL, Pfad, fremde Session und einen Prototyp einer anderen Session ab', async () => {
    const { connect, show } = rig({ [sessionA]: { [kunden]: target(kunden) }, [sessionB]: { [vite]: target(vite) } })
    const { call } = await connect(sessionA)
    expect(await call('open_dev_browser', { url: 'http://localhost:5173/' })).toMatchObject({ reason: 'invalid' })
    expect(await call('open_dev_browser', { path: '../geheim.html' })).toMatchObject({ reason: 'invalid' })
    expect(await call('open_dev_browser', { prototype: 'docs/a.html' })).toMatchObject({ reason: 'invalid' })
    expect(await call('open_dev_browser', { sessionId: sessionB })).toMatchObject({ reason: 'foreign-session' })
    expect(await call('open_dev_browser', { prototype: vite })).toMatchObject({ reason: 'foreign-session' })
    expect(show).not.toHaveBeenCalled()
  })

  it('fehlendes und mehrdeutiges Ziel liefern ihren Grund', async () => {
    const { connect } = rig({ [sessionB]: { [kunden]: target(kunden), [vite]: target(vite) } })
    expect(await (await connect(sessionA)).call('open_dev_browser')).toMatchObject({ reason: 'no-prototype' })
    const b = await connect(sessionB)
    expect(await b.call('open_dev_browser')).toMatchObject({ reason: 'ambiguous-prototype' })
    expect(await b.call('open_dev_browser', { prototype: vite })).toMatchObject({ ok: true })
  })

  it('ohne Verbindung und ohne Einlösen öffnet nichts', async () => {
    const { gateway, show } = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const peer = gateway.connect()
    expect(await peer.receive({ id: 1, op: 'call', tool: 'open_dev_browser', input: {} })).toMatchObject({
      reason: 'not-bound'
    })
    expect(show).not.toHaveBeenCalled()
  })

  it('beim Öffnen besteht keine Prüffreigabe: Prüftab-Werkzeuge bleiben abgewiesen', async () => {
    const { connect, gateway } = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const { grant, call } = await connect(sessionA)
    expect(await call('open_dev_browser')).toMatchObject({ ok: true, result: { scope: 'none' } })
    expect(gateway.approval(grant.id)).toBeUndefined()
    expect(await call('check_snapshot')).toMatchObject({ reason: 'no-approval' })
    expect(await call('check_click', { ref: '1:2' })).toMatchObject({ reason: 'no-approval' })
  })

  it('zwei parallele Aufrufe derselben Bindung öffnen genau eine Ansicht', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const { call } = await r.connect(sessionA)
    const { gate, release } = deferred()
    r.setHold(gate)
    const both = Promise.all([call('open_dev_browser'), call('open_dev_browser', { prototype: kunden })])
    await vi.waitFor(() => expect(r.show).toHaveBeenCalledOnce())
    release()
    const [one, two] = await both
    expect(one).toMatchObject({ ok: true, result: { view: 'dv-1' } })
    expect(two).toMatchObject({ ok: true, result: { view: 'dv-1' } })
    expect(r.show).toHaveBeenCalledOnce()
  })

  it('gleichnamige Prototypen zweier Sessions bleiben getrennte Bindungen und Ansichten', async () => {
    const r = rig({
      [sessionA]: { [kunden]: target(kunden, 'prototype/kunden.html') },
      [sessionB]: { [vite]: target(vite, 'prototype/kunden.html') }
    })
    const a = await r.connect(sessionA)
    const b = await r.connect(sessionB)
    expect(await a.call('open_dev_browser')).toMatchObject({ result: { view: 'dv-1', prototype: kunden } })
    expect(await b.call('open_dev_browser')).toMatchObject({ result: { view: 'dv-2', prototype: vite } })
    expect(await a.call('dev_status')).toEqual({
      id: expect.any(Number),
      ok: true,
      result: { views: [{ view: 'dv-1', prototype: kunden, scope: 'none' }] }
    })
  })

  it('ein abgewiesenes Fenster liefert den Grund und bindet nichts', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    r.show.mockResolvedValueOnce({ reason: 'draft-open' })
    const { call } = await r.connect(sessionA)
    expect(await call('open_dev_browser')).toMatchObject({ reason: 'draft-open' })
    expect(await call('dev_status')).toMatchObject({ result: { views: [] } })
  })
})

describe('dev_status und dev_close (agent-driven-interactions/61)', () => {
  it('der Stand nennt Kennung, Prototyp, Umfang und Frist, keine Eingaben und keinen Inhalt', async () => {
    const r = rig({ [sessionA]: { [kunden]: { prototypeId: kunden, source: { kind: 'file', path: 'docs/a.html' } } } })
    const { grant, call } = await r.connect(sessionA)
    await call('open_dev_browser')
    r.gateway.approve(grant.id, 'observe')
    const status = await call('dev_status')
    expect(status).toMatchObject({
      ok: true,
      result: { views: [{ view: 'dv-1', prototype: kunden, scope: 'observe', expiresAt: '1970-01-01T00:15:01.000Z' }] }
    })
    const text = JSON.stringify(status)
    for (const secret of [SECRET_INPUT, SECRET_DOCUMENT, 'docs/a.html']) expect(text).not.toContain(secret)
    expect(await call('dev_status', { draft: SECRET_INPUT })).toMatchObject({ reason: 'invalid' })
  })

  it('dev_close entzieht nur den eigenen Zugriff; die Bindung der anderen Session bleibt', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) }, [sessionB]: { [vite]: target(vite) } })
    const a = await r.connect(sessionA)
    const b = await r.connect(sessionB)
    await a.call('open_dev_browser')
    await b.call('open_dev_browser')
    r.gateway.approve(a.grant.id, 'test')
    r.gateway.approve(b.grant.id, 'test')
    expect(await a.call('dev_close', { view: 'dv-2' })).toMatchObject({ result: { closed: 0 } })
    expect(r.gateway.approval(a.grant.id)).toMatchObject({ state: 'active' })
    expect(await a.call('dev_close')).toMatchObject({ result: { closed: 1 } })
    expect(r.gateway.approval(a.grant.id)).toMatchObject({ state: 'ended', end: 'revoked' })
    expect(await a.call('dev_status')).toMatchObject({ result: { views: [] } })
    expect(r.gateway.approval(b.grant.id)).toMatchObject({ state: 'active' })
    expect(await b.call('dev_status')).toMatchObject({ result: { views: [{ view: 'dv-2' }] } })
  })

  it('dev_close einer von zwei eigenen Ansichten lässt die Freigabe; mit der letzten endet sie', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden), [vite]: target(vite) } })
    const a = await r.connect(sessionA)
    await a.call('open_dev_browser', { prototype: kunden })
    await a.call('open_dev_browser', { prototype: vite })
    r.gateway.approve(a.grant.id, 'observe')
    expect(await a.call('dev_close', { view: 'dv-1' })).toMatchObject({ result: { closed: 1 } })
    expect(r.gateway.approval(a.grant.id)).toMatchObject({ state: 'active' })
    expect(r.closeCheck).not.toHaveBeenCalled()
    expect(await a.call('dev_close', { view: 'dv-2' })).toMatchObject({ result: { closed: 1 } })
    expect(r.gateway.approval(a.grant.id)).toMatchObject({ state: 'ended', end: 'revoked' })
    // Mit der letzten eigenen Ansicht schließt auch der Prüftab dieser Identität (62), nur ihrer.
    expect(r.closeCheck.mock.calls).toEqual([[a.grant.id]])
  })

  it('das Ende der Verbindung nimmt nur die eigenen Bindungen, auch ein Öffnen, das noch läuft', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) }, [sessionB]: { [vite]: target(vite) } })
    const a = await r.connect(sessionA)
    const b = await r.connect(sessionB)
    await b.call('open_dev_browser')
    const { gate, release } = deferred()
    r.setHold(gate)
    const late = a.call('open_dev_browser')
    await vi.waitFor(() => expect(r.show).toHaveBeenCalledTimes(2))
    a.peer.closed()
    release()
    expect(await late).toMatchObject({ reason: 'revoked' })
    expect(await b.call('dev_status')).toMatchObject({ result: { views: [{ view: 'dv-1', prototype: vite }] } })
  })

  it('Verbindungsende während der Suche nach dem Ziel: nichts wird gezeigt oder gebunden (A7)', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const a = await r.connect(sessionA)
    const { gate, release } = deferred()
    r.setTargetHold(gate)
    const late = a.call('open_dev_browser')
    await vi.waitFor(() => expect(r.sessionTarget).toHaveBeenCalledTimes(1))
    a.peer.closed()
    release()
    expect(await late).toMatchObject({ reason: 'revoked' })
    expect(r.show).not.toHaveBeenCalled()
    expect(r.released).not.toHaveBeenCalled()
  })

  it('gezeigt, aber inzwischen widerrufen: Das Fenster gibt die Nutzeransicht wieder frei (A7)', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const a = await r.connect(sessionA)
    const { gate, release } = deferred()
    r.setHold(gate)
    const late = a.call('open_dev_browser')
    await vi.waitFor(() => expect(r.show).toHaveBeenCalledTimes(1))
    a.peer.closed()
    release()
    expect(await late).toMatchObject({ reason: 'revoked' })
    expect(r.released.mock.calls).toEqual([[env, kunden, 'dv-1']])
  })

  it('Widerruf der Identität (neuer Start, Nutzer) beendet die Bindungen wie ein Verbindungsende, je Bindung einmal (I10)', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const a = await r.connect(sessionA)
    await a.call('open_dev_browser')
    r.gateway.revoke(a.grant.id, 'superseded')
    expect(r.released.mock.calls).toEqual([[env, kunden, 'dv-1']])
    a.peer.closed()
    expect(r.released).toHaveBeenCalledTimes(1)
  })

  it('der Prüfnachweis gilt nur mit Bindung: ohne sie keine Fassung, wie auf dem alten Studio-Weg (A9)', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const a = await r.connect(sessionA)
    // Der Prüftab fragt die Fassung auch ohne Bindung (ein Beleg auf dem alten Weg): Das legt keine an.
    r.versions.evidenced(versionKey(a.grant.id, kunden))
    expect(r.dev.checkedVersion(a.grant.id, kunden)).toBeUndefined()
    await a.call('open_dev_browser')
    expect(r.dev.checkedVersion(a.grant.id, kunden)).toBe(1)
    expect(r.dev.checkedVersion(a.grant.id, vite)).toBeUndefined()
    await a.call('dev_close')
    expect(r.dev.checkedVersion(a.grant.id, kunden)).toBeUndefined()
  })

  it('kein Aufruf des Dev-Browsers stellt ein neues Token aus oder ersetzt die Identität (kein zweiter Schreiber)', async () => {
    const r = rig({ [sessionA]: { [kunden]: target(kunden) } })
    const issue = vi.spyOn(r.gateway, 'issue')
    const revoke = vi.spyOn(r.gateway, 'revoke')
    const { grant, call } = await r.connect(sessionA)
    issue.mockClear()
    await call('open_dev_browser')
    await call('open_dev_browser')
    await call('dev_status')
    await call('dev_close')
    expect(issue).not.toHaveBeenCalled()
    expect(revoke).not.toHaveBeenCalled()
    expect(r.gateway.live(grant.id)).toBe(true)
  })
})
