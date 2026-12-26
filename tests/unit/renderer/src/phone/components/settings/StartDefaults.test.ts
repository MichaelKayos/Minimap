// Vorgaben für neue Chats unter „Gerät“ (remote-control/45).
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RemoteOffer } from '@src/shared/remote'
import { fakeComputer } from '../../fake-computer'
import { openPage, openTab, pairedPage } from '../../phone-page'

const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const offer: RemoteOffer = {
  worktree: true,
  providers: [
    {
      id: 'claude',
      state: 'ready',
      models: [
        { id: 'opus', efforts: ['low', 'high'], defaultEffort: 'high' },
        { id: 'haiku', efforts: [], defaultEffort: null }
      ],
      profiles: ['read-only', 'ask-first', 'allow-all']
    }
  ]
}
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  computer = fakeComputer()
  computer.state.start = true
  computer.projects.push({ id: A, name: 'minimap' })
  computer.offers.set(A, offer)
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

const field = (page: VueWrapper, name: string, inside = '') =>
  page.find<HTMLSelectElement>(`${inside} select[aria-label="${name}"]`)
const value = (page: VueWrapper, name: string) => field(page, name, '.master').element.value

it('gilt sofort im unberührten Eingabefeld und nach dem Neuladen', async () => {
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await field(page, 'Aufwand', '.master').setValue('low')
  await field(page, 'Berechtigungen', '.master').setValue('allow-all')
  await openTab(page, 'Chats')
  expect([value(page, 'Aufwand'), value(page, 'Berechtigungen')]).toEqual(['low', 'allow-all'])
  page.unmount()

  const again = await openPage()
  await openTab(again, 'Chats')
  expect([value(again, 'Aufwand'), value(again, 'Berechtigungen')]).toEqual(['low', 'allow-all'])
})

it('zeigt den Aufwand nur, wo das Modell einen kennt, und merkt den Ordner', async () => {
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await field(page, 'Modell', '.master').setValue('claude haiku')
  expect(field(page, 'Aufwand', '.master').exists()).toBe(false)
  await field(page, 'Arbeitsordner', '.master').setValue('worktree')
  expect(JSON.parse(localStorage.getItem('minimap-start-defaults') ?? '')).toEqual({
    provider: 'claude',
    model: 'haiku',
    folder: 'worktree'
  })
})

it('fehlt ohne das Recht zu starten und übergeht Unlesbares', async () => {
  localStorage.setItem('minimap-start-defaults', '{"profile":"alles"}')
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  expect(field(page, 'Berechtigungen', '.master').element.value).toBe('ask-first')
  page.unmount()
  computer.state.start = false
  const reading = await pairedPage()
  await openTab(reading, 'Einstellungen')
  expect(field(reading, 'Modell', '.master').exists()).toBe(false)
})
