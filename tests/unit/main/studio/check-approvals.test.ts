/**
 * Die Prüftab-Freigaben je Fenster (design-studio/20) mit dem echten Gateway:
 * nur der Prüftab des Fensters, nur auf einer gebundenen Identität; Ende durch
 * Widerruf, Schließen des Prüftabs und Ende des Fensters; die Identität bleibt (S10).
 */
import { describe, expect, it, vi } from 'vitest'
import { createCheckApprovals } from '@src/main/studio/check-approvals'

type CheckApprovalRun = Parameters<typeof createCheckApprovals>[0]['run']
import { createToolGateway } from '@src/main/studio/tool-gateway'
import type { AbsolutePath } from '@src/shared/brands'
import type { BrowserHostEvent } from '@src/shared/browser'
import { studioCheck } from '@src/shared/contract/studio-check'
import { pathPlatformFor } from '@src/shared/path-containment'
import { checkStack } from '@tests/fakes/check-stack'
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
    check: (grant, tool, input, serial) => approvals.check(grant, tool, input, serial),
    approvalEnded: (grant) => approvals.ended(grant)
  })
  const { grant } = gateway.issue({ key: 'k1', environment: env, root: env, session })
  const peer = gateway.connect()
  await peer.receive({ id: 1, op: 'redeem', token: 'token', pid: 1, ppid: 2, cwd: env })
  const hostListeners = new Set<(event: BrowserHostEvent) => void>()
  const scopeEnds: (() => void)[] = []
  const recordCheck = vi.fn()
  const run = vi.fn<CheckApprovalRun>(async () => ({ ok: true as const, result: { passed: true }, evidence }))
  const discard = vi.fn(async () => {})
  const approvals = createCheckApprovals({
    tool: {
      grantOf: (id, environment) => (id === session && environment === env ? grant.id : undefined),
      approvals: gateway,
      recordCheck
    },
    checkTab: (tabId) => (tabId === 'c1' ? { owner: { pageId: 1 }, prototypeId: 'pr-01m9fht620fjwa6c2v' } : undefined),
    run,
    onHostEvent: (listener) => {
      hostListeners.add(listener)
      return { dispose: () => hostListeners.delete(listener) }
    },
    onScopeEnd: (_owner, done) => scopeEnds.push(done),
    timer: () => ({ dispose() {} }),
    discard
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
    discard,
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
    // Der Beleg trägt die geprüfte Fassung (agent-driven-interactions/63).
    expect(recordCheck).toHaveBeenCalledWith(expect.objectContaining({ session }), task, evidence, {
      prototype: 'pr-01m9fht620fjwa6c2v',
      version: 1
    })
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

type NewTool = 'check_fill' | 'check_select' | 'check_scroll' | 'dev_resize'
/** Je Werkzeug aus 62: eine gültige Eingabe, eine über der dokumentierten Grenze und ein mehrdeutiges oder unpassendes Ziel. */
const MATRIX: Record<NewTool, { valid: object; overLimit: object; target: object; targetResult: object }> = {
  check_fill: {
    valid: { ref: '1:2', text: 'Ada' },
    overLimit: { ref: '1:2', text: 'x'.repeat(2001) },
    target: { ref: '1:3', text: 'geheim' },
    targetResult: { failed: 'failed' }
  },
  check_select: {
    valid: { ref: '1:4', label: 'Österreich' },
    overLimit: { ref: '1:4', label: 'x'.repeat(201) },
    target: { ref: '1:4', label: 'Schweiz' },
    targetResult: { failed: 'failed' }
  },
  check_scroll: {
    valid: { ref: '1:2', pixels: 120 },
    overLimit: { ref: '1:2', pixels: 2001 },
    target: { ref: '1:5', pixels: 120 },
    targetResult: { failed: 'hidden' }
  },
  dev_resize: {
    valid: { width: 1024 },
    overLimit: { width: 1921 },
    target: { width: 1024, tabId: 'u1' },
    targetResult: {}
  }
}
const ROWS = (Object.keys(MATRIX) as NewTool[]).flatMap((tool) =>
  (['none', 'observe', 'test'] as const).map((scope) => ({ tool, scope }))
)

describe('Testmatrix check_fill, check_select, check_scroll, dev_resize (agent-driven-interactions/62)', () => {
  it.each(ROWS)('$tool mit Freigabe $scope', async ({ tool, scope }) => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    if (scope !== 'none') stack.approve(scope)
    await call('check_snapshot')
    const cases = MATRIX[tool]
    const answers = [await call(tool, cases.valid), await call(tool, cases.overLimit), await call(tool, cases.target)]
    if (scope === 'none') {
      expect(answers.map((answer) => ('reason' in answer ? answer.reason : 'ok'))).toEqual(Array(3).fill('no-approval'))
      expect(stack.inputs()).toEqual([])
      return
    }
    if (scope === 'observe') {
      expect(answers.map((answer) => ('reason' in answer ? answer.reason : 'ok'))).toEqual(
        Array(3).fill('outside-scope')
      )
      expect(stack.inputs()).toEqual([])
      return
    }
    expect(answers[0]).toMatchObject({ ok: true })
    expect(answers[1]).toMatchObject({ reason: 'invalid' })
    if (tool === 'dev_resize') expect(answers[2]).toMatchObject({ reason: 'invalid' })
    else expect(answers[2]).toMatchObject({ ok: true, result: cases.targetResult })
    // Genau die gültige Eingabe erreichte den Prüftab, keine andere und nie die Nutzeransicht.
    expect(stack.inputs()).toHaveLength(1)
    expect(stack.inputs()[0]).toMatch(/^interact c1 /)
    expect(JSON.stringify(answers)).not.toContain('Ada')
    // Eingaben im Prüftab sind keine Belege und keine Antworten: Der Auftrag bekommt nichts.
    expect(stack.recordCheck).not.toHaveBeenCalled()
  })
})

describe('Bindung je Aufruf: Verweis, Sitzung, Dokumentstand, Freigabe (agent-driven-interactions/62)', () => {
  it('nur Verweise aus dem letzten Ausschnitt dieser Freigabe; ein neuer Grant erbt keine', async () => {
    const stack = await checkStack(session, env)
    const first = await stack.start()
    stack.approve('test')
    expect(await first.call('check_fill', { ref: '1:2', text: 'Ada' })).toMatchObject({
      result: { failed: 'stale-document' }
    })
    await first.call('check_snapshot')
    expect(await first.call('check_fill', { ref: '1:2', text: 'Ada' })).toMatchObject({ result: { filled: true } })
    // Neue Freigabe desselben Grants: Die alten Verweise gelten nicht mehr.
    stack.approve('test')
    expect(await first.call('check_fill', { ref: '1:2', text: 'Ada' })).toMatchObject({
      result: { failed: 'stale-document' }
    })
    // Neuer Start der Session: alter Grant ersetzt, neuer ohne Verweise.
    const second = await stack.start()
    expect(await first.call('check_snapshot')).toMatchObject({ reason: 'superseded' })
    stack.approve('test')
    expect(await second.call('check_click', { ref: '1:1' })).toMatchObject({ result: { failed: 'stale-document' } })
    expect(stack.inputs()).toEqual(['interact c1 type 2 3'])
  })

  it('nach Widerruf weist der Host den alten Grant ab, auch mit gültigem Verweis', async () => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    stack.approve('test')
    await call('check_snapshot')
    stack.approvals.revoke(stack.owner)
    expect(await call('check_fill', { ref: '1:2', text: 'Ada' })).toEqual({ id: 1, reason: 'approval-revoked' })
    expect(stack.inputs()).toEqual([])
  })

  it('Lesen und testen gilt höchstens 15 Minuten', async () => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    stack.approve('test')
    await call('check_snapshot')
    stack.advance(15 * 60_000)
    expect(await call('check_scroll', { ref: '1:2', pixels: 10 })).toMatchObject({ ok: true })
    stack.advance(1)
    expect(await call('check_scroll', { ref: '1:2', pixels: 10 })).toMatchObject({ reason: 'approval-expired' })
    expect(stack.inputs()).toHaveLength(1)
  })

  type Interrupt = (stack: Awaited<ReturnType<typeof checkStack>>, peer: { closed(): void }) => void
  const INTERRUPTS: { name: string; interrupt: Interrupt; reason: string }[] = [
    {
      name: 'Ablauf nach 15 Minuten',
      interrupt: (stack) => stack.advance(15 * 60_000 + 1),
      reason: 'approval-expired'
    },
    { name: 'Widerruf', interrupt: (stack) => stack.approvals.revoke(stack.owner), reason: 'approval-revoked' },
    {
      name: 'Widerruf und neue Freigabe',
      interrupt: (stack) => {
        stack.approvals.revoke(stack.owner)
        stack.approve('test')
      },
      reason: 'approval-revoked'
    },
    { name: 'Verbindungsende', interrupt: (_stack, peer) => peer.closed(), reason: 'approval-revoked' },
    { name: 'Tabverlust', interrupt: (stack) => void stack.host.close('c1'), reason: 'approval-revoked' },
    { name: 'Absturz des Prüftabs', interrupt: (stack) => stack.host.crash('c1'), reason: 'approval-revoked' }
  ]

  it.each(INTERRUPTS)(
    '$name zwischen Prüfung und Ausführung: keine Eingabe, kein Ergebnis, kein Beleg',
    async ({ interrupt, reason }) => {
      const stack = await checkStack(session, env)
      const { call, peer } = await stack.start()
      stack.approve('test')
      await call('check_snapshot')
      const release = stack.host.hold()
      const typing = call('check_fill', { ref: '1:2', text: 'Ada' })
      await new Promise((resolve) => setTimeout(resolve, 0))
      interrupt(stack, peer)
      release()
      expect(await typing).toEqual({ id: 1, reason })
      expect(stack.inputs()).toEqual([])
      expect(stack.recordCheck).not.toHaveBeenCalled()
    }
  )

  it('verspätetes Ergebnis einer Erwartung geht nicht hinaus und wird keinem neueren Lauf zugeordnet', async () => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    stack.approve('observe')
    const task = 'ho-01m9j8wh4r6m9wcn36'
    const release = stack.host.hold()
    const expecting = call('check_expect', { kind: 'visible', name: 'Speichern', task })
    await new Promise((resolve) => setTimeout(resolve, 0))
    stack.approvals.revoke(stack.owner)
    stack.approve('observe')
    release()
    expect(await expecting).toEqual({ id: 1, reason: 'approval-revoked' })
    expect(stack.recordCheck).not.toHaveBeenCalled()
    expect(await call('check_expect', { kind: 'visible', name: 'Speichern', task })).toMatchObject({ ok: true })
    expect(stack.recordCheck).toHaveBeenCalledTimes(1)
  })

  it('neue Dokumentgeneration während des Schritts: der Ausschnitt kommt nicht zurück', async () => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    stack.approve('test')
    const release = stack.host.hold()
    const reading = call('check_snapshot')
    await new Promise((resolve) => setTimeout(resolve, 0))
    stack.host.follow('c1', { kind: 'url', origin: 'http://localhost:5173', route: '/kunden/2' })
    release()
    expect(await reading).toMatchObject({ ok: true, result: { failed: 'stale-document' } })
    // Ohne gelieferten Ausschnitt gibt es keine Verweise des neuen Dokuments.
    expect(await call('check_fill', { ref: '2:2', text: 'Ada' })).toMatchObject({
      result: { failed: 'stale-document' }
    })
    expect(stack.inputs()).toEqual([])
  })

  it('dev_close: Freigabe endet als Widerruf und der Prüftab schließt, die Nutzeransicht bleibt', async () => {
    const stack = await checkStack(session, env)
    const { grant } = await stack.start()
    stack.approve('test')
    stack.approvals.close(grant.id)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(stack.approvals.state(stack.owner)).toMatchObject({ state: 'ended', end: 'revoked' })
    expect(stack.host.tabs().map(({ tabId }) => tabId)).toEqual(['u1'])
  })

  it('dev_close nach dem Widerruf durch den Nutzer lässt den Prüftab beim Nutzer', async () => {
    const stack = await checkStack(session, env)
    const { grant } = await stack.start()
    stack.approve('test')
    stack.approvals.revoke(stack.owner)
    stack.approvals.close(grant.id)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(stack.host.tabs().map(({ tabId }) => tabId)).toEqual(['c1', 'u1'])
  })
})

describe('Verspätete Aufnahme (agent-driven-interactions/62, 63)', () => {
  it('eine Aufnahme nach dem Widerruf geht nicht hinaus und wird aus der Ablage gelöscht', async () => {
    const rig = await setup()
    rig.approvals.approve(rig.owner, { session, tabId: 'c1', scope: 'observe' }, env)
    let finish!: () => void
    const captured = { ...evidence, finding: { kind: 'capture' as const, capture: 'cp-01maa520dt8p3krkkp' } }
    rig.run.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ ok: true, result: { capture: 'cp-01maa520dt8p3krkkp' }, evidence: captured })
        })
    )
    const capturing = rig.call('check_capture')
    await new Promise((resolve) => setTimeout(resolve, 0))
    rig.approvals.revoke(rig.owner)
    finish()
    expect(await capturing).toEqual({ id: 2, reason: 'approval-revoked' })
    expect(rig.recordCheck).not.toHaveBeenCalled()
    expect(rig.discard).toHaveBeenCalledWith(env, 'cp-01maa520dt8p3krkkp')
  })
})
