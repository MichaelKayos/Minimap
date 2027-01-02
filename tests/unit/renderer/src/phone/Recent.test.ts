/** Beim Wiederkommen steht das zuletzt Gelesene sofort da, ohne graue Balken (remote-control/374). */
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { remoteItems, remotePaths } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, chooseFor, click, narrow, openTab, pairedPage, settle, stubResize } from './phone-page'

const project = crypto.randomUUID()
const talk = crypto.randomUUID()
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  narrow()
  stubResize()
  computer = fakeComputer()
  Object.assign(computer.state, { inbox: true, pulls: true, start: true, control: true })
  computer.inbox.addProject(project, 'minimap')
  computer.projects.push({ id: project, name: 'minimap' })
  computer.pages.list.projects.push({ id: project, name: 'minimap', access: 'on' })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/')
})

/** Hält lesende Anfragen an diese Adresse an, bis `release` sie zum Rechner lässt. */
function hold(address: string): { release(): Promise<void> } {
  let release = () => {}
  const waiting = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    if (init?.method !== 'POST' && path.startsWith(address)) await waiting
    return computer.fetch(path, init)
  })
  return {
    release: async () => {
      release()
      await settle()
    }
  }
}
/** Beantwortet lesende Anfragen an diese Adresse mit einem Fehler. */
const fail = (address: string): void =>
  void vi.stubGlobal('fetch', async (path: string, init?: RequestInit) =>
    init?.method !== 'POST' && path.startsWith(address) ? new Response('', { status: 500 }) : computer.fetch(path, init)
  )
const bars = (page: VueWrapper): boolean => page.find('.lines').exists()
async function tapRow(page: VueWrapper, text: string): Promise<void> {
  await page
    .findAll('[data-slot="row"]')
    .find((row) => row.text().includes(text))!
    .trigger('click')
  await settle()
}
async function back(page: VueWrapper): Promise<void> {
  await page.get('.back').trigger('click')
  await settle()
}

it('zeigt Liste und Bericht beim Wiederkommen sofort, danach das Neue', async () => {
  computer.pages.add({ id: 'stand', title: 'Stand' }, { summary: 'Zwei fertig.' })
  const page = await pairedPage()
  await openTab(page, 'Projekte')
  await click(page, 'Berichte')
  await tapRow(page, 'Stand')
  await back(page)
  computer.pages.opened.get('stand')!.report!.summary = 'Drei fertig.'
  const held = hold(remoteItems.page)
  await tapRow(page, 'Stand')
  expect([bars(page), page.text().includes('Zwei fertig.')]).toEqual([false, true])
  await held.release()
  expect(page.text()).toContain('Drei fertig.')
  const list = hold(remotePaths.pages)
  await back(page)
  expect(bars(page)).toBe(false)
  expect(page.text()).toContain('Stand')
  await list.release()
})

it('merkt sich eine eigene Seite nicht: Ihre Adresse gilt nur eine Weile', async () => {
  const row = computer.pages.add({ id: 'dummy', title: 'Clickdummy' })
  computer.pages.opened.set('dummy', { row, draft: `/draft/${'a'.repeat(64)}/index.html`, links: {} })
  const page = await pairedPage()
  await openTab(page, 'Projekte')
  await click(page, 'Berichte')
  await tapRow(page, 'Clickdummy')
  expect(page.find('iframe').exists()).toBe(true)
  await back(page)
  const held = hold(remoteItems.page)
  await tapRow(page, 'Clickdummy')
  expect(page.find('iframe').exists()).toBe(false)
  await held.release()
  expect(page.find('iframe').exists()).toBe(true)
})

it('zeigt eine Unterhaltung sofort und lässt erst nach der Antwort des Rechners schreiben', async () => {
  computer.inbox.add(talk, {
    row: { title: 'Migration' },
    messages: [{ id: 'm', from: 'Reviewer', agoMs: 1_000, body: 'Läuft.' }]
  })
  const page = await pairedPage()
  await openTab(page, 'Inbox')
  await tapRow(page, 'Migration')
  await page.get('textarea').setValue('Danke')
  await back(page)
  const held = hold(remoteItems.inboxChat)
  await tapRow(page, 'Migration')
  expect([bars(page), page.text().includes('Läuft.')]).toEqual([false, true])
  expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  await held.release()
  expect(button(page, 'Senden').attributes('disabled')).toBeUndefined()
})

it('sagt, wenn der neue Stand einer Unterhaltung ausbleibt, und versucht es auf Wunsch noch einmal', async () => {
  computer.inbox.add(talk, { row: { title: 'Migration' } })
  const page = await pairedPage()
  await openTab(page, 'Inbox')
  await tapRow(page, 'Migration')
  await back(page)
  fail(remoteItems.inboxChat)
  await tapRow(page, 'Migration')
  await settle(10_000)
  expect(page.text()).toContain('Nicht geladen')
  vi.stubGlobal('fetch', computer.fetch)
  await click(page, 'Erneut versuchen')
  expect(page.text()).not.toContain('Nicht geladen')
})

it('zeigt einen Agenten sofort und lässt ihn erst mit dem neuen Stand ändern', async () => {
  const page = await pairedPage()
  await openTab(page, 'Einstellungen')
  await click(page, 'Agenten')
  await page.get('.view [data-slot=row]').trigger('click')
  await settle()
  await back(page)
  const held = hold(remoteItems.agent)
  await page.get('.view [data-slot=row]').trigger('click')
  await settle()
  const name = page.get<HTMLInputElement>('.view input').element.value
  const locked = () => page.get<HTMLFieldSetElement>('.view fieldset').element.disabled
  expect([bars(page), name, locked()]).toEqual([false, 'Reviewer', true])
  await held.release()
  expect(locked()).toBe(false)
})

it('zeigt die Umgebung einer Session sofort, die hier zuletzt offen oder angesehen war', async () => {
  const about = { project: 'minimap', branch: 'feature/csv', folder: 'main' as const, quota: [] }
  computer.add({ id: 'a', title: 'Export', projectId: project }, { writable: true, control: true })
  computer.abouts.set('a', { known: about, fresh: about })
  const page = await pairedPage()
  const look = async () => {
    await chooseFor(page, 'Export', 'Umgebung')
    return page.get('dialog').find('.lines').exists()
  }
  await look()
  await click(page, 'Schließen')
  await settle()
  const held = hold(remoteItems.chat)
  expect(await look()).toBe(false)
  await held.release()
})

it.each(['Chat', 'Umgebung'])('zeigt nichts Altes mehr, wenn der Chat beim Ansehen fehlte (%s)', async (place) => {
  computer.add({ id: 'a', title: 'Export', projectId: project }, { writable: true, control: true })
  const page = await pairedPage()
  const waits = () => page.find('.shape').exists()
  await tapRow(page, 'Export')
  await back(page)
  const known = hold(remoteItems.chat)
  await tapRow(page, 'Export')
  expect(waits()).toBe(false)
  await known.release()
  await back(page)
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) =>
    init?.method !== 'POST' && path.startsWith(remoteItems.chat)
      ? new Response('', { status: 404 })
      : computer.fetch(path, init)
  )
  if (place === 'Chat') await tapRow(page, 'Export')
  else await chooseFor(page, 'Export', 'Umgebung')
  await settle(5_000)
  // Er ging von selbst zu; seine Zeile steht in dieser Liste noch da.
  expect(page.find('dialog').exists()).toBe(false)
  const held = hold(remoteItems.chat)
  await tapRow(page, 'Export')
  expect(waits()).toBe(true)
  await held.release()
})

it('sagt bei Liste und Bericht, dass der neue Stand nicht kam, und sperrt bis dahin die Erlaubnis (398)', async () => {
  computer.pages.add({ id: 'stand', title: 'Stand' }, { summary: 'Zwei fertig.' })
  const page = await pairedPage()
  await openTab(page, 'Projekte')
  await click(page, 'Berichte')
  const access = () => page.find('[aria-labelledby="page-access"] button')
  expect(access().attributes('disabled')).toBeUndefined()
  await tapRow(page, 'Stand')
  await back(page)
  fail(remoteItems.page)
  await tapRow(page, 'Stand')
  expect(page.text()).toContain('Zwei fertig.')
  expect(page.find('[role="alert"]').text()).toContain('Nicht geladen')
  fail(remotePaths.pages)
  await back(page)
  expect(page.find('[role="alert"]').text()).toContain('Nicht geladen')
  expect(access().attributes('disabled')).toBeDefined()
})
