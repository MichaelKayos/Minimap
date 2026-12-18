/**
 * Die Prüftab-Freigaben je Fenster (design-studio/20) mit dem echten Gateway:
 * nur der Prüftab des Fensters, nur auf einer gebundenen Identität; Ende durch
 * Widerruf, Schließen des Prüftabs und Ende des Fensters; die Identität bleibt (S10).
 */
import { describe, expect, it, vi } from 'vitest'
import { createCheckApprovals } from '@src/main/studio/check-approvals'
import { createToolGateway } from '@src/main/studio/tool-gateway'
import type { AbsolutePath } from '@src/shared/brands'
import type { BrowserHostEvent } from '@src/shared/browser'
import { studioCheck } from '@src/shared/contract/studio-check'
import { pathPlatformFor } from '@src/shared/path-containment'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '../../../fakes/session-id'

const env = 'C:\\projekt' as AbsolutePath
const session = sid('11111111-1111-4111-8111-111111111111')
const evidence = {
  finding: { kind: 'route' as const, route: '/' },
  passed: true,
  origin: 'http://localhost:5173',
  at: '2026-12-12T10:00:00.000Z',
  viewport: { width: 390, height: 844 }
}

async function setup() {
  let now = 1_000
  const gateway = createToolGateway({
    now: () => now,
    token: () => 'token',
    platform: pathPlatformFor('win32'),
    pidOf: async () => undefined,
    report: async () => ({ ok: true }),
    check: (grant, tool, input) => approvals.check(grant, tool, input),
    approvalEnded: (grant) => approvals.ended(grant)
  })
  const { grant } = gateway.issue({ key: 'k1', environment: env, root: env, session })
  const peer = gateway.connect()
  await peer.receive({ id: 1, op: 'redeem', token: 'token', pid: 1, ppid: 2, cwd: env })
  const hostListeners = new Set<(event: BrowserHostEvent) => void>()
  const scopeEnds: (() => void)[] = []
  const recordCheck = vi.fn()
  const run = vi.fn(async () => ({ ok: true as const, result: { passed: true }, evidence }))
  const approvals = createCheckApprovals({
    tool: {
      grantOf: (id, environment) => (id === session && environment === env ? grant.id : undefined),
      approvals: gateway,
      recordCheck
    },
    checkTab: (tabId) => (tabId === 'c1' ? { owner: { pageId: 1 } } : undefined),
    run,
    onHostEvent: (listener) => {
      hostListeners.add(listener)
      return { dispose: () => hostListeners.delete(listener) }
    },
    onScopeEnd: (_owner, done) => scopeEnds.push(done),
    timer: () => ({ dispose() {} })
  })
  const owner = fakePage(1)
  const states = () =>
    owner.send.mock.calls.filter(([channel]) => channel === studioCheck.changed.channel).map(([, value]) => value)
  const call = (tool: string, input: object = {}) => peer.receive({ id: 2, op: 'call', tool, input })
  return {
    gateway,
    grant,
    approvals,
    owner,
    states,
    call,
    run,
    recordCheck,
    hostEvent: (event: BrowserHostEvent) => hostListeners.forEach((listener) => listener(event)),
    endScope: () => scopeEnds.forEach((done) => done()),
    advance: (ms: number) => (now += ms)
  }
}

describe('Prüftab-Freigaben je Fenster (design-studio/20)', () => {
  it('nur der Prüftab dieses Fensters, nur auf einer gebundenen Identität', async () => {
    const { approvals, owner } = await setup()
    expect(approvals.approve(owner, { session, tabId: 't1', scope: 'observe' }, env)).toEqual({
      reason: 'no-check-tab'
    })
    expect(approvals.approve(fakePage(2), { session, tabId: 'c1', scope: 'observe' }, env)).toEqual({
      reason: 'no-check-tab'
    })
    const stranger = sid('22222222-2222-4222-8222-222222222222')
    expect(approvals.approve(owner, { session: stranger, tabId: 'c1', scope: 'observe' }, env)).toEqual({
      reason: 'no-identity'
    })
  })

  it('freigegeben: der Schritt läuft im Prüftab, der Beleg geht an den Auftrag', async () => {
    const { approvals, owner, states, call, run, recordCheck } = await setup()
    expect(approvals.approve(owner, { session, tabId: 'c1', scope: 'observe' }, env)).toEqual({ ok: true })
    expect(states().at(-1)).toMatchObject({ session, tabId: 'c1', scope: 'observe', state: 'active' })
    const task = 'ho-01m9j8wh4r6m9wcn36'
    expect(await call('check_expect', { kind: 'route', route: '/', task })).toMatchObject({ ok: true })
    expect(run).toHaveBeenCalledWith('c1', env, 'check_expect', expect.anything(), expect.any(Function))
    expect(recordCheck).toHaveBeenCalledWith(expect.objectContaining({ session }), task, evidence)
  })

  it('Widerrufen, Prüftab zu: Ende als Wort, danach keine Schritte; neue Freigabe mit anderem Umfang', async () => {
    const { approvals, owner, states, call, hostEvent, run } = await setup()
    approvals.approve(owner, { session, tabId: 'c1', scope: 'observe' }, env)
    approvals.revoke(owner)
    expect(states().at(-1)).toMatchObject({ state: 'ended', end: 'revoked' })
    expect(await call('check_snapshot')).toMatchObject({ reason: 'approval-revoked' })
    approvals.approve(owner, { session, tabId: 'c1', scope: 'test' }, env)
    expect(approvals.state(owner)).toMatchObject({ scope: 'test', state: 'active' })
    hostEvent({ kind: 'closed', tabId: 'c1' })
    expect(states().at(-1)).toMatchObject({ state: 'ended', end: 'tab' })
    expect(await call('check_click', { ref: '1:1' })).toMatchObject({ reason: 'approval-revoked' })
    expect(run).not.toHaveBeenCalled()
  })

  it('Ablauf: approval-expired; report_result bleibt der Identität', async () => {
    const { approvals, owner, call, advance } = await setup()
    approvals.approve(owner, { session, tabId: 'c1', scope: 'observe' }, env)
    advance(15 * 60_000 + 1)
    expect(await call('check_snapshot')).toMatchObject({ reason: 'approval-expired' })
    expect(approvals.state(owner)).toMatchObject({ state: 'ended', end: 'expired' })
  })

  it('Ende des Fensters mit laufender Freigabe beendet nur die Freigabe; report_result bleibt der Session (S10)', async () => {
    const { approvals, owner, gateway, grant, call, endScope } = await setup()
    approvals.approve(owner, { session, tabId: 'c1', scope: 'test' }, env)
    endScope()
    expect(gateway.live(grant.id)).toBe(true)
    expect(gateway.approval(grant.id)).toMatchObject({ state: 'ended', end: 'tab' })
    expect(await call('check_snapshot')).toMatchObject({ reason: 'approval-revoked' })
    expect(approvals.state(owner)).toBeNull()
  })

  it('Fenster in einer anderen Umgebung als die Session: keine Freigabe', async () => {
    const { approvals, owner } = await setup()
    const input = { session, tabId: 'c1', scope: 'observe' } as const
    expect(approvals.approve(owner, input, 'C:\\anderes' as AbsolutePath)).toEqual({ reason: 'no-identity' })
    expect(approvals.approve(owner, input, undefined)).toEqual({ reason: 'no-identity' })
  })

  it('Fenster zu nach dem Widerrufen: report_result bleibt der Session', async () => {
    const closed = await setup()
    closed.approvals.approve(closed.owner, { session, tabId: 'c1', scope: 'test' }, env)
    closed.approvals.revoke(closed.owner)
    closed.endScope()
    expect(closed.gateway.live(closed.grant.id)).toBe(true)
  })
})
