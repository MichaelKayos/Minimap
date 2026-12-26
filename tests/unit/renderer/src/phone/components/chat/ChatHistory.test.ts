// Eine nur lesbare Session auf dem Handy (remote-control/09), gegen den nachgestellten Rechner.
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import SessionView from '@src/renderer/src/phone/components/sessions/SessionView.vue'
import { connectionKey, createConnection } from '@src/renderer/src/phone/composables/use-connection'
import { createImages, imagesKey } from '@src/renderer/src/phone/composables/use-images'
import { createSeen, seenKey } from '@src/renderer/src/phone/composables/use-seen'
import { createNotifications, notificationsKey } from '@src/renderer/src/phone/composables/use-notifications'
import type { RemoteView } from '@src/shared/remote'
import type { HistoryEntry } from '@src/shared/session'
import { fakeComputer, PAGE } from '../../fake-computer'
import { stubResize } from '../../phone-page'

const ID = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const say = (text: string, role: 'user' | 'assistant' = 'assistant'): HistoryEntry => ({ kind: 'message', role, text })
const steps = (count: number) => Array.from({ length: count }, (_, index) => say(`Schritt ${index}`))

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  computer = fakeComputer()
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})
async function settle(): Promise<void> {
  for (let round = 0; round < 12; round++) await flushPromises()
}

async function open(history: HistoryEntry[] | undefined, view: Partial<RemoteView> = {}): Promise<VueWrapper> {
  computer.add({ id: ID, kind: 'terminal', provider: 'claude', place: 'external' }, view)
  if (history) computer.histories.set(ID, history)
  localStorage.setItem('minimap-profil', computer.state.token)
  const connection = createConnection('profil')
  void connection.start({ code: '', ask: false })
  const page = mount(SessionView, {
    attachTo: document.body,
    props: {
      session: computer.rows[0]!,
      draft: '',
      reply: '',
      delivered: () => {},
      begin: async () => false,
      starting: false,
      unstarted: undefined
    },
    global: {
      provide: {
        [imagesKey as symbol]: createImages(),
        [seenKey as symbol]: createSeen(),
        [connectionKey as symbol]: connection,
        [notificationsKey as symbol]: createNotifications(() => 'Meldung')
      }
    }
  })
  await settle()
  return page
}
const shown = (page: VueWrapper) => page.findAll('.message .text').map((body) => body.text())
/** Der Rechner meldet eine Änderung, das Handy liest neu. */
async function update(change: () => void): Promise<void> {
  change()
  computer.changed()
  await settle()
}
/** Der Leser steht weiter oben: happy-dom kennt keine Höhen. */
async function readAbove(page: VueWrapper): Promise<HTMLElement> {
  const box = page.get('.scroll').element as HTMLElement
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 100 })
  Object.defineProperty(box, 'scrollHeight', {
    configurable: true,
    get: () => page.findAll('.message .text').length * 100
  })
  box.scrollTop = 50
  await page.get('.scroll').trigger('scroll')
  return box
}

it('zeigt Nachrichten mit Markdown und klappt Werkzeuge auf', async () => {
  const read: HistoryEntry = { kind: 'tool', name: 'Read', subagent: false, target: 'src/a.ts' }
  const page = await open([say('Lies **alles**', 'user'), read, say('**Fertig** <img src=x>')])
  expect(page.findAll('.author').map((author) => author.text())).toEqual(['Du', 'Claude'])
  expect(page.get('.message:not(.own) strong').text()).toBe('Fertig')
  expect(page.find('img').exists()).toBe(false)
  expect(page.text()).not.toContain('src/a.ts')
  const tools = page.get('details')
  ;(tools.element as HTMLDetailsElement).open = true
  await tools.trigger('toggle')
  expect(tools.text()).toContain('src/a.ts')
})

it('zeigt die offene Frage mit ihren Antworten am Ende, ohne Knöpfe, und unten nur den Ort', async () => {
  const questions = [{ question: 'Relativ oder absolut?', options: [{ label: 'Relativ' }, { label: 'Absolut' }] }]
  const ask: HistoryEntry = { kind: 'tool', name: 'AskUserQuestion', subagent: false, questions }
  const page = await open([say('Ich frage.'), ask], { status: 'needs-you', waitingFor: 'input needed' })
  const card = page.get('.history > :last-child')
  expect(card.text()).toContain('Relativ oder absolut?')
  expect(card.findAll('li').map((item) => item.text())).toEqual(['Relativ', 'Absolut'])
  expect(page.find('details, .tools').exists()).toBe(false)
  expect(page.get('footer').text()).toBe('Nur lesenIm Terminal')
  expect(page.findAll('.history button, footer button, textarea, input')).toEqual([])
  await update(() => {
    computer.views.get(ID)!.status = 'running'
    computer.histories.set(ID, [say('Ich frage.'), { ...ask, questions: undefined }])
  })
  expect(page.find('.waiting').exists()).toBe(false)
})

it('nennt ohne Frage den Grund, auch wenn der Verlauf gerade fehlt', async () => {
  const page = await open(undefined, { status: 'needs-you', waitingFor: 'permission prompt' })
  expect(page.get('.waiting').text()).toContain('wartet auf deine Erlaubnis')
  expect(page.text()).not.toContain('Warte auf die erste Nachricht')
})

it('lädt Älteres davor, ohne dass die Leseposition springt', async () => {
  const page = await open(steps(PAGE * 2 + 1))
  expect(shown(page)[0]).toBe(`Schritt ${PAGE + 1}`)
  const box = await readAbove(page)
  await page.get('.earlier').trigger('click')
  await settle()
  expect(shown(page)[0]).toBe('Schritt 1')
  expect(box.scrollTop).toBe(50 + PAGE * 100)
  await page.get('.earlier').trigger('click')
  await settle()
  expect(shown(page)).toHaveLength(PAGE * 2 + 1)
  expect(page.find('.earlier').exists()).toBe(false)
})

it('zeigt neue Nachrichten und folgt dem Ende nur, wenn man dort liest', async () => {
  const page = await open(steps(3))
  const box = await readAbove(page)
  // Mehr Neues, als eine Seite fasst: Es bleibt keine Lücke.
  await update(() => computer.histories.set(ID, steps(3 + PAGE * 2)))
  expect(shown(page)).toEqual(steps(3 + PAGE * 2).map((entry) => (entry.kind === 'message' ? entry.text : '')))
  expect(box.scrollTop).toBe(50)
  await page.get('.to-end').trigger('click')
  await page.get('.scroll').trigger('scroll')
  await update(() => computer.histories.set(ID, steps(4 + PAGE * 2)))
  expect(shown(page).at(-1)).toBe(`Schritt ${3 + PAGE * 2}`)
  expect(box.scrollTop).toBeGreaterThan(50)
})

it('bleibt am Ende, wenn die Tastatur aufgeht, und weiter oben an seiner Stelle', async () => {
  const { resize } = stubResize()
  const page = await open(steps(3))
  const box = await readAbove(page)
  resize()
  expect(box.scrollTop).toBe(50)
  await page.get('.to-end').trigger('click')
  box.scrollTop = 200
  await page.get('.scroll').trigger('scroll')
  box.scrollTop = 120
  resize()
  expect(box.scrollTop).toBe(300)
})

it('behält den Verlauf, wenn der Rechner ihn einmal nicht lesen konnte', async () => {
  const page = await open([say('Eins')])
  await update(() => computer.histories.delete(ID))
  expect(shown(page)).toEqual(['Eins'])
})
