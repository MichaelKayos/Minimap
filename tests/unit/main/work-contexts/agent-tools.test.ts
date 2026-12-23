import { describe, expect, it, vi } from 'vitest'
import { createAgentTools, createWorkContexts, recipientOf } from '@src/main/work-contexts'
import type { Identity } from '@src/main/work-contexts/sessions'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { Broadcast } from '@src/main/page/publish'
import type { ToolCaller, ToolChannel } from '@src/shared/work-contexts/agent-tools'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ordner ohne Repository, je ein eigenes Projekt. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const env = '/projekt/a'
const user = { kind: 'user' } as const
const goal = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'goal', text: 'Ziel' }
const task = { id: 'a1b2c3d4-0000-4000-8000-000000000001', section: 'open-tasks', text: 'P1 Prüfen' }
const test = { id: 'a1b2c3d4-0000-4000-8000-000000000002', section: 'tests', text: 'rot' }
const note = { id: 'a1b2c3d4-0000-4000-8000-000000000003', section: 'notes', text: 'privat' }
const denied = (cause: string) => ({ reason: 'denied', cause })
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

/** Zwei qualifizierte Adapter als Fakes: dieselbe Schicht, je eigene Session und Konto. */
const ADAPTERS: Identity[] = [
  { sessionId: 's-codex', providerId: 'codex', accountId: 'konto-a' },
  { sessionId: 's-claude', providerId: 'claude', accountId: 'konto-b' }
]

/** Ein Stand nach der Vorlage „feature“ mit privatem Abschnitt `notes`, freigegeben für die Session. */
async function setup(identity: Identity, options: { channel?: ToolChannel; use?: 'target' | 'source' } = {}) {
  let clock = 1000
  const contexts = createWorkContexts(
    memoryWorkContextStore(() => clock),
    files,
    () => clock
  )
  const own = contexts.as(user)
  const made = valueOf(
    await own.create(env, {
      operationId: crypto.randomUUID(),
      title: 'Stand',
      entries: [goal, task, test, note],
      provenance: { origin: 'user' },
      template: 'feature'
    })
  )
  const grant = valueOf(
    await contexts.grant(env, made.id, {
      scope: 'session',
      use: options.use ?? 'target',
      recipient: recipientOf(identity)
    })
  )
  clock += 10
  const broadcast = vi.fn() as unknown as Broadcast & ReturnType<typeof vi.fn>
  const bindings = new Map([[identity.sessionId, identity]])
  const tools = createAgentTools({
    contexts,
    bindingOf: (environment, session) => (environment === env ? bindings.get(session) : undefined),
    channel: async () => options.channel ?? 'confirmed',
    broadcast
  })
  let calls = 0
  /** Ein Aufruf aus dem laufenden Auftrag dieser Session; je Aufruf eine neue Kennung beim Anbieter. */
  const caller = (change: Partial<ToolCaller> = {}): ToolCaller => ({
    environment: env,
    sessionId: identity.sessionId,
    call: `call-${++calls}`,
    ...change
  })
  /** Die Bindung der Session ändert sich, etwa nach einem Kontowechsel; der Aufruf nennt nur die Session. */
  const rebind = (change: Partial<Identity>) => bindings.set(identity.sessionId, { ...identity, ...change })
  return { contexts, own, id: made.id, grant, tools, caller, rebind, broadcast, tick: () => (clock += 10) }
}

describe.each(ADAPTERS)('Werkzeuge für Arbeitsstände über $providerId (Ticket 66)', (identity) => {
  it('listet, liest, lädt gezielt nach und ruft die Historie ab, nur mit freigegebenen Abschnitten', async () => {
    const { tools, caller, id } = await setup(identity)
    expect(await tools.offer(caller())).toEqual({
      channel: 'confirmed',
      operations: ['list', 'read', 'load', 'suggest', 'progress', 'history'],
      text: 'available'
    })
    expect(await tools.call(caller(), { op: 'list' })).toMatchObject({ value: [{ id }] })
    const read = valueOf(await tools.call(caller(), { op: 'read', id })) as { entries: { section: string }[] }
    // `notes` ist kein Abschnitt der Vorlage und darum privat.
    expect(read.entries.map((entry) => entry.section)).toEqual(['goal', 'open-tasks', 'tests'])
    expect(await tools.call(caller(), { op: 'load', id, sections: ['tests', 'notes'] })).toMatchObject({
      value: { id, revision: 1, entries: [test] }
    })
    expect(await tools.call(caller(), { op: 'history', id })).toMatchObject({ value: [{ revision: 1 }] })
  })

  it('hält einen heute privaten Abschnitt auch in einer älteren Fassung zurück', async () => {
    const { tools, caller, id, contexts, own } = await setup(identity)
    valueOf(
      await own.update(env, id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: goal.id, text: 'neues Ziel' }],
        provenance: { origin: 'user' }
      })
    )
    valueOf(await contexts.setSectionRight(env, id, { section: 'goal', role: 'private', confirm: true, export: false }))
    expect(await tools.call(caller(), { op: 'load', id, sections: ['goal'], revision: 1 })).toMatchObject({
      value: { id, revision: 1, entries: [] }
    })
  })

  it('reicht Vorschläge und Fortschritt nach den Rechten ein und meldet offenen Editoren beides', async () => {
    const { tools, caller, id, own, broadcast } = await setup(identity)
    const suggested = valueOf(
      await tools.call(caller(), {
        op: 'suggest',
        id,
        base: 1,
        changes: [{ kind: 'edit', id: goal.id, text: 'besseres Ziel' }]
      })
    ) as { applied: number; suggestions: unknown[] }
    expect(suggested).toMatchObject({ revision: 1, applied: 0, suggestions: [{ section: 'goal' }] })
    expect(broadcast).toHaveBeenLastCalledWith(
      expect.objectContaining({ channel: 'work-contexts.suggestions-changed' }),
      { id, at: expect.any(Number) }
    )
    // Erledigt: offene Aufgaben dürfen nur Vorschläge sein, erledigte und Tests gelten direkt.
    const reported = valueOf(
      await tools.call(caller(), { op: 'progress', id, base: 1, done: [task.id], tests: ['grün'] })
    ) as { revision: number; applied: number; suggestions: { section: string }[] }
    expect(reported).toMatchObject({ revision: 2, applied: 2 })
    expect(reported.suggestions.map((item) => item.section)).toEqual(['open-tasks'])
    expect(broadcast).toHaveBeenCalledWith(expect.objectContaining({ channel: 'work-contexts.changed' }), {
      id,
      revision: 2
    })
    const now = valueOf(await own.read(env, id))
    expect(now.entries.filter((entry) => entry.section === 'done-tasks').map((entry) => entry.text)).toEqual(['Prüfen'])
    expect(now.entries.find((entry) => entry.id === task.id)).toEqual(task)
  })

  it('wirkt bei wiederholtem Aufruf mit derselben Kennung nur einmal', async () => {
    const { tools, caller, id, own } = await setup(identity)
    const once = caller()
    const first = await tools.call(once, { op: 'progress', id, base: 1, tests: ['grün'] })
    expect(await tools.call(once, { op: 'progress', id, base: 1, tests: ['grün'] })).toEqual(first)
    expect(valueOf(await own.read(env, id)).revision).toBe(2)
  })

  it('meldet eine erledigte Aufgabe nicht doppelt, solange ihre Entfernung als Vorschlag wartet', async () => {
    const { tools, caller, id, own } = await setup(identity)
    valueOf(await tools.call(caller(), { op: 'progress', id, base: 1, done: [task.id] }))
    const again = await tools.call(caller(), { op: 'progress', id, base: 2, done: [task.id] })
    expect(again).toEqual({ value: { revision: 2, applied: 0, suggestions: [] } })
    const now = valueOf(await own.read(env, id))
    expect(now.entries.filter((entry) => entry.section === 'done-tasks')).toHaveLength(1)
  })

  it('weist falsches Konto, fremde Instanz und unbekannte Session über jede Operation ab', async () => {
    const { tools, caller, id, rebind } = await setup(identity)
    const calls = [
      { op: 'read', id },
      { op: 'load', id, sections: ['goal'], revision: 1 },
      { op: 'history', id },
      { op: 'suggest', id, base: 1, changes: [{ kind: 'edit', id: goal.id, text: 'x' }] },
      { op: 'progress', id, base: 1, tests: ['x'] }
    ]
    for (const change of [{ accountId: 'anderes-konto' }, { providerId: 'andere-instanz' }]) {
      rebind(change)
      for (const input of calls) expect(await tools.call(caller(), input)).toEqual(denied('identity-changed'))
      // Die Liste nennt nur, was der Empfänger sehen darf: nichts.
      expect(await tools.call(caller(), { op: 'list' })).toEqual({ value: [] })
    }
    rebind({})
    for (const input of calls)
      expect(await tools.call(caller({ sessionId: 'unbekannt' }), input)).toEqual(denied('unclear-identity'))
    // Aus einem anderen Ordner gibt es weder Bindung noch diesen Stand.
    expect(await tools.call(caller({ environment: '/projekt/b' }), calls[0])).toEqual({ reason: 'not-found' })
    expect(await tools.call(caller({ sessionId: 'unbekannt' }), { op: 'list' })).toEqual({ value: [] })
  })

  it('stützt sich nach einem Widerruf beim nächsten Zugriff nicht mehr auf die Freigabe, auch nicht für alte Fassungen', async () => {
    const { tools, caller, id, contexts, grant, tick } = await setup(identity)
    valueOf(await tools.call(caller(), { op: 'read', id }))
    valueOf(await contexts.revoke(env, id, grant.id))
    tick()
    for (const input of [
      { op: 'read', id },
      { op: 'load', id, sections: ['goal'], revision: 1 },
      { op: 'history', id },
      { op: 'progress', id, base: 1, tests: ['x'] }
    ])
      expect(await tools.call(caller(), input)).toEqual(denied('revoked'))
  })

  it('weist Schreiben auf eine zusätzliche Quelle ab, Lesen bleibt', async () => {
    const { tools, caller, id } = await setup(identity, { use: 'source' })
    expect(await tools.call(caller(), { op: 'load', id, sections: ['tests'] })).toMatchObject({
      value: { entries: [test] }
    })
    expect(await tools.call(caller(), { op: 'progress', id, base: 1, tests: ['x'] })).toEqual(
      denied('source-read-only')
    )
    expect(
      await tools.call(caller(), { op: 'suggest', id, base: 1, changes: [{ kind: 'edit', id: goal.id, text: 'x' }] })
    ).toEqual(denied('source-read-only'))
  })

  it('behandelt eine veraltete Basis wie im Editor: derselbe Konflikt, nichts wird überschrieben', async () => {
    /** Der Nutzer ändert den Testeintrag; danach schreibt ein zweiter Schreiber auf Basis 1. */
    async function stale(write: (context: Awaited<ReturnType<typeof setup>>) => Promise<unknown>) {
      const context = await setup(identity)
      valueOf(
        await context.own.update(env, context.id, {
          operationId: crypto.randomUUID(),
          base: 1,
          changes: [{ kind: 'edit', id: test.id, text: 'vom Nutzer' }],
          provenance: { origin: 'user' }
        })
      )
      await write(context)
      const now = valueOf(await context.own.read(env, context.id))
      return {
        text: now.entries.find((entry) => entry.id === test.id)?.text,
        conflicts: now.conflicts.map(({ entryId, base, proposal }) => ({ entryId, base, proposal }))
      }
    }
    const change = { kind: 'edit' as const, id: test.id, text: 'zweite Fassung', base: 1 }
    const viaTool = await stale(({ tools, caller, id }) =>
      tools.call(caller(), { op: 'suggest', id, base: 1, changes: [change] })
    )
    const viaEditor = await stale(({ own, id }) =>
      own.update(env, id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [change],
        provenance: { origin: 'user' }
      })
    )
    expect(viaTool).toEqual(viaEditor)
    expect(viaTool).toMatchObject({ text: 'vom Nutzer', conflicts: [{ entryId: test.id, base: 1 }] })
  })

  it('liest Eingaben mit Schema: Identitätsangaben in der Eingabe gelten nicht', async () => {
    const { tools, caller, id } = await setup(identity)
    expect(await tools.call(caller(), { op: 'read', id, session: 'andere', account: 'konto-x' })).toEqual({
      reason: 'invalid'
    })
    expect(await tools.call(caller(), { op: 'progress', id, base: 1 })).toEqual({ reason: 'invalid' })
    expect(await tools.call(caller(), { op: 'löschen', id })).toEqual({ reason: 'invalid' })
  })
})

describe('Ohne bestätigte Werkzeugfähigkeit bleibt der Textweg (Ticket 66)', () => {
  it.each(['unconfirmed', 'unsupported'] as const)(
    'bietet bei %s keine Operation an und schreibt nichts',
    async (channel) => {
      const { tools, caller, id, own, broadcast } = await setup(ADAPTERS[0]!, { channel })
      expect(await tools.offer(caller())).toEqual({ channel, operations: [], text: 'available' })
      for (const input of [{ op: 'list' }, { op: 'read', id }, { op: 'progress', id, base: 1, tests: ['x'] }])
        expect(await tools.call(caller(), input)).toEqual({ reason: 'unsupported' })
      expect(valueOf(await own.read(env, id)).revision).toBe(1)
      expect(broadcast).not.toHaveBeenCalled()
    }
  )
})
