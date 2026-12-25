// Wohin der Fokus auf der Handyseite geht, wenn die Ansicht wechselt.
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeComputer } from './fake-computer'
import { click, narrow, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, start: true })
  computer.add({ id: 'a', title: 'Suchindex' })
  computer.add({ id: 'b', title: 'Export schreiben' })
  const row = computer.addPull({ id: 'p', number: 12, title: 'CSV-Export' })
  computer.pullViews.set('p', {
    row,
    view: {
      description: '',
      author: 'kim',
      assignees: [],
      branch: 'csv',
      base: 'main',
      tickets: { items: [], total: 0 }
    }
  })
  computer.pullSessions.set('p', { sessions: ['b'], worktree: true })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

type Page = Awaited<ReturnType<typeof pairedPage>>
/** Element und Text, auf dem der Fokus steht. */
const focused = () => {
  const { tagName, textContent } = document.activeElement!
  return `${tagName} ${textContent.trim()}`
}
async function openRow(page: Page, title: string): Promise<void> {
  const row = page.findAll<HTMLElement>('.row-button').find((item) => item.text().includes(title))!
  row.element.focus()
  await row.trigger('click')
  await settle()
}
async function back(page: Page): Promise<void> {
  const button = page.get<HTMLElement>('.back')
  button.element.focus()
  await button.trigger('click')
  await settle()
}

it.each([
  ['schmal', true],
  ['breit', false]
])('geht %s auf die Überschrift und zurück auf die Zeile', async (_name, small) => {
  if (small) narrow()
  const page = await pairedPage()
  await openRow(page, 'Export schreiben')
  expect(focused()).toBe('H1 Export schreiben')
  await back(page)
  expect(focused()).toMatch(/^BUTTON Export schreiben/)
})

it('findet vom Pull Request aus auch die Zeile, die erst nach dem Wechsel erscheint', async () => {
  narrow()
  const page = await pairedPage()
  await click(page, 'Pull Requests')
  await openRow(page, 'CSV-Export')
  expect(focused()).toBe('H1 CSV-Export')
  await openRow(page, 'Export schreiben')
  expect(focused()).toBe('H1 Export schreiben')
  await back(page)
  expect(focused()).toMatch(/^BUTTON Export schreiben/)
  await back(page)
  expect(focused()).toMatch(/^BUTTON CSV-Export/)
})

it('nimmt den Fokus nicht weg, wenn man inzwischen woanders ist', async () => {
  narrow()
  const page = await pairedPage()
  await click(page, 'Pull Requests')
  await openRow(page, 'CSV-Export')
  await openRow(page, 'Export schreiben')
  await page.get('.back').trigger('click')
  const tab = page.get<HTMLElement>('[role="tab"]').element
  tab.focus()
  await settle()
  expect(document.activeElement).toBe(tab)
})

it('steht nach „Neue Session“ im Eingabefeld und zurück auf der Liste', async () => {
  const page = await pairedPage()
  await click(page, 'Neue Session')
  expect(document.activeElement?.tagName).toBe('TEXTAREA')
  await back(page)
  expect(focused()).toBe('H1 Sessions')
})

it('steht auf der Liste, wenn die geöffnete Session endet', async () => {
  narrow()
  const page = await pairedPage()
  await openRow(page, 'Suchindex')
  computer.rows.shift()
  computer.views.delete('a')
  computer.changed()
  await settle(16_000)
  expect(focused()).toBe('H1 Sessions')
})
