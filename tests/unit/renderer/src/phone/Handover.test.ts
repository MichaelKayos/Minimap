// Einen Draft-PR an den Autopiloten geben und zurücknehmen, gegen einen nachgestellten Rechner (remote-control/23).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemotePull } from '@src/shared/remote/pulls'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, openTab, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { start: true, control: true, pulls: true })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})
type Page = Awaited<ReturnType<typeof pairedPage>>
const has = (page: Page, text: string) => page.findAll('button').some((item) => item.text() === text)
const orders = () => computer.sent.filter(({ path }) => path === '/handover').map(({ body }) => body)

describe('am Pull Request', () => {
  const view = {
    description: 'Export',
    author: 'kim',
    assignees: [],
    branch: 'csv',
    base: 'main',
    tickets: { items: [], total: 0 }
  }
  async function opened(part: Partial<RemotePull>) {
    const row = computer.addPull({ id: 'a', number: 12, title: 'CSV-Export', ...part })
    computer.pullViews.set('a', { row, view })
    const page = await pairedPage()
    await openTab(page, 'Backlog')
    await open(page)
    return page
  }

  it('geht mit einem Tippen hin und wieder zurück', async () => {
    const page = await opened({ ready: true })
    await click(page, 'An Autopilot geben')
    expect(page.get('.view [role="status"]').text()).toBe('Wartet auf Autopilot')
    expect(has(page, 'An Autopilot geben')).toBe(false)
    await click(page, 'Zurücknehmen')
    expect(orders()).toEqual([
      { pull: 'a', move: 'give' },
      { pull: 'a', move: 'take-back' }
    ])
    expect(has(page, 'An Autopilot geben')).toBe(true)
  })

  it('steht danach im Backlog unter „Wartet auf Autopilot“', async () => {
    const page = await opened({ ready: true })
    await click(page, 'An Autopilot geben')
    await click(page, 'Zurück')
    expect(page.get('.master h2').text()).toBe('Wartet auf Autopilot · 1')
  })

  it('sagt beim Zurücknehmen, wenn schon ein Rechner angefangen hat', async () => {
    const page = await opened({ handover: 'queued' })
    computer.handed.push({ reason: 'started' })
    computer.pulls.rows[0]!.handover = 'running'
    await click(page, 'Zurücknehmen')
    expect(page.get('[role="alert"]').text()).toBe('Ein Rechner hat schon angefangen.')
    expect(page.get('.view [role="status"]').text()).toBe('Autopilot arbeitet')
    expect(has(page, 'Zurücknehmen')).toBe(false)
  })

  it('bietet nichts an, wenn etwas fehlt oder das Gerät nicht starten darf', async () => {
    const page = await opened({})
    expect(has(page, 'An Autopilot geben')).toBe(false)
    computer.state.start = false
    computer.pulls.rows[0]!.handover = 'queued'
    computer.drop()
    await settle(5_000)
    expect(has(page, 'Zurücknehmen')).toBe(false)
  })
})

describe('im Gespräch', () => {
  const plan = { outcome: 'Eine Datei', decisions: [], open: [] as string[], tickets: ['Export', 'Filter'] }
  async function talking(part: Partial<RemotePull> = { ready: true }, session: object = {}) {
    computer.add(
      { id: 'i', title: 'Export', idea: { complete: true } },
      { writable: true, draft: plan, publication: { number: 12 }, ...session }
    )
    // Dieselbe Nummer in einem anderen Projekt zählt nicht.
    computer.addPull({ id: 'fremd', number: 12, project: 'shop', handover: 'running' })
    computer.addPull({ id: 'a', number: 12, title: 'CSV-Export', ...part })
    const page = await pairedPage()
    await openTab(page, 'Chats')
    await open(page)
    await click(page, 'Entwurf')
    return page
  }

  it('steht neben der Zahl der Tickets und zeigt danach den Stand', async () => {
    const page = await talking()
    expect(page.get('.bar').text()).toContain('2 Tickets')
    await click(page, 'An Autopilot geben')
    expect(orders()).toEqual([{ pull: 'a', move: 'give' }])
    expect(page.get('.bar').text()).toContain('Wartet auf Autopilot')
    await click(page, 'Zurücknehmen')
    expect(has(page, 'An Autopilot geben')).toBe(true)
  })

  it('nennt offene Fragen statt der Übergabe, auch wenn der Pull Request sie noch nicht kennt', async () => {
    const page = await talking({ ready: true }, { draft: { ...plan, open: ['Welcher Name?'] } })
    expect(page.get('.bar').text()).toBe('1 offene Frage')
  })

  it('ist gesperrt, solange der Agent arbeitet', async () => {
    const page = await talking({ ready: true }, { status: 'running' })
    expect(button(page, 'An Autopilot geben').attributes('disabled')).toBeDefined()
  })

  it('zeigt den Grund und lässt es erneut versuchen', async () => {
    const page = await talking()
    computer.handed.push({ reason: 'github' })
    await click(page, 'An Autopilot geben')
    expect(page.get('.bar [role="alert"]').text()).toBe('GitHub antwortet nicht.')
    await click(page, 'An Autopilot geben')
    expect(page.get('.bar').text()).toBe('Wartet auf AutopilotZurücknehmen')
  })

  it('führt ohne das Recht zu den Rechten', async () => {
    computer.state.start = false
    const page = await talking()
    await click(page, 'Rechte ansehen')
    expect(page.text()).toContain('Rechte dieses Geräts')
  })
})
