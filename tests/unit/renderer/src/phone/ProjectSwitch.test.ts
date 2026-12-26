// Der Projektumschalter der Handyseite (remote-control/83): unter „Einstellungen“ wählen, am Rechner öffnen, merken.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, openPage, openTab, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
let page: VueWrapper
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  narrow()
  computer = fakeComputer()
  computer.state.start = true
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  page.unmount()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const shop = { id: crypto.randomUUID(), name: 'shop' }
const minimap = { id: crypto.randomUUID(), name: 'minimap' }
const offer = {
  worktree: true,
  providers: [
    {
      id: 'claude',
      state: 'ready' as const,
      models: [{ id: 'opus', efforts: [], defaultEffort: null }],
      profiles: ['read-only' as const]
    }
  ]
}
const settings = () => page.get('select[aria-label="Projekt"]')
async function pick(id: string): Promise<void> {
  await settings().setValue(id)
  await settle()
}

it('zeigt nur das gewählte Projekt, auch nach dem Neuladen, und nennt es als leer statt alle zu zeigen', async () => {
  computer.projects.push(minimap, shop)
  computer.add({ id: 'Titelzeile', project: 'minimap' })
  page = await pairedPage()
  await openTab(page, 'Einstellungen')
  expect(
    settings()
      .findAll('option')
      .map((option) => option.text())
  ).toEqual(['Alle Projekte', 'minimap', 'shop'])
  await pick(shop.id)
  await openTab(page, 'Chats')
  expect(page.get('header').text()).toContain('shop')
  expect(page.text()).not.toContain('Titelzeile')
  page.unmount()
  page = await openPage()
  expect(page.text()).not.toContain('Titelzeile')
  await openTab(page, 'Einstellungen')
  await pick('')
  await openTab(page, 'Chats')
  expect(page.text()).toContain('Titelzeile')
  expect(computer.open).not.toHaveBeenCalled()
})

it('gilt auch in Inbox, Backlog und Agenten', async () => {
  Object.assign(computer.state, { inbox: true, pulls: true, control: true })
  for (const { id, name } of [minimap, shop]) {
    computer.projects.push({ id, name })
    computer.pulls.projects.push({ name })
    computer.inbox.addProject(id, name)
    computer.inbox.add(crypto.randomUUID(), { row: { title: `Frage aus ${name}`, project: name } })
    computer.addPull({ id: name, title: `Umbau von ${name}`, project: name })
  }
  page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await pick(shop.id)
  await openTab(page, 'Inbox')
  expect(page.text()).toContain('Frage aus shop')
  expect(page.text()).not.toContain('Frage aus minimap')
  await openTab(page, 'Backlog')
  expect(page.text()).toContain('Umbau von shop')
  expect(page.text()).not.toContain('Umbau von minimap')
  await openTab(page, 'Einstellungen')
  await click(page, 'Agenten')
  expect(page.findAll('.view h2').map((heading) => heading.text())).toEqual(['shop'])
})

it('öffnet am Rechner ein geschlossenes Projekt, wenn dort nur die Startseite steht, und lässt darin beginnen', async () => {
  computer.closed.push(shop)
  computer.offers.set(shop.id, offer)
  page = await pairedPage()
  expect(page.text()).toContain('Kein Projekt geöffnet')
  await click(page, 'Projekt wählen')
  expect(settings().get('optgroup').attributes('label')).toBe('Nicht geöffnet')
  await pick(shop.id)
  expect(computer.open).toHaveBeenCalledExactlyOnceWith({ request: expect.any(String), project: shop.id })
  // Die Vorgaben für neue Chats kennt der Rechner erst jetzt.
  expect(page.text()).toContain('Neue Chats')
  await openTab(page, 'Chats')
  expect(page.text()).not.toContain('Kein Projekt geöffnet')
  await page.get('textarea').setValue('Los')
  await settle()
  expect(page.get('form').text()).toContain('shop')
})

it('nennt, warum ein Projekt zu bleibt, behält die Wahl und versucht es auf Wunsch noch einmal', async () => {
  computer.projects.push(minimap)
  computer.closed.push(shop)
  computer.open.mockReturnValueOnce({ reason: 'failed' }).mockReturnValueOnce('lost')
  page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await pick(shop.id)
  expect(page.get('[role="alert"]').text()).toBe('Nicht geöffnet. Am Rechner prüfen.')
  expect((settings().element as HTMLSelectElement).value).toBe('')
  await pick(shop.id)
  expect(page.get('[role="alert"]').text()).toBe('Keine Antwort vom Rechner.')
  await pick(shop.id)
  expect(page.find('[role="alert"]').exists()).toBe(false)
  expect((settings().element as HTMLSelectElement).value).toBe(shop.id)
})

it('bietet das gemerkte Projekt nach einem Neustart des Rechners mit einem Tipp wieder an', async () => {
  localStorage.setItem('minimap-project', 'shop')
  computer.closed.push(shop)
  page = await pairedPage()
  await openTab(page, 'Einstellungen')
  expect((settings().element as HTMLSelectElement).value).toBe(shop.id)
  await click(page, 'Öffnen')
  expect(computer.projects).toEqual([shop])
  expect(() => button(page, 'Öffnen')).toThrow()
})

it('bietet geschlossene Projekte ohne das Recht zu starten nicht an und vergisst die Wahl beim Abmelden', async () => {
  computer.state.start = false
  computer.projects.push(minimap)
  computer.closed.push(shop)
  page = await pairedPage()
  await openTab(page, 'Einstellungen')
  expect(settings().find('optgroup').exists()).toBe(false)
  await pick(minimap.id)
  expect(localStorage.getItem('minimap-project')).toBe('minimap')
  await click(page, 'Abmelden')
  await page.get('.button.primary').trigger('click')
  await settle()
  expect(localStorage.getItem('minimap-project')).toBeNull()
})
