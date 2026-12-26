// Agenten unter „Einstellungen“ (remote-control/81): anlegen, ändern, freigeben.
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, openTab, pairedPage, settle, stubResize } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
const project = crypto.randomUUID()
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, start: true, control: true })
  computer.inbox.addProject(project, 'minimap')
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

async function agents(): Promise<VueWrapper> {
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Agenten')
  return page
}
async function openAgent(): Promise<VueWrapper> {
  const page = await agents()
  await page.get('.view .row-button').trigger('click')
  await settle()
  return page
}
const field = (page: VueWrapper, name: string) =>
  page
    .findAll('label')
    .find((item) => item.text().startsWith(name))!
    .get('input, textarea, select')
const orders = () => computer.inbox.change.mock.calls.map(([order]) => order)

it('führt von den Einstellungen zu den Agenten je Projekt und wieder zurück', async () => {
  computer.inbox.team[0]!.team!.broken.push('kaputt.md')
  const page = await agents()
  expect(page.get('.view h1').text()).toBe('Agenten')
  expect(page.text()).toMatch(/minimap[\s\S]*Reviewer[\s\S]*kaputt\.md[\s\S]*Profil ungültig/)
  await click(page, 'Zurück')
  expect(page.find('.view').exists()).toBe(false)
  expect(page.get('h1').text()).toBe('Einstellungen')
})

it('speichert eine Änderung gegen die gelesene Fassung und behält sie, wenn jemand schneller war', async () => {
  const page = await openAgent()
  await field(page, 'Beschreibung').setValue('Prüft gründlich')
  computer.inbox.change.mockReturnValueOnce({ reason: 'changed' })
  await click(page, 'Speichern')
  expect(page.text()).toContain('Inzwischen geändert.')
  expect((field(page, 'Beschreibung').element as HTMLInputElement).value).toBe('Prüft gründlich')
  expect(orders()).toMatchObject([
    {
      ...{ kind: 'save', project, confirmed: false },
      write: { kind: 'edit', id: 'reviewer', version: 'v1', fields: { description: 'Prüft gründlich' } }
    }
  ])
  await click(page, 'Neu laden')
  expect((field(page, 'Beschreibung').element as HTMLInputElement).value).toBe('Prüft')
})

it('fragt nach, bevor die Rechte weiter werden', async () => {
  const page = await openAgent()
  await page.get('select[aria-label=Rechte]').setValue('workspace')
  computer.inbox.change.mockReturnValueOnce({ confirm: true })
  await click(page, 'Speichern')
  expect(page.text()).toContain('Rechte „Bearbeiten“ freigeben?')
  await settle(1_000)
  await click(page, 'Freigeben und speichern')
  expect(orders().map((order) => order.kind === 'save' && order.confirmed)).toEqual([false, true])
})

it('legt einen Agenten an; ohne Namen lässt er sich nicht speichern', async () => {
  const page = await agents()
  await click(page, 'Agent anlegen: minimap')
  expect(button(page, 'Speichern').attributes('disabled')).toBeDefined()
  await field(page, 'Name').setValue('Tester')
  computer.inbox.agents.set(project + '/neu', { ...computer.inbox.agents.get(project + '/reviewer')!, version: 'v2' })
  await click(page, 'Speichern')
  expect(orders()).toMatchObject([{ kind: 'save', write: { kind: 'new', fields: { name: 'Tester' } } }])
})

it('gibt genau die gezeigte Fassung frei, erst nach der Rückfrage', async () => {
  const shown = computer.inbox.agents.get(project + '/reviewer')!
  computer.inbox.agents.set(project + '/reviewer', { ...shown, review: { token: 't', changed: ['prompt'] } })
  const page = await openAgent()
  expect(page.text()).toMatch(/Nicht freigegeben[\s\S]*Geändert: Rollenprompt/)
  await click(page, 'Freigeben')
  expect(orders()).toEqual([])
  // Die Rückfrage nimmt einen Doppeltipp nicht als Ja.
  await settle(1_000)
  await click(page, 'Freigeben')
  expect(orders()).toMatchObject([{ kind: 'approve', project, id: 'reviewer', token: 't' }])
})

it('zeigt ohne beide Rechte die Angaben, ändert aber nichts', async () => {
  computer.state.control = false
  const page = await openAgent()
  expect(page.get('fieldset').attributes('disabled')).toBeDefined()
  expect(page.findAll('button').map((item) => item.text())).not.toContain('Speichern')
})
