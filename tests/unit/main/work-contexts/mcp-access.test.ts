import { describe, expect, it, vi } from 'vitest'
import { createAgentTools, createMcpAccess, createWorkContexts, recipientOf } from '@src/main/work-contexts'
import type { Identity } from '@src/main/work-contexts/sessions'
import { MCP_REDEEM_WINDOW_MS } from '@src/shared/work-contexts/mcp-access'
import { absolutePath } from '@src/shared/brands'
import { workContexts } from '@src/shared/contract/work-contexts'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { files, env, user, goal, note, denied, valueOf, setup } from './mcp-seed'

describe('Lokaler MCP-Zugang (Ticket 69)', () => {
  it('lauscht ohne Aktivierung nicht, schreibt keine Datei und kennt keine Bindung', async () => {
    const { access, host, listen, writeConfig } = await setup()
    expect(await access.list(env)).toEqual([])
    expect(access.bindingOf(env, 't1')).toBeUndefined()
    expect(listen).not.toHaveBeenCalled()
    expect(writeConfig).not.toHaveBeenCalled()
    expect(host.configs.size).toBe(0)
    // Ohne Pipe erreicht kein MCP-Prozess Minimap.
    expect(() => host.connect()).toThrow()
  })

  it('aktiviert nur für eine Terminal-Session des Ordners und startet nur, wenn der Build einen MCP-Prozess starten kann', async () => {
    const { access, writeConfig } = await setup()
    expect(await access.activate(env, 'n1')).toEqual({ reason: 'not-terminal' })
    expect(await access.activate(absolutePath('/projekt/b'), 't1')).toEqual({ reason: 'not-terminal' })
    expect(writeConfig).not.toHaveBeenCalled()
    const packaged = createMcpAccess({
      contexts: createWorkContexts(
        memoryWorkContextStore(() => 1),
        files,
        () => 1
      ),
      host: { ...fakeLocalToolHost(), server: undefined },
      now: () => 1,
      token: () => 't',
      id: () => crypto.randomUUID(),
      platform: 'posix',
      terminalOf: async () => ({ instance: 'claude', cwd: env }),
      verify: async () => true
    })
    expect(await packaged.start(env, env)).toBeUndefined()
  })

  it('verbindet erst nach Einlösen mit passender Herkunft und nimmt das Token aus der Datei', async () => {
    const { access, host, tokenOf, process, changed, open } = await setup()
    const binding = valueOf(await open('t1'))
    expect(binding).toMatchObject({
      session: 't1',
      state: 'waiting',
      config: expect.stringMatching(/^\/daten\/studio-tool\/wc-.+\.json$/)
    })
    const token = tokenOf(binding)
    expect(access.bindingOf(env, 't1')).toBeUndefined()
    expect(await process(41).redeem(token)).toMatchObject({ reply: { bound: true } })
    expect(access.bindingOf(env, 't1')).toEqual({
      sessionId: 't1',
      providerId: 'mcp:claude',
      accountId: `mcp:${binding.id}`
    })
    // Der Pfad bleibt, damit die Session weiterläuft; das Token ist aus der Datei.
    expect(tokenOf(binding)).toBe('')
    expect(host.removed).toEqual([])
    expect(await access.list(env)).toEqual([{ id: binding.id, session: 't1', state: 'connected', created: 1000 }])
    expect(changed).toHaveBeenCalledWith(env)
  })

  it('führt eine ungeklärte Herkunft nicht zur Bindung: kein Werkzeug, das Token ist verbraucht', async () => {
    const { access, id, tokenOf, process, open } = await setup()
    const binding = valueOf(await open('t1'))
    const token = tokenOf(binding)
    const stranger = process(42)
    expect(await stranger.redeem(token)).toMatchObject({ reason: 'unverified' })
    expect(await stranger.call('read_work_context', { id })).toMatchObject({ reason: 'not-bound' })
    // Auch die richtige Session kann das verbrauchte Token nicht mehr einlösen.
    expect(await process(41).redeem(token)).toMatchObject({ reason: 'revoked' })
    expect(await process(41, '/anderswo').redeem('token-unbekannt')).toMatchObject({ reason: 'unknown-token' })
    expect(access.bindingOf(env, 't1')).toBeUndefined()
    expect(await access.grant(env, id, binding.id, 'target')).toEqual(denied('unclear-identity'))
  })

  it('weist einen fremden Arbeitsordner und ein abgelaufenes Token ab', async () => {
    const { access, tokenOf, process, tick, open } = await setup()
    const first = valueOf(await open('t1'))
    expect(await process(41, '/projekt/b').redeem(tokenOf(first))).toMatchObject({ reason: 'wrong-environment' })
    const second = valueOf(await open('t1'))
    const token = tokenOf(second)
    for (let i = 0; i * 10 <= MCP_REDEEM_WINDOW_MS; i += 1) tick()
    expect(await process(41).redeem(token)).toMatchObject({ reason: 'expired' })
    expect(await access.list(env)).toMatchObject([{ state: 'revoked' }, { state: 'expired' }])
  })

  it('vererbt nichts an eine zweite Verbindung oder ein zweites Terminal im selben Ordner', async () => {
    const { access, id, tokenOf, process, bound, open } = await setup()
    const { token, mcp } = await bound('t1')
    expect(await mcp.call('list_work_contexts')).toMatchObject({ reply: { value: [{ id }] } })
    // Dasselbe Token aus einem zweiten Prozess: Wiederholung, keine Bindung.
    const copy = process(41)
    expect(await copy.redeem(token)).toMatchObject({ reason: 'replay' })
    expect(await copy.call('list_work_contexts')).toMatchObject({ reason: 'not-bound' })
    // Das zweite Terminal hat keine Bindung und keine Freigabe.
    expect(access.bindingOf(env, 't2')).toBeUndefined()
    const other = valueOf(await open('t2'))
    const second = process(42)
    expect(await second.redeem(tokenOf(other))).toMatchObject({ reply: { bound: true } })
    expect(await second.call('read_work_context', { id })).toMatchObject({ reply: denied('no-grant') })
    expect(await second.call('list_work_contexts')).toMatchObject({ reply: { value: [] } })
  })

  it('lässt nach Widerruf den nächsten Zugriff scheitern, auch auf frühere und feste Fassungen', async () => {
    const { access, contexts, id, bound, tokenOf, process, open } = await setup()
    const { binding, mcp } = await bound('t1', 'source')
    expect(await mcp.call('load_work_context', { id, sections: ['goal'], revision: 1 })).toMatchObject({
      reply: { value: { id, revision: 1 } }
    })
    valueOf(await access.revoke(env, binding.id))
    for (const [tool, input] of [
      ['read_work_context', { id }],
      ['load_work_context', { id, sections: ['goal'], revision: 1 }],
      ['work_context_history', { id }],
      ['list_work_contexts', {}]
    ] as const)
      expect(await mcp.call(tool, input)).toMatchObject({ reason: 'revoked' })
    // Die Freigabe ist im Bestand widerrufen; eine neue Bindung derselben Session ist eine neue Identität.
    expect(valueOf(await contexts.access(env, id)).grants).toMatchObject([{ revoked: expect.any(Number) }])
    const again = valueOf(await open('t1'))
    const fresh = process(41)
    expect(await fresh.redeem(tokenOf(again))).toMatchObject({ reply: { bound: true } })
    for (const input of [
      { id, sections: ['goal'], revision: 1 },
      { id, sections: ['goal'] }
    ])
      expect(await fresh.call('load_work_context', input)).toMatchObject({ reply: denied('identity-changed') })
    expect(await fresh.call('work_context_history', { id })).toMatchObject({ reply: denied('identity-changed') })
  })

  it('lässt nach Widerruf der Freigabe im Bestand den nächsten Zugriff bei offener Verbindung scheitern', async () => {
    const { contexts, id, bound, tick } = await setup()
    const { mcp } = await bound('t1', 'source')
    const [grant] = valueOf(await contexts.access(env, id)).grants
    valueOf(await contexts.revoke(env, id, grant!.id))
    tick()
    for (const [tool, input] of [
      ['load_work_context', { id, sections: ['goal'], revision: 1 }],
      ['work_context_history', { id }],
      ['read_work_context', { id }]
    ] as const)
      expect(await mcp.call(tool, input)).toMatchObject({ reply: denied('revoked') })
  })

  it('beendet die Bindung samt Freigaben, wenn die Verbindung abbricht', async () => {
    const { access, contexts, id, bound, broadcast } = await setup()
    const { mcp } = await bound('t1')
    mcp.close()
    await vi.waitFor(async () => expect(await access.list(env)).toMatchObject([{ state: 'ended' }]))
    expect(access.bindingOf(env, 't1')).toBeUndefined()
    expect(valueOf(await contexts.access(env, id)).grants).toMatchObject([{ revoked: expect.any(Number) }])
    // Die Rechteansicht des Stands erfährt den Widerruf.
    expect(broadcast).toHaveBeenCalledWith(workContexts.accessChanged, { id, at: expect.any(Number) })
  })

  it('erteilt nach einem Widerruf in der Rechteansicht eine neue Freigabe, nicht die alte', async () => {
    const { access, contexts, id, bound, tick } = await setup()
    const { mcp, binding } = await bound('t1')
    const [old] = valueOf(await contexts.access(env, id)).grants
    valueOf(await contexts.revoke(env, id, old!.id))
    tick()
    const again = valueOf(await access.grant(env, id, binding.id, 'target'))
    expect(again.grant).not.toBe(old!.id)
    tick()
    expect(await mcp.call('read_work_context', { id })).toMatchObject({ reply: { value: { id } } })
  })

  it('löst über MCP das bisherige Schreibziel der Session ab und meldet es dessen Rechteansicht', async () => {
    const { access, contexts, id, bound, broadcast } = await setup()
    const { binding } = await bound('t1')
    const other = valueOf(
      await contexts.as(user).create(env, {
        operationId: crypto.randomUUID(),
        title: 'Zweiter',
        entries: [],
        provenance: { origin: 'user' }
      })
    )
    broadcast.mockClear()
    valueOf(await access.grant(env, other.id, binding.id, 'target'))
    expect(valueOf(await contexts.access(env, id)).grants.filter((grant) => grant.revoked === undefined)).toEqual([])
    expect(broadcast).toHaveBeenCalledWith(workContexts.accessChanged, { id, at: expect.any(Number) })
  })

  it('meldet den Widerruf verwaister Freigaben an die Rechteansicht', async () => {
    const { access, contexts, id, broadcast } = await setup()
    const recipient = {
      kind: 'agent',
      session: 'alt',
      instance: 'mcp:claude',
      agent: 'claude',
      account: 'mcp:weg'
    } as const
    valueOf(await contexts.grant(env, id, { scope: 'session', use: 'source', recipient }))
    await access.list(env)
    expect(valueOf(await contexts.access(env, id)).grants).toMatchObject([{ revoked: expect.any(Number) }])
    expect(broadcast).toHaveBeenCalledWith(workContexts.accessChanged, { id, at: expect.any(Number) })
  })

  it('ersetzt eine frühere Aktivierung derselben Session', async () => {
    const { tokenOf, process, open } = await setup()
    const first = valueOf(await open('t1'))
    const old = tokenOf(first)
    valueOf(await open('t1'))
    expect(await process(41).redeem(old)).toMatchObject({ reason: 'revoked' })
  })

  it('wertet gleiche JSON-RPC-IDs zweier Verbindungen als verschiedene Vorgänge', async () => {
    const { access, contexts, id, tokenOf, process, open } = await setup()
    valueOf(await contexts.setSectionRight(env, id, { section: 'tests', role: 'edit', confirm: false, export: true }))
    let revision = 1
    for (const round of [1, 2]) {
      const binding = valueOf(await open('t1'))
      const mcp = process(41)
      expect(await mcp.redeem(tokenOf(binding))).toMatchObject({ reply: { bound: true } })
      valueOf(await access.grant(env, id, binding.id, 'target'))
      await new Promise((done) => setTimeout(done, 0))
      const reply = (await mcp.call('report_work_context_progress', {
        id,
        base: revision,
        tests: [`Lauf ${round}`]
      })) as {
        reply: { value: { revision: number; applied: number } }
      }
      // Jede Verbindung beginnt bei ID 1; ohne eigene Kennung wäre der zweite Lauf eine Wiederholung.
      expect(reply.reply.value.applied).toBe(1)
      revision = reply.reply.value.revision
      mcp.close()
    }
    expect(revision).toBe(3)
  })

  it('kennt nur die eigenen Werkzeugnamen und liest die Eingabe mit Schema', async () => {
    const { id, bound } = await setup()
    const { mcp } = await bound('t1')
    expect(await mcp.call('delete_everything', { id })).toMatchObject({ reason: 'unknown-tool' })
    expect(await mcp.call('read_work_context', { id: 'kein-stand' })).toMatchObject({ reply: { reason: 'invalid' } })
  })
})

describe('Gleiche Rechte, gleiche Ergebnisse: nativ und MCP (Ticket 69)', () => {
  /** Ein Stand, eine Sessionfreigabe und ein Zugang je Weg; der Nutzer ändert danach den Stand. */
  async function both() {
    const mcp = await setup()
    const native: Identity = { sessionId: 'n1', providerId: 'codex', accountId: 'konto-a' }
    valueOf(await mcp.contexts.grant(env, mcp.id, { scope: 'session', use: 'target', recipient: recipientOf(native) }))
    const tools = createAgentTools({
      contexts: mcp.contexts,
      bindingOf: (environment, session) => (environment === env && session === 'n1' ? native : undefined),
      channel: async () => 'confirmed'
    })
    let calls = 0
    const viaNative = (input: object) => tools.call({ environment: env, sessionId: 'n1', call: `n-${++calls}` }, input)
    const { mcp: terminal } = await mcp.bound('t1')
    const viaMcp = async (tool: string, input: object) =>
      ((await terminal.call(tool, input)) as { reply: unknown }).reply
    return { ...mcp, viaNative, viaMcp }
  }
  /** Ohne die Kennungen, die je Vorgang und Weg neu entstehen. */
  const shape = (value: unknown) =>
    JSON.parse(
      JSON.stringify(value)
        .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<id>')
        .replace(/"(n1|t1|codex|mcp:claude|konto-a|mcp:<id>)"/g, '"<wer>"')
    ) as unknown

  it('liefert Liste, Lesen, Nachladen und Historie identisch', async () => {
    const { id, viaNative, viaMcp } = await both()
    expect(await viaMcp('list_work_contexts', {})).toEqual(await viaNative({ op: 'list' }))
    expect(await viaMcp('read_work_context', { id })).toEqual(await viaNative({ op: 'read', id }))
    const load = { id, sections: ['goal', 'notes'], revision: 1 }
    expect(await viaMcp('load_work_context', load)).toEqual(await viaNative({ op: 'load', ...load }))
    expect(await viaMcp('work_context_history', { id })).toEqual(await viaNative({ op: 'history', id }))
  })

  it('behandelt Vorschläge und Konflikte gleich', async () => {
    const { id, contexts, viaNative, viaMcp } = await both()
    const change = { id, base: 1, changes: [{ kind: 'edit', id: goal.id, text: 'besseres Ziel' }] }
    const native = await viaNative({ op: 'suggest', ...change })
    const viaTerminal = await viaMcp('suggest_work_context_change', change)
    expect(shape(viaTerminal)).toEqual(shape(native))
    expect(viaTerminal).toMatchObject({
      value: { revision: 1, applied: 0, suggestions: [{ section: 'goal', base: 1 }] }
    })
    // Der Nutzer ändert den Stand; beide reichen gegen die alte Fassung ein.
    valueOf(
      await contexts.as(user).update(env, id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: goal.id, text: 'Ziel des Nutzers' }],
        provenance: { origin: 'user' }
      })
    )
    const stale = { id, base: 1, changes: [{ kind: 'edit', id: goal.id, text: 'veraltet' }], propose: true }
    const staleMcp = await viaMcp('suggest_work_context_change', stale)
    // Gegen die alte Fassung: kein stilles Überschreiben, sondern ein Vorschlag auf Basis 1 an Revision 2.
    expect(staleMcp).toMatchObject({ value: { revision: 2, applied: 0, suggestions: [{ section: 'goal', base: 1 }] } })
    expect(shape(staleMcp)).toEqual(shape(await viaNative({ op: 'suggest', ...stale })))
    // Privat bleibt privat, auf beiden Wegen.
    const privateNote = { id, base: 2, changes: [{ kind: 'edit', id: note.id, text: 'x' }] }
    expect(await viaMcp('suggest_work_context_change', privateNote)).toEqual(denied('private'))
    expect(await viaNative({ op: 'suggest', ...privateNote })).toEqual(denied('private'))
  })
})
