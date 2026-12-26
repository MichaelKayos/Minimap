// Zurück-Geste und Neuladen (remote-control/18): Das Handy bleibt, wo es war.
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeComputer } from './fake-computer'
import { click, narrow, open, openPage, openTab, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, start: true })
  computer.add({ id: 'a', title: 'Suchindex' }, { writable: true })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

/** Was der Browser bei der Zurück-Geste meldet: den Eintrag davor. */
async function gesture(place: number): Promise<void> {
  history.replaceState({ place }, '')
  dispatchEvent(new PopStateEvent('popstate', { state: { place } }))
  await settle()
}

it('schließt mit der Zurück-Geste die Session und setzt den Fokus auf ihre Zeile', async () => {
  const page = await pairedPage()
  const push = vi.spyOn(history, 'pushState')
  await open(page)
  expect(push).toHaveBeenCalledOnce()
  expect(page.find('.view h1').text()).toBe('Suchindex')
  await gesture(0)
  expect(page.find('.view').exists()).toBe(false)
  expect(document.activeElement?.textContent).toContain('Suchindex')
})

it('führt aus einem Reiter erst zur Liste zurück, bevor die Seite endet', async () => {
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await gesture(0)
  expect(page.get('nav.tabs [aria-current]').text()).toBe('Chats')
  expect(document.title).toBe('Chats · Minimap')
})

it('führt auch aus einer Session über einen anderen Reiter gleich zur Liste zurück', async () => {
  const page = await pairedPage()
  await open(page)
  const push = vi.spyOn(history, 'pushState')
  await openTab(page, 'Einstellungen')
  expect(push).not.toHaveBeenCalled()
  await gesture(0)
  expect(page.get('nav.tabs [aria-current]').text()).toBe('Chats')
})

it('geht mit „Zurück“ im Verlauf zurück und legt beim Wechsel der Reiter nichts an', async () => {
  const page = await pairedPage()
  await open(page)
  const back = vi.spyOn(history, 'go').mockImplementation(() => {})
  await click(page, 'Zurück')
  expect(back).toHaveBeenCalledWith(-1)
  expect(page.find('.view').exists()).toBe(false)
  await click(page, 'Einstellungen')
  const push = vi.spyOn(history, 'pushState')
  await click(page, 'Backlog')
  expect(push).not.toHaveBeenCalled()
})

it('steht nach dem Neuladen in derselben Session mit dem angefangenen Text', async () => {
  const page = await pairedPage()
  await open(page)
  await page.get('textarea').setValue('Angefangen')
  page.unmount()
  const again = await openPage()
  expect(again.get('.view h1').text()).toBe('Suchindex')
  expect(again.get('textarea').element.value).toBe('Angefangen')
  await gesture(0)
  expect(again.find('.view').exists()).toBe(false)
})

it('steht nach dem Neuladen bei den Chats mit dem angefangenen Auftrag', async () => {
  const page = await pairedPage()
  await page.get('textarea').setValue('Prüfe die Tests')
  page.unmount()
  expect((await openPage()).get('textarea').element.value).toBe('Prüfe die Tests')
})

it('behält angefangene Texte, wenn der Weg aus einer älteren Fassung stammt', async () => {
  const page = await pairedPage()
  await page.get('textarea').setValue('Prüfe die Tests')
  page.unmount()
  const kept = JSON.parse(sessionStorage.getItem('minimap-place')!) as object
  sessionStorage.setItem('minimap-place', JSON.stringify({ ...kept, routes: [{ tab: 'sessions' }] }))
  expect((await openPage()).get('textarea').element.value).toBe('Prüfe die Tests')
})

it('vergisst alles, sobald der Zugang nicht mehr gilt, und liest nichts Fremdes', async () => {
  const page = await pairedPage()
  await open(page)
  await page.get('textarea').setValue('Geheim')
  page.unmount()
  localStorage.clear()
  const locked = await openPage()
  expect(sessionStorage.getItem('minimap-place')).toBeNull()
  locked.unmount()
  sessionStorage.setItem('minimap-place', '{"routes":[{"tab":"fremd"}]}')
  localStorage.setItem('minimap-profil', 'zugang')
  expect((await openPage()).find('nav.tabs [aria-current]').text()).toBe('Chats')
})

const view = {
  description: 'Export',
  author: 'kim',
  assignees: [],
  branch: 'csv',
  base: 'main',
  tickets: { items: [], total: 0 }
}

it('steht nach dem Neuladen im selben Reiter des Pull Requests', async () => {
  computer.pullViews.set('p', { row: computer.addPull({ id: 'p', number: 12, title: 'CSV-Export' }), view })
  const page = await pairedPage()
  await openTab(page, 'Backlog')
  await open(page)
  const push = vi.spyOn(history, 'pushState')
  await page.findAll('.view [role="tab"]')[1]!.trigger('click')
  await settle()
  expect(push).not.toHaveBeenCalled()
  const chosen = () => page.get('.view [role="tab"][aria-selected="true"]')
  const name = chosen().text()
  expect(page.find(`#${chosen().attributes('aria-controls')}`).exists()).toBe(true)
  page.unmount()
  expect((await openPage()).get('.view [role="tab"][aria-selected="true"]').text()).toBe(name)
})

it('steht nach dem Neuladen im Entwurf und kommt aus dem Pull Request der Idee dorthin zurück', async () => {
  const draft = { outcome: 'Eine Datei', decisions: [], open: [], tickets: ['Export'] }
  computer.add({ id: 'i', title: 'Export', idea: {} }, { writable: true, draft, publication: { number: 12 } })
  const row = computer.addPull({ id: 'p', number: 12, title: 'CSV-Export', project: computer.rows.at(-1)!.project })
  computer.pullViews.set('p', { row, view })
  const page = await pairedPage()
  await openTab(page, 'Backlog')
  await openTab(page, 'Chats')
  await page.findAll('.row-button').at(-1)!.trigger('click')
  await settle()
  await click(page, 'Entwurf')
  page.unmount()
  const again = await openPage()
  expect(again.get('.view .outcome').text()).toBe('Eine Datei')
  await click(again, '#12')
  expect(again.get('.view h1').text()).toBe('CSV-Export')
  vi.spyOn(history, 'go').mockImplementation(() => {})
  await click(again, 'Zurück')
  expect(again.get('.view h1').text()).toBe('Export')
  expect(again.find('.view .outcome').exists()).toBe(true)
})
