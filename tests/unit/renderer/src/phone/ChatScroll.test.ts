/** Wer am Ende liest, bleibt dort, wodurch der Verlauf auch wächst; unter einem Finger rollt nichts (remote-control/218). */
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { COAST_MS } from '@src/renderer/src/phone/composables/use-finger'
import { fakeComputer } from './fake-computer'
import { narrow, open, pairedPage, settle, stubResize } from './phone-page'

enableAutoUnmount(afterEach)
let resize: () => void
let computer: ReturnType<typeof fakeComputer>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  ;({ resize } = stubResize())
  computer = fakeComputer()
  computer.add({ id: 'chat', title: 'Chat' }, { writable: true })
  computer.histories.set('chat', [{ kind: 'message', role: 'assistant', text: 'Fertig' }])
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

/** Ein Verlauf mit Höhe: happy-dom rechnet keine. */
async function log() {
  const page = await pairedPage()
  await open(page)
  const box = page.get('.log').element
  let content = 500
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 100 })
  Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => content })
  resize()
  const grow = (): void => {
    content += 60
    resize()
  }
  const scroll = (to: number): void => {
    box.scrollTop = to
    box.dispatchEvent(new Event('scroll'))
  }
  /** Der Abstand zum Ende. */
  const left = (): number => box.scrollHeight - box.clientHeight - box.scrollTop
  const touch = (type: string, fingers: number) =>
    box.dispatchEvent(Object.assign(new Event(type), { touches: Array.from({ length: fingers }) }))
  return { box, grow, scroll, left, touch, enlarge: () => (content += 60) }
}

it('folgt dem Ende auch ohne neuen Stand des Chats', async () => {
  const { grow, left, box, scroll } = await log()
  grow()
  expect(left()).toBeLessThanOrEqual(0)
  scroll(200)
  grow()
  expect(box.scrollTop).toBe(200)
})

it('verliert das Ende nicht, wenn das Rollen von eben erst nach dem Wachsen gemeldet wird', async () => {
  const { enlarge, box, left } = await log()
  enlarge()
  box.dispatchEvent(new Event('scroll'))
  resize()
  expect(left()).toBeLessThanOrEqual(0)
})

it('setzt die Stelle nicht, solange ein Finger rollt oder der Schwung danach, und holt es dann nach', async () => {
  const { grow, box, left, touch } = await log()
  const before = box.scrollTop
  touch('touchstart', 1)
  grow()
  expect(box.scrollTop).toBe(before)
  touch('touchend', 0)
  await settle(COAST_MS - 50)
  box.dispatchEvent(new Event('scroll'))
  await settle(COAST_MS - 50)
  expect(box.scrollTop).toBe(before)
  await settle(COAST_MS)
  expect(left()).toBeLessThanOrEqual(0)
})

it('öffnet mit einer langen offenen Frage an ihrem Anfang und führt mit „Anfrage ansehen“ wieder hin', async () => {
  computer.add(
    { id: 'chat', title: 'Chat', status: 'needs-you' },
    {
      questions: [
        ...[{ id: 'q1', version: 1, title: 'Plan prüfen', state: 'open' as const, blocking: true }].map((one) => ({
          ...one,
          ...{ askedAt: 0, kind: 'review' }
        }))
      ]
    }
  )
  // Die Karte beginnt 300 unter dem Anfang des Verlaufs und ist höher als das Bild.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const box = document.querySelector('.log')
    const top = this.matches('[data-question]') ? 300 - (box?.scrollTop ?? 0) : 0
    return { top, bottom: top + 100, left: 0, right: 0, width: 0, height: 100, x: 0, y: top } as DOMRect
  })
  const { box, scroll } = await log()
  const start = box.scrollTop
  expect(start).toBe(300 - 12)
  scroll(0)
  await settle()
  const back = [...document.querySelectorAll<HTMLElement>('button')].find(
    (one) => one.textContent === 'Anfrage ansehen'
  )
  back!.click()
  expect(box.scrollTop).toBe(start)
  vi.restoreAllMocks()
})

it('springt nach dem Loslassen nicht ans Ende, wenn unter dem Finger Neues kam (357)', async () => {
  const { box, enlarge, touch } = await log()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  const said = (text: string) => ({ kind: 'message' as const, role: 'assistant' as const, text })
  computer.histories.set('chat', [said('Fertig'), said('Noch eine lange Antwort')])
  const before = box.scrollTop
  touch('touchstart', 1)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
  enlarge()
  resize()
  touch('touchend', 0)
  await settle(COAST_MS * 2)
  expect(box.scrollTop).toBe(before)
  hidden.mockRestore()
})
