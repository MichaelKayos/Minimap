// Was dich braucht, findet man von überall, und nach der Antwort das Nächste (remote-control/35).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteRequest } from '@src/shared/remote'
import { NEXT_MS } from '@src/renderer/src/phone/composables/use-asked'
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, openPage, openTab, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, control: true })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

type Page = Awaited<ReturnType<typeof openPage>>
const tab = (page: Page, name: string) =>
  page
    .findAll('nav.tabs button')
    .map((item) => item.text())
    .find((text) => text.startsWith(name))
const command: RemoteRequest = {
  requestId: 'r',
  actionId: 'a',
  runId: 'l',
  kind: 'command',
  subject: 'npm test',
  choices: [],
  canApprove: true,
  forSession: false
}

describe('Die Zahl am Reiter', () => {
  it('nennt wartende Pull Requests, ohne dass jemand das Backlog öffnet, und folgt ihm, wenn es offen ist', async () => {
    const pull = computer.addPull({ id: 'p', title: 'Suche', handover: 'question' })
    const page = await pairedPage()
    expect(tab(page, 'Backlog')).toBe('Backlog1 braucht dich')
    expect(computer.reads).not.toContain('/pulls')
    await openTab(page, 'Backlog')
    Object.assign(pull, { handover: 'running' })
    await settle(16_000)
    expect(tab(page, 'Backlog')).toBe('Backlog')
  })

  it('behält die neue Zahl, wenn die Einzelheiten eines Pull Requests nur dessen CI nachtragen', async () => {
    const pull = computer.addPull({ id: 'p', title: 'Suche' })
    const other = computer.addPull({ id: 'q', title: 'Druck' })
    const checks = [{ name: 'Unit', state: 'failed' as const }]
    const tickets = { items: [], total: 0 }
    const view = { description: '', author: 'kim', assignees: [], branch: 'b', base: 'main', tickets, checks }
    computer.pullViews.set('p', 'pending')
    const page = await pairedPage()
    await openTab(page, 'Backlog')
    await open(page)
    Object.assign(other, { handover: 'question' })
    await settle(61_000)
    expect(tab(page, 'Backlog')).toBe('Backlog1 braucht dich')
    computer.pullViews.set('p', { row: pull, view })
    await settle(5_000)
    expect(page.find('.failed').exists()).toBe(true)
    expect(tab(page, 'Backlog')).toBe('Backlog1 braucht dich')
  })

  it('zählt über einer offenen Session weiter, auch nach dem Neuladen dort', async () => {
    computer.add({ id: 'a', title: 'Eins' }, { writable: true })
    computer.add({ id: 'b', title: 'Zwei' })
    const page = await pairedPage()
    await open(page)
    computer.rows[1]!.status = 'needs-you'
    computer.changed()
    await settle()
    expect(tab(page, 'Chats')).toBe('Chats1 braucht dich')
    page.unmount()
    const again = await openPage()
    expect(again.get('.view h1').text()).toBe('Eins')
    expect(tab(again, 'Chats')).toBe('Chats1 braucht dich')
  })
})

describe('Eine Zeile', () => {
  it.each([
    ['command', 'Befehl: npm test'],
    ['file', 'Dateiänderung: npm test'],
    ['question', 'npm test']
  ] as const)('sagt, was die Session will: %s', async (kind, words) => {
    computer.add({ id: 'a', status: 'needs-you', place: 'chat', asks: { kind, subject: 'npm test' } })
    const page = await pairedPage()
    expect(page.get('.waiting').text()).toBe(words)
    expect(page.get('.row-meta').text()).not.toContain('Chat')
  })

  it('nennt ihren Pull Request; aus der Session führt ein Knopf zu ihm und „Zurück“ wieder in sie', async () => {
    const pull = computer.addPull({ id: 'p', number: 33, title: 'CSV-Export' })
    computer.add({ id: 'a', title: 'Export bauen', pull })
    const tickets = { items: [], total: 0 }
    const view = { description: '', author: 'kim', assignees: [], branch: 'csv', base: 'main', tickets }
    computer.pullViews.set('p', { row: pull, view })
    const page = await pairedPage()
    expect(page.get('.row-meta').text()).toContain('#33')
    await open(page)
    await page.get('[aria-label="Pull Request #33"]').trigger('click')
    await settle()
    expect(page.get('.view h1').text()).toBe('CSV-Export')
    await click(page, 'Zurück')
    expect(page.get('.view h1').text()).toBe('Export bauen')
  })
})

it('bietet nach einer Entscheidung die nächste wartende Session an, vorher nicht', async () => {
  computer.add(
    { id: 'a', title: 'Eins', status: 'needs-you' },
    { status: 'needs-you', runId: 'l', requests: [command] }
  )
  computer.add({ id: 'b', title: 'Zwei', status: 'needs-you' })
  const page = await pairedPage()
  await open(page)
  expect(page.text()).not.toContain('Nächste')
  await settle(GUARD_MS)
  Object.assign(computer.views.get('a')!, { status: 'running', requests: [], writable: true })
  computer.rows[0]!.status = 'running'
  await click(page, 'Einmal erlauben')
  // Bis dahin könnte noch eine Anfrage derselben Session folgen.
  await settle(NEXT_MS)
  await click(page, 'Nächste: Zwei')
  expect(page.get('.view h1').text()).toBe('Zwei')
})

describe('„Nächste“', () => {
  /** Beantwortet die offene Session und gibt die Seite zurück. */
  async function answered(page: Page): Promise<void> {
    await settle(GUARD_MS)
    Object.assign(computer.views.get('a')!, { status: 'running', requests: [], writable: true })
    computer.rows[0]!.status = 'running'
    await click(page, 'Einmal erlauben')
    // Bis dahin könnte noch eine Anfrage derselben Session folgen.
    await settle(NEXT_MS)
  }
  const asking = { status: 'needs-you' as const, runId: 'l', requests: [command] }

  it('führt auch in ein anderes Projekt', async () => {
    computer.add({ id: 'a', title: 'Chat A', status: 'needs-you' }, asking)
    computer.add({ id: 'b', title: 'Chat B', project: 'shop', status: 'needs-you', quietMs: 9 })
    const page = await pairedPage()
    await open(page)
    await answered(page)
    await click(page, 'Nächste: Chat B')
    expect(page.get('.view h1').text()).toBe('Chat B')
  })

  it('übergeht eine Session, der man hier nicht antworten kann', async () => {
    computer.add({ id: 'a', title: 'Eins', status: 'needs-you' }, asking)
    computer.add({ id: 'b', title: 'Zu', status: 'needs-you', closed: true })
    computer.add({ id: 'c', title: 'Drei', status: 'needs-you' })
    const page = await pairedPage()
    await open(page)
    await answered(page)
    expect(button(page, 'Nächste: Drei').exists()).toBe(true)
  })
})

it('zeigt am Entwurf keine Antwort ohne ihre Frage, sondern den Weg zu ihr', async () => {
  const request = { ...command, kind: 'question' as const, subject: 'Welches Format?', choices: ['CSV', 'JSON'] }
  const draft = { outcome: 'Export', decisions: [], open: ['Format'], tickets: [] }
  computer.add(
    { id: 'a', title: 'Export', status: 'needs-you', idea: {} },
    { status: 'needs-you', runId: 'l', requests: [request], draft }
  )
  const page = await pairedPage()
  await open(page)
  await click(page, 'Entwurf')
  expect(page.find('textarea').exists()).toBe(false)
  await button(page, 'Antworten').trigger('click')
  await settle()
  expect(page.get('.request').text()).toContain('Welches Format?')
  expect(page.find('textarea').exists()).toBe(true)
})

it('sagt ohne Rechner, dass nichts geladen ist, statt endlos zu laden', async () => {
  localStorage.setItem('minimap-profil', 'zugang')
  computer.state.online = false
  const page = await openPage()
  await openTab(page, 'Chats')
  await settle(5_000)
  expect(page.get('.master').text()).toContain('Nicht geladen')
})
