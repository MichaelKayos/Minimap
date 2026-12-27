// Ticket 11, Kriterium 4: Eine Custom-Seite mit eigener, abweichender Gestaltung verändert den App-Rahmen nicht. Ihr
// HTML und CSS laufen nur im Gast; was der Rahmen zeigt (Kopf, Frage, Optionen, Aktionen), kommt aus dem Inhalt des
// Agenten und ist für eine schlicht und eine abweichend gestaltete Seite dieselbe.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-21T10:00:00Z')
const ENV = '/projekt'
const id = interactionIdFrom('i1')!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const question = {
  id: 'layout',
  text: 'Welche Navigation?',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const PLAIN = '<h1>Navigation</h1>'
/** Eine Seite, die Farben, Schrift und Größen der App überschreiben möchte. */
const STYLED =
  '<style>:root{--accent:#ff00ff;--bg:#000;--text-s:40px;color-scheme:dark}' +
  'html,body{background:#ff00ff;font-family:Papyrus;zoom:3}</style><h1 style="color:lime">Navigation</h1>'

async function shown(html: string) {
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => id, newEventId: () => eventIdFrom('c1')! },
    memory.store
  )
  const host = fakeBrowserHost()
  let instances = 0
  const frame = createInteractionFrame({
    controller,
    host,
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++instances}`
  })
  const input = { requestKey: 'k1', title: 'Navigation', content: { type: 'custom', html, question } }
  await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input }),
    new AbortController().signal
  )
  const opened = await frame.open(fakePage(1), id)
  if (!('tabId' in opened)) throw new Error('ohne Gast')
  frame.place(fakePage(1), id, { generation: 1, rect: { x: 0, y: 0, width: 640, height: 480 } })
  return { item: frame.items(ENV, fakePage(1))[0], calls: host.calls, tabId: opened.tabId }
}

describe('Abweichend gestaltete Custom-Seite', () => {
  it('lässt den Rahmen unverändert: dieselbe Frage, dieselben Optionen, derselbe Gast', async () => {
    const plain = await shown(PLAIN)
    const styled = await shown(STYLED)
    expect(styled.item).toEqual(plain.item)
    expect(styled.item).toMatchObject({ question: { text: 'Welche Navigation?' }, state: 'pending' })
    expect(styled.calls).toEqual(plain.calls)
    expect(styled.calls.some((call) => call.startsWith(`open ${styled.tabId}`))).toBe(true)
  })

  it('gibt nichts aus HTML oder CSS der Seite an den Rahmen', async () => {
    const { item } = await shown(STYLED)
    expect(JSON.stringify(item)).not.toMatch(/<style|--accent|#ff00ff|Papyrus|zoom|lime|color-scheme/)
  })
})
