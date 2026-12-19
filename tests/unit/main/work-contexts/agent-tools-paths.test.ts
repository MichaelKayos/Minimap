import { describe, expect, it } from 'vitest'
import { createAgentTools, createWorkContexts, recipientOf } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { capabilities as claudeCapabilities } from '@src/main/adapters/claude-native/request'
import { codexCapabilities } from '@src/main/adapters/codex/catalogue'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import type { NativeDraft } from '@src/shared/contract/native'
import { toolChannel, toolOffer } from '@src/shared/work-contexts/agent-tools'
import { BASE_ATTACHMENT, baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import { selected, sourceDigest } from '@src/shared/work-contexts/sources'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const env = '/projekt/a'
const identity = { sessionId: 's1', providerId: 'claude', accountId: 'konto' }
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
const caller = (call: string) => ({ environment: env, sessionId: identity.sessionId, call })

/** Werkzeuge über den echten Dienst; die Fähigkeit des Adapters bestimmt der Test. */
function toolsOf(contexts: ReturnType<typeof createWorkContexts>, channel: 'confirmed' | 'unsupported') {
  return createAgentTools({
    contexts,
    bindingOf: (environment, session) => (environment === env && session === identity.sessionId ? identity : undefined),
    channel: async () => channel
  })
}

describe('Werkzeuge und Quellen anderer Projekte (Ticket 66)', () => {
  it('lädt eine bestätigte Quelle eines anderen Projekts in ihrer festen Fassung und weist Schreiben ab', async () => {
    const contexts = createWorkContexts(memoryWorkContextStore(), files)
    const user = contexts.as({ kind: 'user' })
    const entries = [
      { id: crypto.randomUUID(), section: 'files', text: 'src/a.ts' },
      { id: crypto.randomUUID(), section: 'notes', text: 'privat' }
    ]
    const source = valueOf(
      await user.create('/projekt/c', {
        operationId: crypto.randomUUID(),
        title: 'C',
        entries,
        provenance: { origin: 'user' }
      })
    )
    const right = { section: 'files', role: 'read', confirm: true, export: false } as const
    valueOf(await contexts.setSectionRight('/projekt/c', source.id, right))
    valueOf(await contexts.linkSource(env, identity.sessionId, source.id))
    const tools = toolsOf(contexts, 'confirmed')
    const load = { op: 'load', id: source.id, sections: ['files', 'notes'] }
    // Ohne bestätigte Auswahl gibt es keine Freigabe für diese Quelle.
    expect(await tools.call(caller('c1'), load)).toEqual({ reason: 'denied', cause: 'no-grant' })
    const preview = valueOf(await contexts.sourcePreview(env, identity.sessionId, source.id))
    const digest = sourceDigest(preview.revision, selected(preview.sections, ['files']))
    const selection = { revision: preview.revision, sections: ['files'], digest }
    valueOf(await contexts.prepareSource(env, source.id, identity, selection))
    expect(await tools.call(caller('c2'), load)).toMatchObject({
      value: { id: source.id, revision: 1, entries: [entries[0]] }
    })
    valueOf(await contexts.chooseSource(env, identity.sessionId, source.id, { mode: 'fixed', revision: 1 }))
    expect(await tools.call(caller('c3'), { ...load, revision: 2 })).toEqual({ reason: 'invalid' })
    const write = { op: 'progress', id: source.id, base: 1, files: ['src/b.ts'] }
    expect(await tools.call(caller('c4'), write)).toEqual({ reason: 'not-found' })
    expect(valueOf(await user.read('/projekt/c', source.id)).revision).toBe(1)
  })
})

describe('Quellen im eigenen Projekt (Ticket 66)', () => {
  it('liest eine feste Quelle nur in ihrer Fassung und nur die bestätigten Abschnitte', async () => {
    const contexts = createWorkContexts(memoryWorkContextStore(), files)
    const user = contexts.as({ kind: 'user' })
    const tests = { id: crypto.randomUUID(), section: 'tests', text: 'rot' }
    const made = valueOf(
      await user.create(env, {
        operationId: crypto.randomUUID(),
        title: 'Quelle',
        entries: [{ id: crypto.randomUUID(), section: 'goal', text: 'Ziel' }, tests],
        provenance: { origin: 'user' },
        template: 'feature'
      })
    )
    valueOf(await contexts.linkSource(env, identity.sessionId, made.id))
    valueOf(await contexts.chooseSource(env, identity.sessionId, made.id, { mode: 'fixed', revision: 1 }))
    const preview = valueOf(await contexts.sourcePreview(env, identity.sessionId, made.id))
    const digest = sourceDigest(preview.revision, selected(preview.sections, ['tests']))
    valueOf(await contexts.prepareSource(env, made.id, identity, { revision: 1, sections: ['tests'], digest }))
    valueOf(
      await user.update(env, made.id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: tests.id, text: 'grün' }],
        provenance: { origin: 'user' }
      })
    )
    const tools = toolsOf(contexts, 'confirmed')
    // `goal` ist lesbar, aber nicht zum Nachladen bestätigt; die feste Fassung 1 bleibt maßgeblich.
    for (const input of [
      { op: 'read', id: made.id },
      { op: 'load', id: made.id, sections: ['goal', 'tests'] }
    ])
      expect(await tools.call(caller('r-' + input.op), input)).toMatchObject({
        value: { revision: 1, entries: [tests] }
      })
    expect(await tools.call(caller('r2'), { op: 'load', id: made.id, sections: ['tests'], revision: 2 })).toEqual({
      reason: 'invalid'
    })
    expect(await tools.call(caller('w'), { op: 'progress', id: made.id, base: 2, tests: ['x'] })).toEqual({
      reason: 'denied',
      cause: 'source-read-only'
    })
  })
})

describe('Fähigkeiten der vorhandenen Adapter (Ticket 66, Forschung 46)', () => {
  it('weisen Claude Code und Codex keine Werkzeuge für Arbeitsstände aus: es bleibt der Textweg', async () => {
    const rpc = {
      call: async () => ({ value: { data: [{ model: 'gpt-5', supportedReasoningEfforts: [] }] } })
    } as unknown as Rpc
    const claude = { value: claudeCapabilities(true, '2.1.0', true) }
    const codex = await codexCapabilities(rpc, '0.1.0', ['gpt-5'])
    for (const reply of [claude, codex]) {
      expect(toolChannel(reply)).toBe('unsupported')
      expect(toolOffer(toolChannel(reply))).toEqual({ channel: 'unsupported', operations: [], text: 'available' })
    }
    expect(toolChannel({ reason: 'offline' })).toBe('unsupported')
  })
})

describe('Der überprüfbare Textweg ohne Werkzeugfähigkeit (Ticket 66)', () => {
  it('legt den Grundkontext als Text dem gesendeten Auftrag bei, ohne Schreibweg und ohne weiteren Auftrag', async () => {
    const contexts = createWorkContexts(memoryWorkContextStore(), files)
    const user = contexts.as({ kind: 'user' })
    const goal = { id: crypto.randomUUID(), section: 'goal', text: 'Ziel' }
    const made = valueOf(
      await user.create(env, {
        operationId: crypto.randomUUID(),
        title: 'Stand',
        entries: [goal],
        provenance: { origin: 'user' },
        template: 'feature'
      })
    )
    const [structure, access] = [
      valueOf(await contexts.structure(env, made.id)),
      valueOf(await contexts.access(env, made.id))
    ]
    const digest = baseDigest(baseContext(made.entries, structure, access.sections))
    const attached = { revision: 1, digest }
    valueOf(await contexts.attachSession(env, made.id, identity, attached, true))
    const draft = {
      sessionId: identity.sessionId,
      commandId: 'c1',
      options: { model: 'm', effort: null, profile: 'read-only' },
      prompt: 'Weiter',
      references: [],
      workContext: { id: made.id, ...attached }
    } as unknown as NativeDraft
    const prepared = await contexts.gate.prepare({ entry: { environment: env }, snapshot: identity }, draft)
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments).toEqual([{ name: BASE_ATTACHMENT, text: expect.stringContaining('Ziel') }])
    await prepared.settle({ value: true })
    // Der Textweg gibt der Session keinen Werkzeugweg: Jeder Schreibversuch scheitert an der Fähigkeit.
    const tools = toolsOf(contexts, 'unsupported')
    const writes = [
      { op: 'suggest', id: made.id, base: 1, changes: [{ kind: 'edit', id: goal.id, text: 'x' }] },
      { op: 'progress', id: made.id, base: 1, tests: ['grün'] }
    ]
    for (const [index, input] of writes.entries())
      expect(await tools.call(caller('w' + index), input)).toEqual({ reason: 'unsupported' })
    expect(valueOf(await user.read(env, made.id)).revision).toBe(1)
    expect(valueOf(await contexts.contributions(env, made.id)).suggestions).toEqual([])
    // Die Session erhielt eine Sessionfreigabe nur über „Mit Kontext senden“ (58), keine Dauerrechte.
    const grants = valueOf(await contexts.access(env, made.id)).grants
    // Sie ist ein Schreibziel (`target`): Allein die fehlende Werkzeugfähigkeit hält den Schreibweg zu.
    expect(grants.map(({ scope, use }) => [scope, use])).toEqual([['session', 'target']])
    expect(grants[0]).toMatchObject({ agent: recipientOf(identity).agent, account: 'konto' })
  })
})
