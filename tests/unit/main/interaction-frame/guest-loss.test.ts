// Ticket 09, Kriterien 1 bis 3 (Gastverlust): Ein abgestürzter, vom Nutzer beendeter oder entladener Gast
// verliert Schritt, Formularwerte und Fokusanker nicht; der nächste Gast bekommt den Checkpoint. Eine hängende
// Seite beendet der Rahmen ohne ihre Mithilfe, nur aus dem Fenster, dem sie gehört. Entladen startet keinen
// Agenten: Es sendet nichts, stellt nichts zu und berührt die Frage nicht.
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInteractionFrame, GUEST_IDLE_MS, MAX_LIVE_GUESTS } from '@src/main/interaction-frame'
import { VIEW_WRITE_MS } from '@src/main/interaction-frame/view-writes'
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
const state = { step: 'details', values: { name: 'Ada' }, focus: 'name' }
const checkpoint = { kind: 'checkpoint' as const, state }
const shown = { generation: 1, rect: { x: 0, y: 0, width: 400, height: 300 } }
const hidden = { generation: 2, shown: false as const }

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

async function setup(questions = 1, mode?: 'informational') {
  let counter = 0
  let made = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => iid(`i${++made}`), newEventId: () => eid(`c${++counter}`) },
    memory.store
  )
  const host = fakeBrowserHost()
  // Was der Rahmen am Controller ruft, mitgeschrieben: Entladen darf nichts davon auslösen, was einen Agenten weckt.
  const submit = vi.spyOn(controller, 'submit')
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    newInstance: () => `g${++counter}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  const ids: InteractionId[] = []
  for (let index = 1; index <= questions; index++) {
    await tool({ tool: 'create_interaction', input: { requestKey: `k${index}`, content, ...(mode && { mode }) } })
    ids.push(iid(`i${index}`))
  }
  const items = () => frame.items(ENV, win(1))
  return { memory, controller, host, frame, ids, items, submit }
}

async function openIn(frame: Awaited<ReturnType<typeof setup>>['frame'], window: number, id: InteractionId) {
  const opened = await frame.open(win(window), id)
  if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
  return opened.tabId
}

describe('Gastverlust', () => {
  it('ein Absturz beendet den Gast; der nächste bekommt den Checkpoint', async () => {
    const { frame, host, ids, items } = await setup()
    const id = ids[0]!
    const first = await openIn(frame, 1, id)
    frame.propose(first, checkpoint)
    host.crash(first)
    await vi.runAllTimersAsync()
    expect(items()[0]).toMatchObject({ guestEnded: 'crashed', state: 'pending' })
    expect(host.tabs()).toEqual([])
    frame.propose(first, { kind: 'checkpoint', state: { step: 'boese' } })
    const next = await openIn(frame, 1, id)
    expect(frame.restoreOf(next)).toEqual(state)
    expect(items()[0]?.guestEnded).toBeUndefined()
  })

  it('eine hängende Seite beendet nur das Fenster, dem sie gehört; die Frage bleibt offen', async () => {
    const { frame, host, ids, items, submit } = await setup()
    const id = ids[0]!
    const tabId = await openIn(frame, 1, id)
    frame.propose(tabId, checkpoint)
    await frame.stop(win(2), id)
    expect(host.tabs().map((tab) => tab.tabId)).toEqual([tabId])
    await frame.stop(win(1), id)
    expect(host.calls).toContain(`close ${tabId}`)
    expect(host.tabs()).toEqual([])
    expect(items()[0]).toMatchObject({ guestEnded: 'stopped', state: 'pending', shownHere: true })
    expect(submit).not.toHaveBeenCalled()
    // Nach dem Beenden darf dasselbe Fenster weiter antworten, auch ohne Gast.
    expect(frame.send(win(1), id, { action: 'decline', version: 1, eventId: eid('d') })).toMatchObject({
      state: 'declined'
    })
  })
})

describe('Checkpoint jeder offenen Frage', () => {
  it('eine veröffentlichte Seite verliert Schritt, Werte und Fokusanker nach einem Absturz nicht', async () => {
    const { frame, host, ids, items } = await setup(1, 'informational')
    const id = ids[0]!
    expect(items()[0]?.state).toBe('published')
    const first = await openIn(frame, 1, id)
    frame.propose(first, checkpoint)
    host.crash(first)
    await vi.runAllTimersAsync()
    const next = await openIn(frame, 1, id)
    expect(frame.restoreOf(next)).toEqual(state)
  })

  it('der Checkpoint einer veröffentlichten Seite steht gespeichert, auch über einen Neustart', async () => {
    const { frame, controller, ids } = await setup(1, 'informational')
    const id = ids[0]!
    frame.propose(await openIn(frame, 1, id), checkpoint)
    await vi.advanceTimersByTimeAsync(VIEW_WRITE_MS)
    expect(controller.viewOf(id)?.guest).toEqual({ version: 1, state })
  })
})

describe('Entladen inaktiver Gäste', () => {
  it('entlädt einen verborgenen Gast nach der Leerlaufzeit, ohne einen Agenten zu starten', async () => {
    const { frame, host, ids, items, submit, memory } = await setup()
    const id = ids[0]!
    const tabId = await openIn(frame, 1, id)
    frame.propose(tabId, checkpoint)
    frame.place(win(1), id, hidden)
    await vi.advanceTimersByTimeAsync(GUEST_IDLE_MS - 1)
    expect(host.tabs()).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(host.tabs()).toEqual([])
    expect(items()[0]).toMatchObject({ guestEnded: 'unloaded', state: 'pending' })
    expect(submit).not.toHaveBeenCalled()
    expect(memory.store.pending(ENV)).toEqual([])
    const again = await openIn(frame, 1, id)
    expect(frame.restoreOf(again)).toEqual(state)
  })

  it('ein wieder gezeigter Gast bleibt geladen', async () => {
    const { frame, host, ids } = await setup()
    const id = ids[0]!
    await openIn(frame, 1, id)
    frame.place(win(1), id, hidden)
    await vi.advanceTimersByTimeAsync(GUEST_IDLE_MS / 2)
    frame.place(win(1), id, { ...shown, generation: 3 })
    await vi.advanceTimersByTimeAsync(GUEST_IDLE_MS)
    expect(host.tabs()).toHaveLength(1)
  })

  it('über der Obergrenze lebender Gäste weicht der am längsten verborgene, nie ein gezeigter', async () => {
    const { frame, host, ids, items } = await setup(MAX_LIVE_GUESTS + 1)
    const tabs: string[] = []
    for (const [index, id] of ids.slice(0, MAX_LIVE_GUESTS).entries()) {
      tabs.push(await openIn(frame, index + 1, id))
      frame.place(win(index + 1), id, shown)
    }
    frame.place(win(2), ids[1]!, hidden)
    await vi.advanceTimersByTimeAsync(10)
    frame.place(win(3), ids[2]!, hidden)
    await openIn(frame, 9, ids[MAX_LIVE_GUESTS]!)
    expect(host.tabs()).toHaveLength(MAX_LIVE_GUESTS)
    expect(host.tabs().map((tab) => tab.tabId)).not.toContain(tabs[1])
    expect(host.tabs().map((tab) => tab.tabId)).toContain(tabs[2])
    expect(frame.items(ENV, win(2)).find((item) => item.interactionId === ids[1])).toMatchObject({
      guestEnded: 'unloaded'
    })
    expect(items().find((item) => item.interactionId === ids[0])?.guestEnded).toBeUndefined()
  })
})
