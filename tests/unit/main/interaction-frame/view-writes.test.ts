// Q33 ohne Schreibsturm: Ein Gast, der seine Auswahl ständig wechselt, schreibt die Ansicht höchstens
// einmal je Pause in den Speicher; der letzte Stand geht nie verloren, spätestens vor Senden und Schließen.
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInteractionFrame, VIEW_WRITE_MS } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { draftOfView } from '@src/shared/interactions/frame'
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

const T0 = Date.parse('2026-12-17T10:00:00Z')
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
const pick = (optionId: string) => ({ kind: 'selection' as const, questionId: 'layout', optionIds: [optionId] })

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

async function picking() {
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => iid('i1'), newEventId: () => eid('c1') },
    memory.store
  )
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => 'g1'
  })
  await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input: { requestKey: 'k1', content } }),
    new AbortController().signal
  )
  const opened = await frame.open(win(1), iid('i1'))
  if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
  const keepView = vi.spyOn(controller, 'keepView')
  const option = () => {
    const latest = memory.store.latest(ENV, iid('i1'))
    return 'reason' in latest ? undefined : draftOfView(latest.view, 'layout')?.optionId
  }
  return { frame, keepView, option, tabId: opened.tabId }
}

describe('Ansicht gedrosselt gespeichert (Q33)', () => {
  it('schreibt die erste Auswahl sofort, danach höchstens einmal je Pause mit dem neuesten Stand', async () => {
    const { frame, keepView, option, tabId } = await picking()
    frame.propose(tabId, pick('top'))
    expect(keepView).toHaveBeenCalledOnce()
    for (let round = 0; round < 50; round++) frame.propose(tabId, pick(round % 2 ? 'top' : 'side'))
    expect(keepView).toHaveBeenCalledOnce()
    expect(frame.items(ENV)[0]?.draft).toBe('top')
    vi.advanceTimersByTime(VIEW_WRITE_MS)
    expect(keepView).toHaveBeenCalledTimes(2)
    expect(option()).toBe('top')
    vi.advanceTimersByTime(VIEW_WRITE_MS * 4)
    expect(keepView).toHaveBeenCalledTimes(2)
  })

  it('schreibt einen ausstehenden Stand beim Schließen des Rahmens', async () => {
    const { frame, keepView, option, tabId } = await picking()
    frame.propose(tabId, pick('top'))
    frame.propose(tabId, pick('side'))
    await frame.close(win(1), iid('i1'))
    expect(keepView).toHaveBeenCalledTimes(2)
    expect(option()).toBe('side')
  })

  it('schreibt einen ausstehenden Stand vor dem Senden, damit die Antwort ihn mitnimmt', async () => {
    const { frame, option, tabId } = await picking()
    frame.propose(tabId, pick('top'))
    frame.propose(tabId, pick('side'))
    expect(
      frame.send(win(1), iid('i1'), { action: 'send', version: 1, eventId: eid('s1'), optionId: 'side' })
    ).toMatchObject({ sent: { kind: 'answer', optionId: 'side' } })
    expect(option()).toBe('side')
  })
})
