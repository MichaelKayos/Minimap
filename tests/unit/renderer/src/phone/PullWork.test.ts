// Vom Stand eines Pull Requests zur Arbeit daran: rote Prüfungen, Tickets, eine schon beantwortete Frage (remote-control/36).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PrView } from '@src/shared/pull-request-view'
import type { RemotePull } from '@src/shared/remote/pulls'
import { fakeComputer } from './fake-computer'
import { click, narrow, open, openTab, pairedPage, settle } from './phone-page'

const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21'
const checks: NonNullable<PrView['checks']> = [
  { name: 'Lint', state: 'passed' },
  { name: 'Build', state: 'running' },
  { name: 'Unit', state: 'failed' },
  { name: 'E2E', state: 'failed' }
]

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, start: true })
  computer.projects.push({ id: PROJECT, name: 'minimap' })
  computer.offers.set(PROJECT, { worktree: true, providers: [] })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

async function openPull(part: Partial<RemotePull> = {}, sessions: string[] = []) {
  const row = computer.addPull({ id: 'p', number: 12, title: 'CSV-Export', ...part })
  const tickets = { items: [{ name: 'Trennzeichen', state: 'gebaut' }], total: 1 }
  const view = { description: 'Listen', author: 'kim', assignees: [], branch: 'csv', base: 'main', tickets, checks }
  computer.pullViews.set('p', { row, view })
  computer.pullSessions.set('p', { sessions, worktree: true, startIn: PROJECT })
  const page = await pairedPage()
  await openTab(page, 'Backlog')
  await open(page)
  return page
}

it('zeigt die Arbeit vor dem Text: Tickets mit Fortschritt, dann die Beschreibung, dann Details', async () => {
  const page = await openPull({ progress: { built: 1, total: 1 } })
  expect(page.findAll('.view section > h2').map((item) => item.text())).toEqual(['Tickets', 'Beschreibung', 'Details'])
  expect(page.get('.view progress').attributes('aria-label')).toBe('1 von 1 Tickets gebaut')
})

it('führt von der Übersicht zu den fehlgeschlagenen Prüfungen und schlägt vor, sie zu beheben', async () => {
  const page = await openPull()
  const failed = page.get('.failed')
  expect(failed.text()).toBe('2 Prüfungen fehlgeschlagenUnit, E2E')
  await failed.trigger('click')
  await settle()
  expect(document.activeElement).toBe(page.get('[role=tabpanel]').element)
  expect(page.findAll('[role=tabpanel] .name').map((item) => item.text())).toEqual(['Unit', 'E2E', 'Build', 'Lint'])
  await click(page, 'Session starten')
  const field = page.get('textarea')
  expect(field.element.value).toBe('Behebe die fehlgeschlagenen Prüfungen: Unit, E2E')
  await field.setValue('Nur Unit')
  await click(page, 'Zurück')
  await click(page, 'Session starten')
  expect(page.get('textarea').element.value).toBe('Nur Unit')
})

it('nimmt einen unveränderten Vorschlag zurück und legt ihn nie in ein Antwortfeld', async () => {
  computer.add({ id: 's', title: 'Antwort', status: 'needs-you' }, { status: 'needs-you', writable: true })
  const page = await openPull()
  await click(page, 'Prüfungen')
  await click(page, 'Session starten')
  await click(page, 'Zurück')
  expect(sessionStorage.getItem('minimap-place')).not.toContain('Behebe')
  computer.pullSessions.set('p', { sessions: ['s'], worktree: true, startIn: PROJECT })
  computer.changed()
  await settle(16_000)
  await click(page, 'Zur Session')
  expect(page.get('.view h1').text()).toBe('Antwort')
  expect(sessionStorage.getItem('minimap-place')).not.toContain('Behebe')
})

it('fragt nicht noch einmal, solange eine Session die Antwort umsetzt', async () => {
  computer.add({ id: 's', title: 'Antwort', status: 'running' })
  const question = 'Welches Format?\n- CSV\n- JSON'
  const page = await openPull({ handover: 'question', question }, ['s'])
  expect(page.get('.request').text()).toContain('Welches Format?')
  expect(page.find('.request input, textarea').exists()).toBe(false)
  await click(page, 'Zur Session')
  expect(page.get('.view h1').text()).toBe('Antwort')
})

it('führt eine offene Frage von den anderen Reitern zur Übersicht', async () => {
  const page = await openPull({ handover: 'question', question: 'Welches Format?' })
  await click(page, 'Änderungen')
  expect(page.find('textarea').exists()).toBe(false)
  await click(page, 'Antworten')
  expect(page.get('.request').text()).toContain('Welches Format?')
  expect(page.find('textarea').exists()).toBe(true)
})

it('behält das gewählte Projekt zwischen Sessions und Backlog und beginnt darin eine neue Session', async () => {
  const other = PROJECT.replace('21', '22')
  computer.projects.push({ id: other, name: 'shop' })
  computer.offers.set(other, { worktree: true, providers: [] })
  computer.add({ id: 'a', title: 'Eins' })
  computer.add({ id: 'b', title: 'Zwei', project: 'shop' })
  computer.addPull({ id: 'x', title: 'Suche' })
  computer.addPull({ id: 'y', title: 'Druck', project: 'shop' })
  const page = await pairedPage()
  await page.get('.master select').setValue('shop')
  await openTab(page, 'Backlog')
  expect(page.findAll('.row-title').map((item) => item.text())).toEqual(['Druck'])
  await openTab(page, 'Chats')
  expect(page.get<HTMLSelectElement>('.dock select[aria-label="Projekt"]').element.value).toBe(other)
})
