// „Neue Session“ auf dem Handy gegen einen nachgestellten Rechner (remote-control/10).
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteRow, RemoteStart } from '@src/shared/remote'
import { fakeComputer } from '../../fake-computer'
import { button, click, open, pairedPage, settle } from '../../phone-page'

const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const B = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b12'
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
      profiles: ['read-only', 'ask-first']
    },
    { id: 'codex', state: 'signed-out', models: [], profiles: [] },
    {
      id: 'ollama',
      state: 'ready',
      models: [{ id: 'qwen3', efforts: ['high'], defaultEffort: null }],
      profiles: ['read-only', 'ask-first']
    }
  ]
}
const row: RemoteRow = {
  id: 'neu',
  title: 'Baue den Export',
  project: 'minimap',
  provider: 'claude',
  status: 'running',
  kind: 'native'
}

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  computer = fakeComputer()
  computer.state.start = true
  computer.projects.push({ id: A, name: 'minimap' }, { id: B, name: 'shop' })
  computer.offers.set(A, offer).set(B, { ...offer, worktree: false, providers: [offer.providers[2]!] })
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

/** Das Eingabefeld steht unter der Liste der Sessions. */
const form = pairedPage
const field = (page: VueWrapper, name: string) => page.get<HTMLSelectElement>(`select[aria-label="${name}"]`)
async function submit(page: VueWrapper, prompt = ' Baue den Export '): Promise<void> {
  await page.get('textarea').setValue(prompt)
  await page.get('form').trigger('submit')
  await settle()
}
const orders = () => computer.sent.map(({ body }) => body as RemoteStart)

describe('Auswahl', () => {
  it('nimmt Projekt, Ordner, Anbieter, Modell, Aufwand und Berechtigungen vom Rechner', async () => {
    const page = await form()
    const options = (name: string) =>
      field(page, name)
        .findAll('option')
        .map((item) => item.text())
    expect(options('Projekt')).toEqual(['minimap', 'shop'])
    expect(options('Arbeitsordner')).toEqual(['Hauptordner', 'Neuer Worktree', 'Idee mit Draft-PR'])
    expect(options('Modell')).toEqual(['opus', 'haiku', 'Codex nicht angemeldet', 'qwen3'])
    expect(options('Aufwand')).toEqual(['Niedrig', 'Hoch'])
    expect(page.text()).toContain('Erst fragen')
    expect(page.text()).not.toMatch(/Arbeitsordner freigeben|Ohne Rückfragen/)
  })

  it('nennt einen nicht angemeldeten Anbieter beim Namen und lässt ihn nicht wählen', async () => {
    const page = await form()
    const missing = field(page, 'Modell')
      .findAll('option')
      .find((item) => item.text() === 'Codex nicht angemeldet')
    expect(missing?.attributes('disabled')).toBeDefined()
    expect(field(page, 'Modell').element.value).toBe('claude opus')
  })

  it('passt Modell, Aufwand und Ordner an Anbieter und Projekt an', async () => {
    const page = await form()
    await field(page, 'Arbeitsordner').setValue('worktree')
    await field(page, 'Modell').setValue('claude haiku')
    expect(page.find('[aria-label="Aufwand"]').exists()).toBe(false)
    await field(page, 'Modell').setValue('ollama qwen3')
    expect(field(page, 'Denken').element.value).toBe('')
    await field(page, 'Projekt').setValue(B)
    await settle()
    computer.starts.push({ row })
    await submit(page)
    expect(orders()).toEqual([
      {
        request: expect.any(String),
        project: B,
        provider: 'ollama',
        model: 'qwen3',
        effort: null,
        profile: 'ask-first',
        folder: 'main',
        prompt: 'Baue den Export'
      }
    ])
  })

  it('sagt, wenn nichts zu wählen ist, und lädt auf Wunsch neu', async () => {
    computer.offers.clear()
    const page = await form()
    expect(page.text()).toContain('Angebot nicht lesbar')
    computer.offers.set(A, { worktree: true, providers: [] })
    await click(page, 'Erneut versuchen')
    expect(page.text()).toContain('Kein Anbieter freigegeben')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  })

  it('zeigt ohne das Recht nur den Weg zu den Rechten', async () => {
    computer.state.start = false
    const page = await form()
    expect(page.find('textarea, select').exists()).toBe(false)
    expect(page.text()).toContain('Gerät nicht freigeschaltet')
    await click(page, 'Rechte ansehen')
    expect(page.get('.scroll').text()).toMatch(/Sessions starten\s*Aus/)
  })
})

it('verdeckt die Liste, statt sich auf dem Handy daneben zu stellen', async () => {
  computer.state.pulls = true
  const page = await pairedPage()
  await click(page, 'Backlog')
  expect(page.get('.panes').classes()).not.toContain('detail')
  await click(page, 'Neue Idee')
  expect(page.get('.panes').classes()).toContain('detail')
})

describe('Start', () => {
  it('wartet mit demselben Aufruf, bis der Rechner fertig ist, und öffnet den neuen Chat', async () => {
    computer.starts.push('pending', 'pending', { row })
    computer.views.set('neu', { sequence: 1, status: 'running', writable: false })
    const page = await form()
    await field(page, 'Berechtigungen').setValue('read-only')
    await submit(page)
    expect(new Set(orders().map(({ request }) => request)).size).toBe(1)
    expect(orders()).toHaveLength(3)
    expect(orders()[0]).toMatchObject({ provider: 'claude', model: 'opus', effort: 'high', profile: 'read-only' })
    expect(page.get('.view h1').text()).toBe('Baue den Export')
    await page.get('.back').trigger('click')
    await settle()
    expect(page.get('textarea').element.value).toBe('')
  })

  it('behält nach einer Netzstörung den Aufruf und nimmt nach einer Ablehnung einen neuen', async () => {
    computer.starts.push('lost', { reason: 'busy' }, { reason: 'busy' })
    const page = await form()
    await submit(page)
    expect(page.get('.notice').text()).toBe('Start unbestätigt.')
    // Bis der Rechner wieder antwortet, ist der Start gesperrt.
    await settle(15_000)
    await submit(page)
    expect(page.get('[role="alert"]').text()).toBe('Arbeitsordner belegt.')
    await submit(page)
    const [first, second, third] = orders().map(({ request }) => request)
    expect(second).toBe(first)
    expect(third).not.toBe(first)
    expect(page.get('textarea').element.value).toBe(' Baue den Export ')
  })

  it('nennt fehlende Zustimmung und Worktree ohne Knopf zum Zustimmen, auch wenn man das Formular verließ', async () => {
    let answer = () => {}
    const waiting = new Promise<void>((resolve) => (answer = resolve))
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      if (path === '/start') await waiting
      return computer.fetch(path, init)
    })
    computer.starts.push({ reason: 'setup', worktree: 'minimap/session-a' })
    computer.state.pulls = true
    const page = await form()
    await click(page, 'Backlog')
    await click(page, 'Neue Idee')
    await field(page, 'Arbeitsordner').setValue('worktree')
    await submit(page)
    expect(page.text()).toContain('Startet …')
    // Der Auftrag steht schon als Nachricht im Chat.
    expect(page.get('.message.own').text()).toContain('Baue den Export')
    await page.get('.back').trigger('click')
    answer()
    await settle()
    const text = 'Einrichtungsbefehle brauchen eine Zustimmung am Rechner. Angelegt und noch da: minimap/session-a'
    expect(page.get('.notice').text()).toBe(text)
    expect(page.get('textarea').element.value).toBe(' Baue den Export ')
    expect(page.findAll('button').map((item) => item.text())).not.toContain('Zustimmen')
    await click(page, 'Einstellungen')
    expect(page.find('.notice').exists()).toBe(false)
  })
})

it('unterbricht im Chat den gezeigten Lauf, auch wenn schon Text im Feld steht', async () => {
  computer.add({ id: A, status: 'running' }, { status: 'running', writable: true, sequence: 4, runId: 'r' })
  const page = await pairedPage()
  await open(page)
  await page.get('textarea').setValue('Weiter')
  await settle(GUARD_MS)
  await click(page, 'Unterbrechen')
  expect(computer.actions()).toEqual([{ id: A, sequence: 4, decision: 'interrupt', runId: 'r' }])
})
