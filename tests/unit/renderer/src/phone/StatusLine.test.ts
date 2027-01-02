/** Vom Senden bis zur Antwort steht eine Statuszeile da; nur ihr Wort wechselt (remote-control/217, 358). */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import type { RemoteView } from '@src/shared/remote'
import { BRIEF_MS } from '@src/renderer/src/phone/composables/use-step'
import { fakeComputer, holdOrders } from './fake-computer'
import { click, narrow, open, pairedPage, settle } from './phone-page'

const REQUEST = '00000000-0000-4000-8000-000000000217'
const user = (text: string): HistoryEntry => ({ kind: 'message', role: 'user', text })
const command: HistoryEntry = { kind: 'tool', name: 'Befehl', target: 'npm test', subagent: false }
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  narrow()
  computer = fakeComputer()
  vi.stubGlobal('fetch', computer.fetch)
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(REQUEST)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

/** Sendet „Weiter“ in einen Chat mit diesem Stand; der Rechner hält seine Antwort zurück. */
async function sent(view: Partial<RemoteView> = {}, last: HistoryEntry = user('Los')) {
  computer.add({ id: 'chat', status: view.status ?? 'free' }, { writable: true, ...view })
  computer.histories.set('chat', [last])
  const page = await pairedPage()
  await open(page)
  const { release } = holdOrders(computer)
  await page.get('textarea').setValue('Weiter')
  await click(page, 'Senden')
  /** Der Rechner meldet einen neuen Stand. */
  const report = async (next: Partial<RemoteView>, ...history: HistoryEntry[]): Promise<void> => {
    Object.assign(computer.views.get('chat')!, next)
    if (history.length) {
      computer.histories.set('chat', history)
      computer.arrived.set('chat', [REQUEST])
    }
    computer.changed()
    await settle()
  }
  const answer = async (): Promise<void> => {
    release()
    await settle()
  }
  return { page, report, answer }
}
const line = (page: VueWrapper) => page.findAll('.activity').map((item) => item.text())
const said = (page: VueWrapper) => page.findAll('.history [role="status"]').map((item) => item.text())
/** Ob `first` im Verlauf vor `second` steht. */
const before = (page: VueWrapper, first: string, second: string): boolean =>
  page.get('.history').text().indexOf(first) < page.get('.history').text().indexOf(second)

it('bleibt dieselbe Zeile, vom Senden über das Ankommen bis zum Beginn', async () => {
  const { page, report, answer } = await sent()
  const place = page.get('.activity').element
  expect(line(page)).toEqual(['Wird gesendet …'])
  expect(page.get('.activity .status-dot').classes()).toContain('underway')
  await report({}, user('Los'), user('Weiter'))
  await settle(BRIEF_MS)
  expect(line(page)).toEqual(['Angekommen, Agent startet …'])
  await report({ status: 'running', runId: 'r', runMs: 1000 })
  await settle(BRIEF_MS)
  expect(line(page)).toEqual(['Agent denkt nach …'])
  expect(page.get('.activity .status-dot').classes()).toContain('status-running')
  await answer()
  await report({ runMs: 2000 }, user('Los'), user('Weiter'), { kind: 'message', role: 'assistant', text: 'Gern' })
  expect(line(page)).toEqual(['Arbeitet0:02'])
  expect(page.get('.activity').element).toBe(place)
})

it('verschwindet, wenn der Agent nicht beginnt, und sagt, was der Rechner meldet', async () => {
  computer.state.refuse = 'busy'
  const { page, report, answer } = await sent()
  await report({}, user('Los'), user('Weiter'))
  await settle(BRIEF_MS)
  expect(line(page)).toEqual(['Angekommen, Agent startet …'])
  await answer()
  expect(line(page)).toEqual([])
  expect(page.get('textarea').element.value).toBe('Weiter')
  expect(page.find('[role="alert"]').exists()).toBe(true)
})

it('verschwindet auch, wenn der Lauf gleich scheitert', async () => {
  const { page, report, answer } = await sent()
  await report({ ending: { kind: 'failed' } }, user('Los'), user('Weiter'))
  await answer()
  expect(line(page)).toEqual([])
  expect(page.get('.ending').text()).toBe('Auftrag fehlgeschlagen')
})

it('sagt beim Nachreichen die ganze Zeit, was der Agent tut', async () => {
  const { page, report, answer } = await sent({ status: 'running', runId: 'r' }, command)
  expect(line(page)).toEqual(['Befehlnpm testWird gesendet …'])
  expect(before(page, 'Weiter', 'Wird gesendet')).toBe(true)
  await report({}, command, user('Weiter'))
  await answer()
  await settle(BRIEF_MS)
  expect(line(page)).toEqual(['Agent denkt nach …'])
  expect(before(page, 'Weiter', 'Agent denkt nach')).toBe(true)
})

it('zeigt eine wartende Nachricht gleich unter der Zeile', async () => {
  const { page, report, answer } = await sent({ status: 'running', runId: 'r', queues: true })
  expect(line(page)).toEqual(['Agent denkt nach …'])
  expect(before(page, 'Agent denkt nach', 'Weiter')).toBe(true)
  const waiting = () => page.get('section[aria-label="Wartende Nachrichten"]')
  expect(waiting().text()).toContain('Wird gesendet')
  await report({ waiting: { messages: [{ id: REQUEST, text: 'Weiter' }] } })
  await answer()
  expect(line(page)).toEqual(['Agent denkt nach …'])
  expect(before(page, 'Agent denkt nach', 'Weiter')).toBe(true)
  expect(waiting().findAll('.under')).toHaveLength(1)
  expect(waiting().text()).not.toContain('Wird gesendet')
})

/** Der Rechner nimmt die Nachricht an und arbeitet daran, bis `done` kommt. */
async function received() {
  computer.add({ id: 'chat', status: 'free' }, { writable: true })
  computer.histories.set('chat', [user('Los')])
  const page = await pairedPage()
  await open(page)
  let done = (_status: number): void => undefined
  const ended = new Promise<number>((resolve) => (done = resolve))
  const posts: string[] = []
  let cut = false
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    if (cut) throw new TypeError('Failed to fetch')
    if (init?.method !== 'POST') return computer.fetch(path, init)
    posts.push(path)
    if (path === '/prompt') return new Response(null, { status: 202 })
    const status = await ended
    return new Response(status === 409 ? '{"reason":"busy"}' : null, { status })
  })
  await page.get('textarea').setValue('Weiter')
  await click(page, 'Senden')
  await settle(BRIEF_MS)
  return { page, posts, done: (status: number) => (done(status), settle()), sever: (on: boolean) => (cut = on) }
}

it('sagt „Angekommen“, sobald der Rechner sie hat, auch Vorlesern, und schickt sie nicht noch einmal (358)', async () => {
  const { page, posts, done } = await received()
  expect(line(page)).toEqual(['Angekommen, Agent startet …'])
  expect(said(page)).toContain('Angekommen')
  await done(204)
  expect(posts).toEqual(['/prompt', '/outcome'])
})

it('schickt sie nach einem Abriss hinter dem Eingang nicht noch einmal (358)', async () => {
  const { page, posts, done, sever } = await received()
  sever(true)
  computer.changed()
  await settle(3_000)
  sever(false)
  await settle(3_000)
  await done(204)
  expect(posts.filter((path) => path === '/prompt')).toHaveLength(1)
  expect(page.find('[role="alert"]').exists()).toBe(false)
})

it('nennt nach fünf Sekunden, wie lange ein Schritt schon dauert (358)', async () => {
  const { page } = await received()
  await settle(4_000)
  expect(line(page)).toEqual(['Angekommen, Agent startet …'])
  await settle(2_000)
  expect(line(page)[0]).toMatch(/^Angekommen, Agent startet …0:0[56]$/)
})

it('holt den Text zurück und nennt den Grund, wenn der Rechner sie nach dem Eingang ablehnt (358)', async () => {
  const { page, done } = await received()
  await done(409)
  expect(line(page)).toEqual([])
  expect(page.get('textarea').element.value).toBe('Weiter')
  expect(page.find('[role="alert"]').exists()).toBe(true)
})

it('behält nach einer Ablehnung beides: die Nachricht und was inzwischen getippt wurde (358)', async () => {
  const { page, done } = await received()
  await page.get('textarea').setValue('Und')
  await settle(BRIEF_MS)
  expect(page.get('textarea').element.value).toBe('Und')
  await page.get('textarea').setValue('Und noch etwas')
  await done(409)
  expect(page.get('textarea').element.value).toBe('Weiter\n\nUnd noch etwas')
})

it('lässt stehen, was inzwischen getippt wurde, wenn die Nachricht ankommt (358)', async () => {
  const { page, done } = await received()
  await page.get('textarea').setValue('Und noch etwas')
  await done(204)
  expect(page.get('textarea').element.value).toBe('Und noch etwas')
})

it('sagt, dass die Verbindung fehlt und es weitergeht (358)', async () => {
  const { page } = await sent()
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
  computer.changed()
  await settle(3_500)
  await settle(BRIEF_MS)
  expect(line(page)[0]).toMatch(/^Keine Verbindung, wird erneut versucht …/)
})
