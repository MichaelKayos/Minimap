// Die Inbox auf dem Handy (remote-control/80): lesen, antworten, beginnen, Aufträge steuern.
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { noticeOf } from '@src/renderer/src/phone/notice'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, openPage, openTab, pairedPage, settle, stubResize } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
const a = crypto.randomUUID()
const b = crypto.randomUUID()
const project = crypto.randomUUID()
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, pulls: true, start: true, control: true })
  computer.inbox.addProject(project, 'minimap')
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/')
})

async function inbox(): Promise<VueWrapper> {
  const page = await pairedPage()
  await openTab(page, 'Inbox')
  return page
}
async function openChat(title: string): Promise<VueWrapper> {
  const page = await inbox()
  const row = page.findAll('.row-button').find((item) => item.text().includes(title))
  await row!.trigger('click')
  await settle()
  return page
}
async function write(page: VueWrapper, text: string, send = 'Senden'): Promise<void> {
  await page.get('textarea').setValue(text)
  await click(page, send)
}
const moves = () => computer.inbox.act.mock.calls.map(([order]) => order.move)
const decision = {
  row: { title: 'Migration', asks: 'decision' as const },
  messages: [
    {
      ...{ id: b, from: 'Reviewer', agoMs: 1_000, body: 'Welchen Weg?' },
      asks: { decision: true, options: ['Neue Tabelle', 'Neue Spalte'], reason: 'Beides geht.' }
    }
  ]
}

it('zeigt zuerst, was dich braucht, und zählt es am Reiter', async () => {
  computer.inbox.add(a, { row: { title: 'Doku' } })
  computer.inbox.add(b, decision)
  const page = await inbox()
  expect(page.findAll('.row-title').map((item) => item.text())).toEqual(['Migration', 'Doku'])
  expect(page.findAll('h2').map((item) => item.text())).toEqual(['Braucht dich · 1', 'Unterhaltungen · 1'])
  expect(page.get('.row-button').text()).toContain('Entscheidung')
  expect(page.get('nav [aria-current]').text()).toMatch(/Inbox.*1|1.*Inbox/)
})

it('hat ohne die Erweiterung am Rechner keinen Reiter', async () => {
  computer.state.inbox = false
  const page = await pairedPage()
  expect(page.get('nav.tabs').text()).not.toContain('Inbox')
})

it('entscheidet erst mit einer gewählten Möglichkeit und schickt die Notiz mit', async () => {
  computer.inbox.add(a, decision)
  const page = await openChat('Migration')
  expect(page.text()).toContain('Beides geht.')
  await page.get('textarea').setValue('Mit Sicherung')
  expect(button(page, 'Entscheiden').attributes('disabled')).toBeDefined()
  await page.findAll('input[type=radio]')[1]!.setValue(true)
  await click(page, 'Entscheiden')
  expect(moves()).toEqual([{ kind: 'answer', chat: a, message: b, option: 1, note: 'Mit Sicherung' }])
})

it('beantwortet eine Frage ohne Möglichkeiten mit Text', async () => {
  const asks = { decision: false, options: [] }
  const messages = [{ id: b, from: 'Reviewer', agoMs: 1_000, body: 'Soll ich?', asks }]
  computer.inbox.add(a, { row: { title: 'Review', asks: 'question' }, messages })
  const page = await openChat('Review')
  expect(page.get('.asked').text()).toBe('Frage')
  await write(page, 'Ja, bitte')
  expect(moves()).toEqual([{ kind: 'answer', chat: a, message: b, note: 'Ja, bitte' }])
})

it('schreibt ohne offene Frage dem Agenten und behält den Text, wenn es nicht ankam, mit derselben Kennung', async () => {
  computer.inbox.add(a, { row: { title: 'Doku' } })
  const page = await openChat('Doku')
  computer.inbox.act.mockReturnValueOnce('lost')
  await write(page, 'Danke')
  expect(page.text()).toContain('Unbestätigt.')
  expect(page.get('textarea').element.value).toBe('Danke')
  await click(page, 'Senden')
  expect(moves()).toEqual(Array(2).fill({ kind: 'send', chat: a, to: 'agent:reviewer', body: 'Danke' }))
  const [first, second] = computer.inbox.act.mock.calls.map(([order]) => order.request)
  expect(second).toBe(first)
  expect(page.get('textarea').element.value).toBe('')
})

it('beginnt unter der Liste eine Unterhaltung und öffnet sie', async () => {
  computer.inbox.act.mockImplementationOnce(() => {
    computer.inbox.add(a, { row: { title: 'Export' } })
    return { chat: a }
  })
  const page = await inbox()
  await write(page, 'Prüfe den Export')
  expect(computer.inbox.act.mock.calls[0]![0]).toMatchObject({
    project,
    move: { kind: 'begin', to: 'agent:reviewer', body: 'Prüfe den Export' }
  })
  expect(page.get('.view h1').text()).toBe('Export')
})

it('stoppt einen Auftrag erst nach der Rückfrage, startet ihn ohne', async () => {
  const orders = [
    { id: b, agent: 'Reviewer', state: 'running' as const, actions: ['stop' as const] },
    { id: project, agent: 'Tester', state: 'approval' as const, actions: ['run' as const] }
  ]
  computer.inbox.add(a, { row: { title: 'Doku' }, orders })
  const page = await openChat('Doku')
  await click(page, 'Stoppen')
  expect(page.text()).toContain('Reviewer stoppen?')
  expect(moves()).toEqual([])
  await click(page, 'Abbrechen')
  await click(page, 'Starten')
  expect(moves()).toEqual([{ kind: 'order', chat: a, order: project, action: 'run' }])
})

it('archiviert im Kopf und führt zur Liste', async () => {
  computer.inbox.add(a, { row: { title: 'Doku' } })
  const page = await openChat('Doku')
  await click(page, 'Archivieren')
  expect(moves()).toEqual([{ kind: 'archive', chat: a, on: true }])
  expect(page.find('.view').exists()).toBe(false)
})

it('zeigt das Archiv nur auf Wunsch und holt daraus zurück', async () => {
  computer.inbox.add(a, { row: { title: 'Doku' } })
  computer.inbox.add(b, { row: { title: 'Alt', archived: true } })
  const page = await inbox()
  expect(page.findAll('.row-title').map((item) => item.text())).toEqual(['Doku'])
  await page.get('.chips select').setValue('archive')
  await page.get('.row-button').trigger('click')
  await settle()
  await click(page, 'Zurückholen')
  expect(moves()).toEqual([{ kind: 'archive', chat: b, on: false }])
})

it('zeigt ohne das Recht zu starten nur, was geschrieben steht', async () => {
  computer.state.start = false
  computer.inbox.add(a, decision)
  const page = await openChat('Migration')
  expect(page.text()).toContain('Neue Tabelle')
  expect([page.find('textarea').exists(), page.find('input[type=radio]').exists()]).toEqual([false, false])
  expect(page.findAll('button').map((item) => item.attributes('aria-label'))).not.toContain('Archivieren')
})

it('kehrt zur Liste zurück, wenn es die Unterhaltung nicht mehr gibt, und öffnet sie aus einer Meldung', async () => {
  computer.inbox.add(a, { row: { title: 'Doku' } })
  localStorage.setItem('minimap-profil', 'zugang')
  history.replaceState(null, '', '/#' + noticeOf('inbox', a))
  const page = await openPage()
  expect(page.get('.view h1').text()).toBe('Doku')
  computer.inbox.chats.clear()
  computer.inbox.list.rows.splice(0)
  computer.changed()
  await settle(15_000)
  expect(page.find('.view').exists()).toBe(false)
  expect(page.text()).toContain('Diese Unterhaltung ist nicht mehr verfügbar.')
})
