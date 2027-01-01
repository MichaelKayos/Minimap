/** Beim Öffnen sagt das Ende des Verlaufs, was lädt (remote-control/339), und danach, was neu ist (357). */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import { fakeComputer } from './fake-computer'
import { click, narrow, open, pairedPage, settle } from './phone-page'

const said = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
  narrow()
  computer = fakeComputer()
  computer.add({ id: 'chat', title: 'Chat' }, { writable: true })
  computer.histories.set('chat', [said('Eins')])
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

/** Hält das Lesen des Chats an, bis `release` kommt; `fails`: Der Rechner antwortet dann nicht lesbar. */
function hold(fails = false) {
  let release = (): void => undefined
  const gate = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (...args: Parameters<typeof computer.fetch>) => {
    if (!String(args[0]).startsWith('/chat/')) return computer.fetch(...args)
    await gate
    return fails ? new Response('kaputt') : computer.fetch(...args)
  })
  return async () => {
    release()
    await settle()
  }
}
const activity = (page: VueWrapper) => page.findAll('.activity').map((line) => line.text())
/** Der Verlauf von oben nach unten. */
const shown = (page: VueWrapper) => page.get('.log').text()

/** Geöffnet, gelesen und zur Liste zurück. */
async function left() {
  const page = await pairedPage()
  await open(page)
  await click(page, 'Zurück')
  return page
}

it('zeigt beim ersten Öffnen unten, dass der Verlauf lädt', async () => {
  const page = await pairedPage()
  const release = hold()
  await open(page)
  expect(activity(page)).toEqual([''])
  expect(page.find('.activity svg').exists()).toBe(false)
  await settle(250)
  expect(activity(page)).toEqual(['Verlauf wird geladen …'])
  expect(page.get('.activity [role=status]').text()).toBe('Verlauf wird geladen …')
  await release()
  expect(activity(page)).toEqual([])
  expect(page.find('[data-news]').exists()).toBe(false)
})

it('zeigt unter dem früheren Verlauf, dass Neues lädt, und nicht zugleich, dass der Agent arbeitet', async () => {
  Object.assign(computer.views.get('chat')!, { status: 'running', runId: 'r' })
  const page = await left()
  const release = hold()
  await open(page)
  expect(shown(page)).toContain('Eins')
  await settle(250)
  expect(activity(page)).toEqual(['Neue Nachrichten werden geladen …'])
  await release()
  expect(activity(page)).toEqual(['Arbeitet'])
})

it('bleibt bei einem Fehler nicht am Drehen, sondern bietet „Erneut versuchen“; der Verlauf bleibt lesbar', async () => {
  const page = await left()
  const release = hold(true)
  await open(page)
  await release()
  expect(shown(page)).toContain('Eins')
  expect(activity(page)[0]).toContain('Nicht geladen')
  expect(page.find('.activity svg.lucide-loader-circle').exists()).toBe(false)
  vi.stubGlobal('fetch', computer.fetch)
  await click(page, 'Erneut versuchen')
  expect(activity(page)).toEqual([])
})

it('zeigt die Ladezeile nicht bei späteren Aktualisierungen', async () => {
  const page = await pairedPage()
  await open(page)
  const release = hold()
  computer.changed()
  await settle()
  expect(activity(page)).toEqual([])
  await release()
})

it('setzt „Neu“ vor das Erste, das seit dem letzten Blick dazukam, und lässt es stehen', async () => {
  const page = await left()
  computer.histories.set('chat', [said('Eins'), said('Zwei'), said('Drei')])
  await open(page)
  expect(page.findAll('[data-news]')).toHaveLength(1)
  expect(shown(page)).toMatch(/Eins[^]*Neu[^]*Zwei[^]*Drei/)
  computer.histories.set('chat', [said('Eins'), said('Zwei'), said('Drei'), said('Vier')])
  computer.changed()
  await settle()
  expect(shown(page)).toMatch(/Eins[^]*Neu[^]*Zwei[^]*Vier/)
  await click(page, 'Zurück')
  await open(page)
  expect(page.find('[data-news]').exists()).toBe(false)
})

it('setzt keine Marke, wenn nur die letzte Antwort weiterwuchs oder jemand zusah', async () => {
  const page = await left()
  computer.histories.set('chat', [said('Eins und mehr')])
  await open(page)
  expect(shown(page)).toContain('Eins und mehr')
  computer.histories.set('chat', [said('Eins und mehr'), said('Zwei')])
  computer.changed()
  await settle()
  expect(page.find('[data-news]').exists()).toBe(false)
})

/** Sperrt das Handy, der Verlauf wird `entries`, und es geht wieder an. */
async function pause(...entries: HistoryEntry[]) {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  computer.histories.set('chat', entries)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
}

it('kennzeichnet auch, was kam, während das Handy gesperrt war', async () => {
  const page = await pairedPage()
  await open(page)
  await pause(said('Eins'), said('Zwei'))
  expect(shown(page)).toMatch(/Eins[^]*Neu[^]*Zwei/)
})

it('behält die Marke, wenn nach dem nächsten Sperren nur die letzte Antwort länger ist', async () => {
  const page = await pairedPage()
  await open(page)
  await pause(said('Eins'), said('Zwei'))
  await pause(said('Eins'), said('Zwei und mehr'))
  expect(shown(page)).toMatch(/Eins[^]*Neu[^]*Zwei und mehr/)
})

it('setzt die Marke vor die Antwort, nicht vor die eigene Nachricht, auch wenn sie gerade erst hinausging', async () => {
  const page = await pairedPage()
  await open(page)
  const mine: HistoryEntry = { kind: 'message', role: 'user', text: 'Meine Frage' }
  await pause(said('Eins'), mine)
  expect(page.find('[data-news]').exists()).toBe(false)
  await pause(said('Eins'), mine, said('Zwei'))
  expect(shown(page)).toMatch(/Meine Frage[^]*Neu[^]*Zwei/)
})

it('blendet weich über, wenn zwischen altem und neuem Stand etwas fehlt', async () => {
  const page = await pairedPage()
  await open(page)
  const faded: string[] = []
  vi.spyOn(Element.prototype, 'animate').mockImplementation(function (this: Element) {
    faded.push(this.textContent ?? '')
    return { cancel: () => undefined } as Animation
  })
  await pause()
  expect(faded).toHaveLength(1)
  expect(faded[0]).toContain('Eins')
  await settle(1_000)
  expect(shown(page)).not.toContain('Eins')
  expect(page.find('[data-news]').exists()).toBe(false)
})
