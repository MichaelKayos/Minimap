/** Der belegte Kontext im Kopf und der Weg ins Archiv auf dem Handy (remote-control/58, 67). */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import type { RemoteAction } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, openPage, openTab, pairedPage, settle } from './phone-page'

const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const context = { used: 45_000, limit: 200_000, fraction: 0.225, level: 0, current: true } as const
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  computer = fakeComputer()
  computer.state.start = true
  computer.state.control = true
  computer.projects.push({ id: A, name: 'minimap' })
  computer.offers.set(A, { worktree: true, providers: [] })
  computer.add({ id: 'chat', title: 'Export', projectId: A, nth: 1 }, { writable: true, context })
  computer.histories.set('chat', [{ kind: 'message', role: 'assistant', text: 'Der Export fehlt.' }])
  vi.stubGlobal('fetch', computer.fetch)
  localStorage.setItem('minimap-profil', 'zugang')
  history.replaceState(null, '')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})
const meter = (page: VueWrapper) => page.get('.meter')

it('zeigt den Kontext oben rechts, seine Zahlen auf Antippen, und archiviert den Chat mit seinen Zweigen', async () => {
  computer.add({ id: 'b', title: 'Format', projectId: A, nth: 2, origins: [{ session: 'chat' }] })
  computer.add({ id: 'c', title: 'Anderes', projectId: A, nth: 3 })
  const page = await pairedPage()
  await open(page)
  expect(meter(page).text()).toMatch(/^23\s?%$/)
  await meter(page).trigger('click')
  expect(page.get('.dock').text()).toContain('Kontext: 45.000 von 200.000 Token')
  await click(page, 'Mit 1 Zweig archivieren')
  expect(page.get('.dock').text()).toContain('Mit 1 Zweig archivieren?')
  expect(computer.actions()).toEqual([])
  await settle(GUARD_MS)
  await click(page, 'Archivieren')
  expect(computer.sent.at(-1)?.body as RemoteAction).toMatchObject({ id: 'chat', decision: 'archive' })
  // Noch bevor die nächste Liste es sagt.
  expect(page.findAll('.row-title').map((row) => row.text())).toEqual(['Anderes'])
  expect(page.text()).not.toContain('nicht mehr verfügbar')
})

it('archiviert nicht, solange der Agent arbeitet, und bietet es ohne das Recht und bei fremden Sessions nicht an', async () => {
  Object.assign(computer.views.get('chat')!, { status: 'running' })
  const page = await pairedPage()
  await open(page)
  await meter(page).trigger('click')
  expect(button(page, 'Archivieren').attributes('disabled')).toBeDefined()
  page.unmount()
  delete computer.rows[0]!.projectId
  const other = await pairedPage()
  await open(other)
  await meter(other).trigger('click')
  expect(other.get('.dock').text()).toContain('Kontext:')
  expect(other.text()).not.toContain('Archivieren')
  other.unmount()
  computer.rows[0]!.projectId = A
  computer.state.control = false
  const reading = await pairedPage()
  await open(reading)
  await meter(reading).trigger('click')
  expect(reading.text()).not.toContain('Archivieren')
})

it('zeigt beim Zurückkehren sofort den letzten Stand, ohne darauf etwas anzunehmen', async () => {
  const page = await pairedPage()
  await open(page)
  await openTab(page, 'Chats')
  computer.state.online = false
  await page.get('.row-button').trigger('click')
  expect(page.text()).toContain('Der Export fehlt.')
  await page.get('textarea').setValue('Weiter')
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
})

it('lädt eine Ansicht beim Öffnen einmal und sieht erst später nach, ob dabei etwas entging', async () => {
  const page = await pairedPage()
  await open(page)
  const reads = () => computer.reads.filter((path) => path.endsWith('/chat') && !path.includes('events')).length
  expect(reads()).toBe(1)
  expect(page.get('.view h1').text()).toBe('Export')
  await settle(1_000)
  expect(reads()).toBe(2)
  await settle(10_000)
  expect(reads()).toBe(2)
  computer.changed()
  await settle()
  expect(reads()).toBe(3)
})

it('meldet das Gerät erst nach einer Rückfrage ab', async () => {
  const page = await openPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Abmelden')
  expect(localStorage.getItem('minimap-profil')).toBe('zugang')
  await click(page, 'Abmelden')
  await settle()
  expect(localStorage.getItem('minimap-profil')).toBe('')
  expect(page.find('nav.tabs').exists()).toBe(false)
})
