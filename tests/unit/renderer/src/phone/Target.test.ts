/** Von jeder Seite aus in eine laufende Session schreiben (remote-control/269). */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { SURE_MS } from '@src/renderer/src/phone/composables/use-sure-gone'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { remotePaths, type RemoteView } from '@src/shared/remote'
import { fakeComputer, holdOrders } from './fake-computer'
import { button, click, narrow, open, openPage, openTab, pairedPage, settle, stubResize } from './phone-page'

const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21'
const PULL = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b20'
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, inbox: true, start: true, control: true })
  computer.projects.push({ id: PROJECT, name: 'minimap' })
  computer.offers.set(PROJECT, {
    worktree: true,
    providers: [
      {
        id: 'claude',
        state: 'ready',
        models: [{ id: 'opus', efforts: [], defaultEffort: null }],
        profiles: ['ask-first']
      }
    ]
  })
  computer.add({ id: 'feedback', title: 'Feedback', quietMs: 5_000 }, { writable: true })
  computer.add({ id: 'umbau', title: 'Umbau', quietMs: 1_000 }, { writable: true })
  computer.histories.set('feedback', [
    { kind: 'message', role: 'user', text: 'Los' },
    { kind: 'message', role: 'assistant', text: '## Stand\n\n**Drei** Punkte notiert.' }
  ])
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/')
})

const head = (page: VueWrapper) => page.find('[data-slot=target]')
const line = (page: VueWrapper) => page.get('[data-slot=target-line]').text()
const field = (page: VueWrapper) => page.get<HTMLTextAreaElement>('.foot textarea')
const heading = (page: VueWrapper) => page.findAll('h1').at(-1)?.text()
const prompts = () => computer.sent.filter(({ path }) => path === remotePaths.prompt).map(({ body }) => body)

/** Wählt im Blatt die Session mit diesem Namen. */
async function choose(page: VueWrapper, title = 'Feedback'): Promise<void> {
  await page.get('[data-slot=target-choice]').trigger('click')
  await settle()
  const row = page.findAll('dialog [data-slot=row]').find((item) => item.text().includes(title))
  await row!.trigger('click')
  await settle()
}
/** Verknüpft und auf der Seite dieses Reiters. */
async function linked(tab = 'Einstellungen'): Promise<VueWrapper> {
  const page = await pairedPage()
  await openTab(page, tab)
  await choose(page)
  return page
}
async function send(page: VueWrapper, text: string): Promise<void> {
  await field(page).setValue(text)
  await page.get('.foot .send').trigger('click')
  await settle()
}
/** Der Rechner zeigt für die verknüpfte Session diesen Stand. */
async function becomes(view: Partial<RemoteView>): Promise<void> {
  computer.views.set('feedback', { ...computer.views.get('feedback')!, ...view })
  computer.changed()
  await settle()
}

describe('Wählen', () => {
  it('bietet nur an, was läuft und Nachrichten annimmt, zuletzt benutzte zuerst, mit Suche', async () => {
    computer.add({ id: 'fertig', title: 'Beendet', status: 'ended' })
    computer.add({ id: 'fremd', title: 'Fremdes Terminal', kind: 'terminal', place: 'external' })
    computer.add({ id: 'zu', title: 'Geschlossen', closed: true })
    const page = await pairedPage()
    await page.get('[data-slot=target-choice]').trigger('click')
    await settle()
    const titles = () => page.findAll('dialog [data-slot=row-title]').map((item) => item.text())
    expect(titles()).toEqual(['Umbau', 'Feedback'])
    await page.get('dialog input').setValue('feed')
    expect(titles()).toEqual(['Feedback'])
    await page.get('dialog input').setValue('nichts')
    expect(page.get('dialog').text()).toContain('Keine Session gefunden')
  })

  it('zeigt Name, Stand und letzte Nachricht und folgt der Session', async () => {
    const page = await linked()
    expect(page.get('[data-slot=target-title]').text()).toBe('Feedback')
    expect(head(page).get('[data-slot=state]').text()).toBe('frei')
    expect(line(page)).toBe('Stand Drei Punkte notiert.')
    computer.histories.set('feedback', [{ kind: 'message', role: 'user', text: 'Weiter\nso' }])
    computer.rows[0]!.title = 'Rückmeldung'
    await becomes({ status: 'running', queues: true, writable: false })
    expect(line(page)).toBe('Du: Weiter so')
    expect(page.get('[data-slot=target-title]').text()).toBe('Rückmeldung')
    expect(head(page).get('[data-slot=state]').text()).not.toBe('frei')
  })
})

describe('Auf jeder Seite', () => {
  it.each(['Projekte', 'Backlog', 'Chats', 'Inbox', 'Einstellungen'])('steht es unter %s, nur einmal', async (tab) => {
    computer.inbox.addProject(PROJECT, 'minimap')
    const page = await linked()
    await openTab(page, tab)
    expect(page.findAll('textarea')).toHaveLength(1)
    await send(page, 'Von hier')
    expect(prompts()).toMatchObject([{ id: 'feedback', prompt: 'Von hier' }])
  })

  it('steht unter Agenten, Berichten und einem Bericht', async () => {
    computer.pages.add({ id: 'bericht', title: 'Lage' })
    const page = await linked()
    await click(page, 'Agenten')
    expect(head(page).exists()).toBe(true)
    await openTab(page, 'Projekte')
    await click(page, 'Berichte')
    expect(head(page).exists()).toBe(true)
    await page.get('.view [data-slot=row]').trigger('click')
    await settle()
    expect(heading(page)).toBe('Lage')
    expect(head(page).exists()).toBe(true)
  })

  it('geht unter einem Pull Request vor; gelöst beginnt dort wieder ein Chat dazu', async () => {
    const row = computer.addPull({ id: PULL, number: 12, title: 'CSV-Export' })
    const tickets = { items: [], total: 0 }
    const view = { description: '', author: 'kim', assignees: [], branch: 'csv', base: 'main', tickets }
    computer.pullViews.set(PULL, { row, view })
    computer.pullSessions.set(PULL, { sessions: [], worktree: true, startIn: PROJECT })
    const page = await linked('Backlog')
    await open(page)
    expect(heading(page)).toContain('CSV-Export')
    expect(page.findAll('.view textarea')).toHaveLength(0)
    await click(page, 'Verknüpfung lösen')
    expect(head(page).exists()).toBe(false)
    expect(page.findAll('.view textarea')).toHaveLength(1)
  })

  it('geht unter einer Frage der Inbox vor; „Antworten“ löst es', async () => {
    const chat = crypto.randomUUID()
    computer.inbox.addProject(PROJECT, 'minimap')
    computer.inbox.add(chat, {
      row: { title: 'Migration', asks: 'decision' },
      messages: [
        {
          ...{ id: crypto.randomUUID(), from: 'Reviewer', agoMs: 1_000, body: 'Welchen Weg?' },
          asks: { decision: true, options: ['A', 'B'], reason: 'Beides geht.' }
        }
      ]
    })
    const page = await linked()
    await openTab(page, 'Inbox')
    await open(page)
    expect(page.findAll('textarea')).toHaveLength(1)
    await click(page, 'Antworten')
    expect(head(page).exists()).toBe(false)
    expect(page.findAll('.view textarea')).toHaveLength(1)
  })

  it('übersteht Neuladen und endet mit dem Lösen', async () => {
    const page = await linked()
    page.unmount()
    const again = await openPage()
    expect(head(again).exists()).toBe(true)
    await click(again, 'Verknüpfung lösen')
    again.unmount()
    expect(head(await openPage()).exists()).toBe(false)
  })

  it('verschwindet mit dem Zugang', async () => {
    const page = await linked()
    computer.state.token = 'neu'
    computer.drop()
    await settle(5_000)
    expect(head(page).exists()).toBe(false)
    expect(localStorage.getItem('minimap-target')).toBeNull()
  })
})

describe('Senden', () => {
  it('lässt die Seite, wie sie ist, und kommt einmal an, auch beim Doppeltipp', async () => {
    const page = await linked()
    const before = history.length
    await field(page).setValue('Der Knopf fehlt')
    const knob = page.get('.foot .send')
    await Promise.all([knob.trigger('click'), knob.trigger('click')])
    await settle()
    expect(prompts()).toMatchObject([{ id: 'feedback', prompt: 'Der Knopf fehlt' }])
    expect(heading(page)).toBe('Einstellungen')
    expect(history.length).toBe(before)
    expect(field(page).element.value).toBe('')
    expect(computer.sent.some(({ path }) => path === remotePaths.start)).toBe(false)
  })

  it('zeigt, was am Rechner auf das Ende des Laufs wartet', async () => {
    const page = await linked()
    await becomes({ status: 'running', queues: true, writable: false })
    await send(page, 'Danach das')
    expect(prompts()).toHaveLength(1)
    await becomes({ waiting: { messages: [{ id: 'w', text: 'Danach das' }] } })
    expect(line(page)).toBe('Wartet: Danach das')
    await becomes({ waiting: { messages: [{ id: 'w', text: 'Danach das' }], paused: true } })
    expect(line(page)).toBe('Pausiert: Danach das')
  })

  it('zeigt eine Nachricht, die unterwegs ist', async () => {
    const page = await linked()
    const answers = holdOrders(computer)
    await send(page, 'Unterwegs')
    expect(line(page)).toBe('Wird gesendet: Unterwegs')
    answers.release()
    await settle()
    expect(line(page)).toBe('Stand Drei Punkte notiert.')
  })

  it.each([
    ['busy', 'Gerade belegt.'],
    ['closed', 'Projekt nicht geöffnet.'],
    ['gone', 'Diese Session gibt es am Rechner nicht mehr.']
  ] as const)('behält den Text mit Grund, wenn der Rechner ablehnt: %s', async (reason, words) => {
    const page = await linked()
    computer.state.refuse = reason
    await send(page, 'Bleibt stehen')
    expect(page.get('.foot [role=alert]').text()).toBe(words)
    expect(field(page).element.value).toBe('Bleibt stehen')
  })

  it.each([
    ['kommt an', undefined, 'Und mehr'],
    ['wird abgelehnt', 'busy', 'Unterwegs\n\nUnd mehr']
  ] as const)('behält, was man weitertippt, während eine unterwegs ist; sie %s', async (_end, refuse, left) => {
    const page = await linked()
    const answers = holdOrders(computer)
    await send(page, 'Unterwegs')
    expect(field(page).element.value).toBe('')
    await field(page).setValue('Und mehr')
    expect(field(page).element.value).toBe('Und mehr')
    if (refuse) computer.state.refuse = refuse
    answers.release()
    await settle()
    expect(field(page).element.value).toBe(left)
  })

  it('schickt nach einem Abriss dieselbe Nachricht, auch aus dem geöffneten Chat', async () => {
    const page = await linked()
    const answered = computer.fetch
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      if (path === remotePaths.prompt) {
        await answered(path, init)
        throw new TypeError('Failed to fetch')
      }
      return answered(path, init)
    })
    await send(page, 'Einmal')
    await settle(60_000)
    vi.stubGlobal('fetch', answered)
    await settle(5_000)
    expect(field(page).element.value).toBe('Einmal')
    await page.get('[data-slot=target-open]').trigger('click')
    await settle(1_000)
    await page.get('.view textarea').trigger('focusin')
    await page.get('.view .send').trigger('click')
    await settle()
    const requests = prompts().map((body) => (body as { request: string }).request)
    expect(requests.length).toBeGreaterThan(1)
    expect(new Set(requests).size).toBe(1)
  })
})

describe('Das Ziel', () => {
  it('nimmt beim Lösen und Wechseln den Text nicht mit', async () => {
    const page = await linked()
    await field(page).setValue('Nur für Feedback')
    await click(page, 'Verknüpfung lösen')
    expect(page.get('textarea').element.value).toBe('')
    await choose(page, 'Umbau')
    expect(page.get('[data-slot=target-title]').text()).toBe('Umbau')
    expect(field(page).element.value).toBe('')
    await click(page, 'Verknüpfung lösen')
    await choose(page)
    expect(field(page).element.value).toBe('Nur für Feedback')
    expect(prompts()).toEqual([])
  })

  it('bleibt für eine Nachricht unterwegs dasselbe, auch wenn man inzwischen wechselt', async () => {
    const page = await linked()
    const answers = holdOrders(computer)
    await send(page, 'An Feedback')
    await click(page, 'Verknüpfung lösen')
    await choose(page, 'Umbau')
    answers.release()
    await settle()
    expect(prompts()).toMatchObject([{ id: 'feedback', prompt: 'An Feedback' }])
    expect(field(page).element.value).toBe('')
  })

  it('öffnet mit einem Tipp den Chat; zurück führt auf die vorige Seite', async () => {
    const page = await linked()
    await click(page, 'Agenten')
    await page.get('[data-slot=target-open]').trigger('click')
    await settle()
    expect(heading(page)).toBe('Feedback')
    await page.get('.view .back').trigger('click')
    await settle()
    expect(heading(page)).toBe('Agenten')
  })

  it('ruht in einem offenen Chat: Dort schreibt das Feld in diesen', async () => {
    const page = await linked('Chats')
    const row = page.findAll('.master [data-slot=row]').find((item) => item.text().includes('Umbau'))
    await row!.trigger('click')
    await settle()
    expect(head(page).exists()).toBe(false)
    expect(page.findAll('.view textarea')).toHaveLength(1)
    await page.get('.view textarea').setValue('An Umbau')
    await click(page, 'Senden')
    expect(prompts()).toMatchObject([{ id: 'umbau', prompt: 'An Umbau' }])
    await page.get('.view .back').trigger('click')
    await settle()
    expect(head(page).exists()).toBe(true)
  })
})

describe('Was nur im Chat geht', () => {
  const request = { requestId: 'q', actionId: 'a', runId: 'r', canApprove: true }
  it.each([
    [{ ...request, kind: 'command' as const, subject: 'npm test' }, 'Befehl: npm test'],
    [{ ...request, kind: 'question' as const, subject: 'Welcher Weg?' }, 'Welcher Weg?']
  ])('nennt die offene Anfrage, bietet keine Freigabe und führt hin', async (asked, words) => {
    const page = await linked()
    await field(page).setValue('ja')
    await becomes({ status: 'needs-you', writable: false, requests: [asked] })
    expect(line(page)).toBe(words)
    expect(head(page).get('[data-slot=state]').text()).toBe('braucht dich')
    expect(page.get('.foot .send').attributes()).toHaveProperty('disabled')
    expect(page.get('.foot').text()).not.toContain('erlauben')
    expect(field(page).element.value).toBe('ja')
    await page.get('[data-slot=target-open]').trigger('click')
    await settle()
    expect(heading(page)).toBe('Feedback')
    expect(computer.sent).toEqual([])
  })
})

describe('Nimmt die Session nichts mehr an', () => {
  it.each([
    ['ihr Projekt ist zu', { closed: true, writable: false } as const, 'Projekt nicht geöffnet'],
    ['sie endete', { status: 'ended', writable: false } as const, 'Session am Rechner prüfen']
  ])('%s: Grund und Text bleiben stehen, nichts geht ab', async (_name, view, reason) => {
    const page = await linked()
    await field(page).setValue('Nicht verlieren')
    await becomes(view)
    expect(line(page)).toBe(reason)
    expect(field(page).element.value).toBe('Nicht verlieren')
    expect(button(page, 'Senden').attributes()).toHaveProperty('disabled')
    await page.get('.foot .send').trigger('click')
    await settle()
    expect(computer.sent).toEqual([])
  })

  it('sie liegt im Archiv: ebenso, und wieder zurück geht es weiter', async () => {
    const page = await linked()
    await field(page).setValue('Nicht verlieren')
    const [row] = computer.rows.splice(0, 1)
    const view = computer.views.get('feedback')!
    computer.views.delete('feedback')
    computer.changed()
    await settle(SURE_MS)
    expect(page.get('[data-slot=target-title]').text()).toBe('Feedback')
    expect(line(page)).toBe('Diese Session ist nicht mehr verfügbar.')
    expect(field(page).element.value).toBe('Nicht verlieren')
    expect(button(page, 'Senden').attributes()).toHaveProperty('disabled')
    expect(page.get('[data-slot=target-open]').attributes()).toHaveProperty('disabled')
    computer.rows.push(row!)
    computer.views.set('feedback', view)
    computer.changed()
    await settle()
    await page.get('.foot .send').trigger('click')
    await settle()
    expect(prompts()).toMatchObject([{ id: 'feedback', prompt: 'Nicht verlieren' }])
  })
})
