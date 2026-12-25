/**
 * `ecs.*` durch das echte Tor mit dem echten Register und dem Modell des Studios (studio-ecs/33): Vollständigkeit der
 * Handler, kein Wort über das Modell ohne Zugriff, höchstens eine Wirkung je Stand, alles ohne ein Fenster.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import {
  agentApiHandlers,
  createAccessRegister,
  createAgentApiGate,
  type AgentApiHandlerParts,
  type OperationHandlers
} from '@src/main/agent-api'
import { createEcsModel } from '@src/main/studio'
import type { Caller } from '@src/shared/agent-api/caller'
import { KERNEL_OPERATIONS, type KernelOperations } from '@src/shared/agent-api/kernel-operations'
import { agentApiReply, envelopeOf } from '@src/shared/agent-api/mcp-face'
import { absolutePath } from '@src/shared/brands'
import { callEcs } from '@src/shared/studio/ecs-operations'
import { emptyModel } from '@src/shared/studio/product-model'
import { agentId, clientId, codex, ownAgent, U } from '@tests/support/agent-api-example'
import { memoryAppData } from '@tests/fakes/app-data'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { noShow, noViews } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const V = absolutePath('/v')
const probe = { top: 95, second: 64, keyed: true }
const holder = { kind: 'client', clientId } as const

function setup(ecsModel?: AgentApiHandlerParts['ecsModel']) {
  const files = memoryFiles({})
  const update = vi.spyOn(files, 'update')
  const read = vi.spyOn(files, 'readText')
  const model = createEcsModel(files, jsonStudio(memoryAppData().appData))
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  // `noViews`: Kein Fenster ist offen.
  const handlers = agentApiHandlers({
    ...noShow,
    views: noViews,
    capture: fakeWindowCapture().capture,
    ecsModel: ecsModel ?? (() => model),
    autopilots: noProposals
  })
  const gate = createAgentApiGate({ operations: KERNEL_OPERATIONS, handlers, access })
  const ask = (operation: string, input: unknown = {}, caller: Caller = codex) =>
    gate.answer({ operation, caller, input })
  const stand = async () => {
    const view = await model.read(U)
    if ('reason' in view) throw new Error(view.reason)
    return view
  }
  return { access, ask, handlers, model, read, stand, update }
}

describe('Vollständigkeit', () => {
  it('jede Operation des Kerns hat genau einen Handler, keiner ist übrig', () => {
    const { handlers } = setup()
    expect(Object.keys(handlers).sort()).toEqual(KERNEL_OPERATIONS.map(({ id }) => id).sort())
  })

  it('Typ: fehlt ein Handler des echten Katalogs, scheitert das Übersetzen', () => {
    const { 'ecs.edit': _edit, ...rest } = setup().handlers
    // @ts-expect-error `ecs.edit` fehlt
    const missing: OperationHandlers<KernelOperations> = rest
    expect(Object.keys(missing)).not.toContain('ecs.edit')
  })

  it('eine unbekannte Operation des Bereichs ist unknown-operation, auch mit Zugriff', async () => {
    const { access, ask } = setup()
    access.grant(holder, U, 'control')
    await expect(ask('ecs.activate')).resolves.toEqual({ reason: 'unknown-operation' })
  })
})

describe('Zugriff', () => {
  it('ohne Stufe derselbe Grund, ob es ein Modell gibt oder nicht; gelesen und geschrieben wird nichts', async () => {
    const { ask, model, read, update } = setup()
    const inspect = () => ask('ecs.inspect', { id: 'studio:model' })
    await inspect()
    const before = await inspect()
    await model.setGap(U, { expected: null, gap: 32 })
    read.mockClear()
    update.mockClear()
    expect(before).toEqual({ reason: 'access-pending' })
    expect(await inspect()).toEqual(before)
    expect(await ask('ecs.edit', { expected: null, gap: 33 })).not.toHaveProperty('ok')
    expect(read).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it('der eigene Agent liest mit „Ansicht“ Typen und Simulation, nicht das Modell; „Sehen“ erlaubt keine Änderung', async () => {
    const { access, ask, update } = setup()
    await expect(ask('ecs.list', {}, ownAgent)).resolves.toMatchObject({ ok: true })
    await expect(ask('ecs.simulate', probe, ownAgent)).resolves.toMatchObject({ ok: true })
    await expect(ask('ecs.inspect', { id: 'studio:model' }, ownAgent)).resolves.toEqual({ reason: 'access-pending' })
    access.grant({ kind: 'agent', agentId }, U, 'see')
    await expect(ask('ecs.inspect', { id: 'studio:model' }, ownAgent)).resolves.toMatchObject({ ok: true })
    await expect(ask('ecs.edit', { expected: null, gap: 32 }, ownAgent)).resolves.toEqual({ reason: 'access-pending' })
    expect(update).not.toHaveBeenCalled()
  })

  it('die Erteilung gilt nur in ihrer Umgebung; geschrieben wird nur in der des Aufrufers', async () => {
    const { access, ask, update } = setup()
    const elsewhere = { ...codex, environment: V }
    const order = { expected: null, gap: 32 }
    access.grant(holder, U, 'control')
    await expect(ask('ecs.edit', order)).resolves.toMatchObject({ ok: true })
    await expect(ask('ecs.edit', order, elsewhere)).resolves.toEqual({ reason: 'access-pending' })
    expect(update.mock.calls.map(([environment]) => environment)).toEqual([U])
  })
})

describe('Änderung', () => {
  it('speichert die Kopie als neue Revision, aktiviert nichts, und inspect zeigt denselben Stand', async () => {
    const { access, ask } = setup()
    access.grant(holder, U, 'control')
    const saved = await ask('ecs.edit', { expected: null, gap: 32 })
    expect(saved).toMatchObject({
      ok: true,
      value: { changed: true, expected: { revision: 1 }, copy: { major: 1, base: 30, gap: 32 }, active: null }
    })
    if ('reason' in saved) throw new Error(saved.reason)
    const { expected } = saved.value as { expected: object }
    await expect(ask('ecs.inspect', { id: 'studio:model' })).resolves.toMatchObject({
      value: { version: 1, id: 'studio:model', expected, active: null, model: { copy: { gap: 32 } } }
    })
  })

  it('derselbe Auftrag zweimal, nacheinander und gleichzeitig, hat eine Wirkung', async () => {
    const { access, ask, stand } = setup()
    access.grant(holder, U, 'control')
    const order = { expected: null, gap: 32 }
    await ask('ecs.edit', order)
    await expect(ask('ecs.edit', order)).resolves.toEqual({ reason: 'revision-changed' })
    const { expected } = await stand()
    expect(expected).toMatchObject({ revision: 1 })
    const next = { expected, gap: 40 }
    const both = await Promise.all([ask('ecs.edit', next), ask('ecs.edit', next)])
    expect(both.filter((answer) => 'reason' in answer)).toEqual([{ reason: 'revision-changed' }])
    expect(await stand()).toMatchObject({ expected: { revision: 2 }, model: { copy: { gap: 40 } } })
  })

  it('ein veralteter Stand ändert nichts; steht der Wert schon, entsteht keine Revision', async () => {
    const { access, ask, stand, update } = setup()
    access.grant(holder, U, 'control')
    await ask('ecs.edit', { expected: null, gap: 32 })
    const { expected } = await stand()
    await ask('ecs.edit', { expected, gap: 40 })
    update.mockClear()
    await expect(ask('ecs.edit', { expected, gap: 50 })).resolves.toEqual({ reason: 'revision-changed' })
    const now = await stand()
    await expect(ask('ecs.edit', { expected: now.expected, gap: 40 })).resolves.toMatchObject({
      value: { changed: false, expected: now.expected }
    })
    expect(update).not.toHaveBeenCalled()
    expect(await stand()).toEqual(now)
  })

  it.each([
    ['unavailable', 'unavailable'],
    ['invalid', 'model-invalid'],
    ['conflict', 'revision-changed'],
    ['incompatible', 'incompatible-version'],
    ['full', 'model-full']
  ] as const)('der Grund %s des Studios heißt im Katalog %s', async (reason, word) => {
    const view = { model: emptyModel(), expected: null, active: null }
    const { access, ask } = setup(() => ({ read: async () => view, setGap: async () => ({ reason }) }))
    access.grant(holder, U, 'control')
    await expect(ask('ecs.edit', { expected: null, gap: 32 })).resolves.toEqual({ reason: word })
  })

  it('ist das Design-Studio aus, ist das Modell unavailable; Typen und Simulation antworten weiter', async () => {
    const { access, ask } = setup(noEcsModel)
    access.grant(holder, U, 'control')
    await expect(ask('ecs.inspect', { id: 'studio:model' })).resolves.toEqual({ reason: 'unavailable' })
    await expect(ask('ecs.edit', { expected: null, gap: 32 })).resolves.toEqual({ reason: 'unavailable' })
    await expect(ask('ecs.list')).resolves.toMatchObject({ ok: true })
    await expect(ask('ecs.simulate', probe)).resolves.toMatchObject({ ok: true })
  })
})

describe('Dieselbe Fachlogik wie die öffentlichen Zugänge, ohne Fenster', () => {
  it.each([
    ['ecs.list', {}],
    ['ecs.inspect', {}],
    ['ecs.inspect', { id: 'studio:candidate' }],
    ['ecs.simulate', probe]
  ])('%s liefert den ganzen Wert des Auswerters, in der Hülle der Ausgabe', async (id, input) => {
    const { access, ask, read, update } = setup()
    access.grant(holder, U, 'see')
    const direct = callEcs(id, input)
    if ('reason' in direct) throw new Error(direct.reason)
    const answer = await ask(id, input)
    expect(answer).toEqual({ ok: true, value: direct.result })
    const operation = KERNEL_OPERATIONS.find((one) => one.id === id)!
    expect(v.is(envelopeOf(operation), agentApiReply(answer).structured)).toBe(true)
    expect(read).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it('ein Abstand lässt sich mit der Tabelle aus inspect in simulate ausprobieren, ohne zu speichern', async () => {
    const { access, ask, update } = setup()
    access.grant(holder, U, 'see')
    const inspected = await ask('ecs.inspect')
    if ('reason' in inspected) throw new Error(inspected.reason)
    const { operators, table } = inspected.value as { operators: number; table: { parameters: object } }
    const tried = { ...table, parameters: { ...table.parameters, gap: 32 } }
    const source = { revision: 0, draft: JSON.stringify({ version: 1, operators, table: tried }) }
    await expect(ask('ecs.simulate', probe)).resolves.toMatchObject({ value: { decision: 'attached' } })
    await expect(ask('ecs.simulate', { ...probe, source })).resolves.toMatchObject({ value: { decision: 'ambiguous' } })
    expect(update).not.toHaveBeenCalled()
  })

  it('unpassende Eingaben sind invalid-input: Entwurf ohne Inhalt, Modell mit fremder Quelle, zweiter Treffer darüber', async () => {
    const { access, ask } = setup()
    access.grant(holder, U, 'see')
    const source = { revision: 0, draft: '{}' }
    for (const [id, input] of [
      ['ecs.inspect', { source }],
      ['ecs.inspect', { id: 'studio:model', source }],
      ['ecs.simulate', { ...probe, second: 96 }]
    ] as const) {
      await expect(ask(id, input), id).resolves.toEqual({ reason: 'invalid-input' })
    }
  })
})
