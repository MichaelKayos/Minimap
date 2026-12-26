// Sessions zu einem Pull Request auf dem Handy gegen einen nachgestellten Rechner (remote-control/13).
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteRow, RemoteStart } from '@src/shared/remote'
import type { RemotePullSessions } from '@src/shared/remote/pulls'
import { fakeComputer } from '../../fake-computer'
import { click, open, openTab, pairedPage, settle } from '../../phone-page'

const PULL = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b20'
const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21'
const OTHER = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b22'
const action = 'Session starten'
const offer: RemoteOffer = {
  worktree: true,
  providers: [
    {
      id: 'claude',
      state: 'ready',
      models: [{ id: 'opus', efforts: [], defaultEffort: null }],
      profiles: ['read-only', 'approval']
    }
  ]
}
const row: RemoteRow = {
  id: 'neu',
  title: 'Bau den Export',
  project: 'minimap',
  provider: 'claude',
  status: 'running',
  kind: 'native'
}

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, start: true })
  computer.projects.push({ id: OTHER, name: 'aaa' }, { id: PROJECT, name: 'minimap' })
  computer.offers.set(PROJECT, offer).set(OTHER, offer)
  computer.add({ id: 'a', title: 'Export schreiben', status: 'needs-you', place: 'external', kind: 'terminal' })
  computer.add({ id: 'b', title: 'Etwas anderes' })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function openPull(part: Partial<RemotePullSessions> = {}): Promise<VueWrapper> {
  const pull = computer.addPull({ id: PULL, number: 12, title: 'CSV-Export' })
  computer.pullViews.set(PULL, {
    row: pull,
    view: {
      description: 'Listen exportieren',
      author: 'kim',
      assignees: [],
      branch: 'csv',
      base: 'main',
      tickets: { items: [], total: 0 }
    }
  })
  computer.pullSessions.set(PULL, { sessions: ['a'], worktree: true, startIn: PROJECT, ...part })
  const page = await pairedPage()
  await click(page, 'Backlog')
  await open(page)
  return page
}
const field = (page: VueWrapper, name: string) => page.get<HTMLSelectElement>(`select[aria-label="${name}"]`)
const starter = (page: VueWrapper) => page.findAll('button').find((item) => item.text() === action)
const view = (page: VueWrapper) => page.get('.view')
async function back(page: VueWrapper): Promise<void> {
  await view(page).get('.back').trigger('click')
  await settle()
}
async function submit(page: VueWrapper): Promise<void> {
  await page.get('textarea').setValue('Bau den Export')
  await page.get('form').trigger('submit')
  await settle()
}
const orders = () => computer.sent.map(({ body }) => body as RemoteStart)

describe('Laufende Sessions', () => {
  it('stehen mit Status und Ort beim Pull Request; ein Tipp öffnet sie, Zurück führt zu ihm', async () => {
    const page = await openPull()
    const rows = view(page).findAll('.row-button')
    expect(rows.map((item) => item.text())).toEqual([expect.stringMatching(/Export schreiben.*Im Terminal/)])
    expect(rows[0]!.get('.status-word').text()).not.toBe('')
    await rows[0]!.trigger('click')
    await settle()
    expect(view(page).get('h1').text()).toBe('Export schreiben')
    await back(page)
    expect(view(page).get('h1').text()).toBe('CSV-Export')
    await back(page)
    expect(page.find('.view').exists()).toBe(false)
    expect(page.get('.master h1').text()).toBe('Backlog')
  })

  it('sehen aus wie in der Liste, mit Grund des Wartens und Schloss, dazu der Status', async () => {
    Object.assign(computer.rows[0]!, { waitingFor: 'permission prompt', quietMs: 5 * 60_000 })
    const page = await openPull()
    const [item] = view(page).findAll('.row-button')
    expect(item!.get('.waiting').text()).toBe('Wartet auf deine Erlaubnis')
    expect(item!.find('[aria-label="Nur lesen"]').exists()).toBe(true)
    expect(item!.get('.row-meta').text()).toMatch(/^braucht dich.*minimap.*Im Terminal.*vor 5 Min/)
    await openTab(page, 'Chats')
    expect(page.get('.row-button').find('.status-label').exists()).toBe(false)
  })

  it('kommen dazu, sobald die Liste sie kennt, ohne die Einzelheiten neu zu lesen', async () => {
    const page = await openPull({ sessions: [] })
    expect(page.text()).not.toContain('Laufende Sessions')
    computer.pullSessions.set(PULL, { sessions: ['b'], worktree: true })
    computer.changed()
    await settle()
    expect(view(page).get('.row-title').text()).toBe('Etwas anderes')
    expect(computer.reads.filter((path) => path === '/pull/' + PULL)).toHaveLength(1)
  })

  it('bleiben stehen, wenn der Rechner sie gerade nicht zuordnen kann', async () => {
    const page = await openPull()
    computer.pullSessions.set(PULL, { sessions: [] })
    computer.changed()
    await settle()
    expect(view(page).get('.row-title').text()).toBe('Export schreiben')
  })

  it('führt zum Pull Request, wenn die geöffnete endet, und sagt es dort', async () => {
    const page = await openPull()
    await view(page).get('.row-button').trigger('click')
    await settle()
    computer.rows.shift()
    computer.views.delete('a')
    computer.changed()
    await settle(16_000)
    expect(view(page).get('h1').text()).toBe('CSV-Export')
    expect(page.get('.notice').text()).toBe('Diese Session ist nicht mehr verfügbar.')
  })
})

describe('Neue Session', () => {
  it('fehlt ohne das Recht', async () => {
    computer.state.start = false
    const page = await openPull()
    expect(starter(page)).toBeUndefined()
    expect(page.text()).not.toContain('Keiner')
  })

  it('fehlt ohne Worktree, und das steht bei den Details', async () => {
    const page = await openPull({ sessions: [], worktree: false, startIn: undefined })
    expect(page.get('.facts').text()).toContain('WorktreeKeiner')
    expect(starter(page)).toBeUndefined()
  })

  it('nennt nur die Kennung, bleibt im Projekt und öffnet danach den Chat; Zurück führt zum Pull Request', async () => {
    computer.starts.push('pending', { row })
    computer.views.set('neu', { sequence: 1, status: 'running', writable: false })
    const page = await openPull()
    await click(page, action)
    expect(field(page, 'Projekt').element.value).toBe(PROJECT)
    expect(field(page, 'Arbeitsordner').text()).toBe('Worktree des Pull Requests')
    for (const name of ['Projekt', 'Arbeitsordner']) expect(field(page, name).attributes('disabled')).toBeDefined()
    await submit(page)
    expect(orders()).toHaveLength(2)
    expect(orders()[1]).toEqual(orders()[0])
    expect(orders()[0]).toEqual({
      request: expect.any(String),
      project: PROJECT,
      provider: 'claude',
      model: 'opus',
      effort: null,
      profile: 'approval',
      folder: { pull: PULL },
      prompt: 'Bau den Export'
    })
    expect(view(page).get('h1').text()).toBe('Bau den Export')
    expect(page.find('.notice').exists()).toBe(false)
    await back(page)
    expect(view(page).get('h1').text()).toBe('CSV-Export')
  })

  it.each([
    ['busy', 'Arbeitsordner belegt.'],
    ['no-worktree', 'Pull Request ohne Worktree.'],
    ['no-pull', 'Pull Request nicht mehr verfügbar.']
  ] as const)('behält nach „%s“ Auftrag und Auswahl und nennt den Grund', async (reason, text) => {
    computer.starts.push({ reason })
    const page = await openPull()
    await click(page, action)
    await field(page, 'Berechtigungen').setValue('read-only')
    await submit(page)
    expect(page.get('[role="alert"]').text()).toBe(text)
    expect(page.get('textarea').element.value).toBe('Bau den Export')
    expect(field(page, 'Berechtigungen').element.value).toBe('read-only')
    await back(page)
    await click(page, action)
    expect(page.get('textarea').element.value).toBe('Bau den Export')
  })

  it('zeigt die Session auch ohne Verknüpfung und sagt, dass sie fehlt', async () => {
    computer.starts.push({ row, unlinked: true })
    computer.views.set('neu', { sequence: 1, status: 'running', writable: false })
    const page = await openPull()
    await click(page, action)
    await submit(page)
    expect(view(page).get('h1').text()).toBe('Bau den Export')
    expect(page.get('.notice').text()).toBe('Session gestartet, aber nicht mit dem Pull Request verknüpft.')
    expect(orders()).toHaveLength(1)
  })

  it('heißt „Zur Session“, sobald es einen Chat dazu gibt, und öffnet ihn', async () => {
    const page = await openPull({ sessions: ['a', 'b'] })
    expect(starter(page)).toBeUndefined()
    await click(page, 'Zur Session')
    expect(view(page).get('h1').text()).toBe('Etwas anderes')
  })

  it('steht nur in der Übersicht; die übrigen Reiter gehören dem Lesen', async () => {
    const page = await openPull()
    await click(page, 'Diskussion')
    expect(starter(page)).toBeUndefined()
  })
})
