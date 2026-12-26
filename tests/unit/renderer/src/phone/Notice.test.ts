// Ein Tipp auf eine Meldung führt zu dem, was sie auslöste (remote-control/40).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { noticeIn, noticeOf } from '@src/renderer/src/phone/notice'
import { fakeComputer } from './fake-computer'
import { narrow, openPage, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
const worker = Object.assign(new EventTarget(), {
  register: async () => ({}),
  getRegistration: async () => undefined
})
const tap = async (open: unknown) => {
  worker.dispatchEvent(new MessageEvent('message', { data: { open } }))
  await settle()
}
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, control: true })
  vi.stubGlobal('fetch', computer.fetch)
  Object.defineProperty(navigator, 'serviceWorker', { value: worker, configurable: true })
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/')
})

it('öffnet auf der offenen Seite die Session und den Pull Request', async () => {
  computer.add({ id: 'a', title: 'Eins' })
  computer.add({ id: 'b', title: 'Zwei' })
  computer.addPull({ id: 'p', title: 'Suche', handover: 'question' })
  computer.pullViews.set('p', 'pending')
  const page = await pairedPage()
  await tap(noticeOf('session', 'b'))
  expect(page.get('.view h1').text()).toBe('Zwei')
  await tap(noticeOf('pull', 'p'))
  expect(page.get('.view h1').text()).toBe('Suche')
})

it('öffnet sie auch, wenn die Meldung die Seite erst startet, und nimmt die Kennung aus der Adresse', async () => {
  computer.add({ id: 'a', title: 'Eins' })
  localStorage.setItem('minimap-profil', 'zugang')
  history.replaceState(null, '', '/#' + noticeOf('session', 'a'))
  const page = await openPage()
  expect(page.get('.view h1').text()).toBe('Eins')
  expect(location.hash).toBe('')
})

it('bleibt, wo es ist, wenn es die Session nicht mehr gibt oder die Meldung nichts nennt', async () => {
  computer.add({ id: 'a', title: 'Eins' })
  const page = await pairedPage()
  await tap('session=weg')
  await tap(undefined)
  expect(page.get('nav [aria-current]').text()).toContain('Chats')
  expect(page.find('.view').exists()).toBe(false)
  expect(['#123456', '#session=a/b', 'pull=', 7].map(noticeIn)).toEqual([undefined, undefined, undefined, undefined])
})
