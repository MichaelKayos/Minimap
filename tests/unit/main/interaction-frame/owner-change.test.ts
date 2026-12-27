// Ticket 09, Kriterien 1 und 2 (Besitzwechsel): Auslagern in ein anderes Fenster und Andocken erhalten Schritt,
// Formularwerte und Fokusanker über den Checkpoint des Gastes. Der vorherige Fensterbesitzer kann nicht mehr
// senden, und sein alter Gast schreibt keinen Checkpoint mehr.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import {
  eventIdFrom,
  interactionIdFrom,
  type InteractionEventId,
  type InteractionId
} from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const ENV = '/projekt'
const win = (pageId: number) => fakePage(pageId)
const iid = (text: string): InteractionId => interactionIdFrom(text)!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}
const state = { step: 'details', values: { name: 'Ada', size: 3 }, focus: 'name' }
const checkpoint = (value: typeof state | Record<string, unknown>) => ({ kind: 'checkpoint' as const, state: value })
const pick = (optionId: string) => ({ kind: 'selection' as const, questionId: 'layout', optionIds: [optionId] })

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** Der Adapter über echten App-Daten, mit Neustart: Der Checkpoint muss sein strenges Schema bestehen. */
function appDataStores() {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-checkpoint-'))
  folders.push(folder)
  const make = () =>
    createInteractionStore(
      createAppData((file) => join(folder, file), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
      () => T0
    )
  return { store: make(), restart: make }
}

type Stores = Pick<ReturnType<typeof memoryInteractionStore>, 'store' | 'restart'>

async function setup(memory: Stores = memoryInteractionStore(() => T0)) {
  let instances = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => iid('i1'), newEventId: () => eid(`c${++instances}`) },
    memory.store
  )
  const host = fakeBrowserHost()
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    newInstance: () => `g${++instances}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { memory, controller, host, frame, tool, id: iid('i1') }
}

async function openIn(frame: Awaited<ReturnType<typeof setup>>['frame'], window: number, id: InteractionId) {
  const opened = await frame.open(win(window), id)
  if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
  return opened.tabId
}

describe('Besitzwechsel zwischen Fenstern', () => {
  it('der neue Gast im anderen Fenster bekommt Schritt, Formularwerte und Fokusanker zurück', async () => {
    const { frame, tool, id } = await setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const first = await openIn(frame, 1, id)
    expect(frame.restoreOf(first)).toBeUndefined()
    frame.propose(first, checkpoint(state))
    const second = await openIn(frame, 2, id)
    expect(frame.restoreOf(second)).toEqual(state)
    // Andocken: zurück ins erste Fenster, wieder mit dem zuletzt gemeldeten Stand.
    frame.propose(second, checkpoint({ ...state, step: 'summary' }))
    const back = await openIn(frame, 1, id)
    expect(frame.restoreOf(back)).toEqual({ ...state, step: 'summary' })
  })

  it('der vorherige Besitzer kann nicht senden, nicht bestätigen und keinen Checkpoint mehr schreiben', async () => {
    const { frame, tool, id } = await setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const first = await openIn(frame, 1, id)
    frame.propose(first, checkpoint(state))
    frame.propose(first, pick('top'))
    frame.propose(first, { kind: 'request', action: 'refine', data: {} })
    const second = await openIn(frame, 2, id)
    frame.propose(first, checkpoint({ step: 'boese' }))
    expect(frame.restoreOf(second)).toEqual(state)
    expect(frame.items(ENV, win(1))[0]).toMatchObject({ shownHere: false })
    expect(frame.items(ENV, win(2))[0]).toMatchObject({ shownHere: true })
    for (const action of ['send', 'decline'] as const)
      expect(frame.send(win(1), id, { action, version: 1, eventId: eid('x'), optionId: 'top' })).toEqual({
        reason: 'unauthorized'
      })
    expect(frame.send(win(1), id, { action: 'own', version: 1, eventId: eid('x'), text: 'eigen' })).toEqual({
      reason: 'unauthorized'
    })
    expect(frame.confirmRequest(win(1), id, { version: 1, eventId: eid('r'), action: 'refine', data: {} })).toEqual({
      reason: 'unauthorized'
    })
    // Ein zweites Fenster erzeugt keine zweite Entscheidung: Gesendet wird einmal, aus dem neuen Besitzer.
    expect(frame.send(win(2), id, { action: 'send', version: 1, eventId: eid('y'), optionId: 'top' })).toMatchObject({
      sent: { kind: 'answer', optionId: 'top' }
    })
  })

  it('ein Checkpoint gilt nur für seine Fassung; eine neue Fassung beginnt ohne', async () => {
    const { frame, tool, id } = await setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const first = await openIn(frame, 1, id)
    frame.propose(first, checkpoint(state))
    await tool({
      tool: 'update_interaction',
      input: { requestKey: 'k2', interactionId: 'i1', baseVersion: 1, content }
    })
    const fresh = await openIn(frame, 1, id)
    expect(frame.restoreOf(fresh)).toBeUndefined()
  })

  it.each([
    ['Ersatz im Speicher', () => memoryInteractionStore(() => T0)],
    ['Adapter über den App-Daten', appDataStores]
  ])('der Checkpoint übersteht einen Neustart, zusammen mit der Auswahl (%s)', async (_name, stores) => {
    const memory = stores()
    const before = await setup(memory)
    await before.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    const first = await openIn(before.frame, 1, before.id)
    before.frame.propose(first, pick('side'))
    before.frame.propose(first, checkpoint(state))
    before.frame.dispose()
    const after = await setup({ ...memory, store: memory.restart() })
    expect(after.frame.items(ENV)[0]).toMatchObject({ draft: 'side' })
    const again = await openIn(after.frame, 2, after.id)
    expect(after.frame.restoreOf(again)).toEqual(state)
  })

  it('verwirft einen Checkpoint unbekannter Instanzen und einer beantworteten Frage', async () => {
    const { frame, tool, id } = await setup()
    await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
    frame.propose('unbekannt', checkpoint(state))
    const first = await openIn(frame, 1, id)
    expect(frame.restoreOf(first)).toBeUndefined()
    frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d') })
    frame.propose(first, checkpoint(state))
    expect(frame.restoreOf(first)).toBeUndefined()
    expect(frame.restoreOf('unbekannt')).toBeUndefined()
  })
})
