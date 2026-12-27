// Q33: Die lokale Auswahl steht im Checkpoint und überlebt einen Neustart; Schreibschritte des Agenten
// und des Nutzers setzen sie nicht zurück. Zum Agenten geht sie erst mit „Senden“.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { InteractionStore } from '@src/main/ports/interaction-store'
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

/** Ein Speicher und sein Neustart: der Ersatz im Speicher oder der Adapter über echten App-Daten. */
interface Stores {
  store: InteractionStore
  restart(): InteractionStore
}

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

const memoryStores = (): Stores => memoryInteractionStore(() => T0)
function appDataStores(): Stores {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-drafts-'))
  folders.push(folder)
  const make = () =>
    createInteractionStore(
      createAppData((file) => join(folder, file), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
      () => T0
    )
  return { store: make(), restart: make }
}

function start(stores: Stores, store = stores.store) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => iid('i1'), newEventId: () => eid(`c${++events}`) },
    store
  )
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++events}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { stores, store, controller, frame, tool }
}

async function pickedIn(stores: Stores) {
  const app = start(stores)
  await app.tool({ tool: 'create_interaction', input: { requestKey: 'k1', content } })
  const opened = await app.frame.open(win(1), iid('i1'))
  if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
  app.frame.propose(opened.tabId, { kind: 'selection', questionId: 'layout', optionIds: ['top'] })
  return app
}

describe.each([
  ['Ersatz im Speicher', memoryStores],
  ['Adapter über den App-Daten', appDataStores]
])('Lokale Auswahl im Checkpoint (Q33), %s', (_name, stores) => {
  const picked = () => pickedIn(stores())

  it('steht nach einem Neustart wieder im Rahmen, der Agent sieht sie nicht', async () => {
    const first = await picked()
    const again = start(first.stores, first.stores.restart())
    expect(again.frame.items(ENV)[0]).toMatchObject({ draft: 'top', state: 'pending' })
    expect(again.controller.book().interactions['i1']?.events).toEqual([])
  })

  it('nach dem Neustart sendet der Nutzer die wiederhergestellte Auswahl', async () => {
    const first = await picked()
    const again = start(first.stores, first.stores.restart())
    // Wie das Fenster: erst die Liste der Umgebung, dann die Frage öffnen.
    expect(again.frame.items(ENV)[0]).toMatchObject({ draft: 'top' })
    const opened = await again.frame.open(win(1), iid('i1'))
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    const sent = await again.frame.send(win(1), iid('i1'), {
      action: 'send',
      version: 1,
      eventId: eid('s1'),
      optionId: 'top'
    })
    expect(sent).toMatchObject({ state: 'answered' })
  })

  it('das Schließen durch den Agenten behält die Ansicht', async () => {
    const { tool, store } = await picked()
    await tool({
      tool: 'close_interaction',
      input: { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'cancelled' }
    })
    expect(store.latest(ENV, iid('i1'))).toMatchObject({
      interaction: { state: 'closed' },
      view: { branches: { active: { layout: { answers: { option: 'top' } } } } }
    })
  })

  it('eine neue Fassung des Agenten trägt die Auswahl weiter, solange sie die Option anbietet (Ticket 17)', async () => {
    const { tool, store, frame } = await picked()
    await tool({
      tool: 'update_interaction',
      input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content }
    })
    expect(store.latest(ENV, iid('i1'))).toMatchObject({
      view: { branches: { active: { layout: { answers: { option: 'top', version: 2 } } } } }
    })
    expect(frame.items(ENV)[0]).toMatchObject({ version: 2, draft: 'top' })
    expect(frame.items(ENV)[0]).not.toHaveProperty('recheck')
  })

  it('das Senden des Nutzers setzt die gespeicherte Ansicht nicht zurück', async () => {
    const { frame, store } = await picked()
    await frame.send(win(1), iid('i1'), { action: 'send', version: 1, eventId: eid('s1'), optionId: 'top' })
    expect(store.latest(ENV, iid('i1'))).toMatchObject({
      interaction: { state: 'answered' },
      view: { branches: { active: { layout: { answers: { option: 'top' } } } } }
    })
  })
})
