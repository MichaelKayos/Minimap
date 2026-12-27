// „In neuem Chat fortsetzen“ auf dem Handy gegen einen nachgestellten Rechner (remote-control/11).
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteProvider, RemoteRow, RemoteStart, RemoteView } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, pairedPage, settle } from './phone-page'

const SOURCE = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b10'
const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const B = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b12'
const ready = (id: string): RemoteProvider => ({
  id,
  state: 'ready',
  models: [{ id: id + '-m', efforts: [], defaultEffort: null }],
  profiles: ['read-only', 'approval']
})
const offer: RemoteOffer = { worktree: true, providers: [ready('claude'), ready('codex')] }
const row: RemoteRow = {
  id: 'neu',
  title: 'Bau den Filter',
  project: 'minimap',
  provider: 'codex',
  status: 'running',
  kind: 'native'
}
const action = 'In neuem Chat fortsetzen'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  computer = fakeComputer()
  computer.state.start = true
  // Das erste Projekt ist nicht das der Session.
  computer.projects.push({ id: B, name: 'aaa' }, { id: A, name: 'minimap' })
  computer.offers.set(A, offer).set(B, offer)
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

/** Eine Session in einem fremden Terminal, geöffnet auf dem Handy. */
async function source(part: Partial<RemoteRow> = {}, view: Partial<RemoteView> = {}): Promise<VueWrapper> {
  computer.add(
    { id: SOURCE, title: 'Tabelle bauen', kind: 'terminal', provider: 'codex', place: 'external', ...part },
    { continueIn: A, ...view }
  )
  computer.histories.set(SOURCE, [{ kind: 'message', role: 'assistant', text: 'Geheimer Verlauf' }])
  const page = await pairedPage()
  await open(page)
  return page
}
const field = (page: VueWrapper, name: string) => page.get<HTMLSelectElement>(`select[aria-label="${name}"]`)
async function submit(page: VueWrapper, prompt = 'Bau den Filter'): Promise<void> {
  await page.get('textarea').setValue(prompt)
  await page.get('form').trigger('submit')
  await settle()
}
const orders = () => computer.sent.map(({ body }) => body as RemoteStart)
const labels = (page: VueWrapper) => page.findAll('button').map((item) => item.text())

describe('Knopf', () => {
  it('steht neben „Nur lesen“ und wartet auf den Rechner', async () => {
    const page = await source()
    expect(page.get('footer.dock').text()).toMatch(/Nur lesen\s*Im Terminal\s*In neuem Chat fortsetzen/)
    computer.state.online = false
    await settle(15_000)
    expect(button(page, action).attributes('disabled')).toBeDefined()
  })

  it('fehlt ohne das Recht und bei geschlossenem Projekt', async () => {
    computer.state.start = false
    const page = await source()
    expect(page.get('footer.dock').text()).toContain('Nur lesen')
    expect(labels(page)).not.toContain(action)
    page.unmount()
    computer.rows.length = 0
    computer.state.start = true
    const closed = await source({ closed: true }, { closed: true, continueIn: undefined })
    expect(closed.get('footer.dock').text()).toContain('Projekt nicht geöffnet')
    expect(labels(closed)).not.toContain(action)
  })

  it('fehlt in einem Chat, in den das Handy schreibt', async () => {
    const page = await source({ kind: 'native', place: 'chat' }, { writable: true, continueIn: undefined })
    expect(page.find('textarea').exists()).toBe(true)
    expect(labels(page)).not.toContain(action)
  })
})

describe('Formular', () => {
  it('nennt die Session und ihre Teile, bleibt in ihrem Projekt und nimmt ihren Anbieter', async () => {
    const page = await source()
    await click(page, action)
    expect(page.get('.view h1').text()).toBe(action)
    expect(page.get('.scroll fieldset').text()).toMatch(
      /Aus dem Verlauf mitgeben\s*Tabelle bauen\s*Letzte Nachricht\s*Letzte Antwort\s*Geänderte Dateien/
    )
    expect(page.findAll<HTMLInputElement>('[type="checkbox"]').map((box) => box.element.checked)).toEqual([
      true,
      true,
      false
    ])
    expect(field(page, 'Projekt').element.value).toBe(A)
    expect(field(page, 'Projekt').attributes('disabled')).toBeDefined()
    expect(field(page, 'Modell').element.value).toBe('codex codex-m')
  })

  // Auch eine freie Session belegt ihren Ordner, solange sie lebt.
  it.each(['running', 'needs-you', 'free'] as const)('wählt bei Status %s einen neuen Worktree vor', async (status) => {
    const page = await source({ status })
    await click(page, action)
    expect(field(page, 'Arbeitsordner').element.value).toBe('worktree')
  })

  it('weicht nicht ungefragt auf einen anderen Anbieter aus', async () => {
    const out: RemoteProvider = { id: 'codex', state: 'signed-out', models: [], profiles: [] }
    computer.offers.set(A, { worktree: true, providers: [ready('claude'), out] })
    const page = await source()
    await click(page, action)
    expect(page.text()).toContain('Codex nicht angemeldet')
    expect(field(page, 'Modell').element.value).toBe('')
    await page.get('textarea').setValue('Bau den Filter')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
    await field(page, 'Modell').setValue('claude claude-m')
    computer.starts.push({ row })
    await submit(page)
    expect(orders()).toMatchObject([{ provider: 'claude', folder: 'worktree' }])
  })

  it('geht nach einem Verbindungsabriss von selbst weiter, mit Auswahl und demselben Aufruf', async () => {
    narrow()
    computer.starts.push('lost', { row })
    computer.views.set('neu', { sequence: 1, status: 'running', turns: [], writable: false })
    const page = await source()
    await click(page, action)
    await page.findAll('[type="checkbox"]')[2]!.trigger('change')
    await field(page, 'Berechtigungen').setValue('read-only')
    await submit(page)
    expect(page.get('.view .notice').text()).toBe('Start unbestätigt.')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
    await settle(15_000)
    expect(page.find('.offline').exists()).toBe(false)
    await page.get('form').trigger('submit')
    await settle()
    expect(orders()).toHaveLength(2)
    expect(orders()[1]).toEqual(orders()[0])
    expect(orders()[1]).toMatchObject({ profile: 'read-only', source: { parts: { files: true } } })
  })

  it('lädt das Angebot von selbst nach, wenn die Verbindung beim Öffnen fehlte', async () => {
    narrow()
    const page = await source()
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      if (path === '/projects') throw new TypeError('Failed to fetch')
      return computer.fetch(path, init)
    })
    await click(page, action)
    expect(page.text()).toContain('Angebot nicht lesbar')
    vi.stubGlobal('fetch', computer.fetch)
    await settle(15_000)
    expect(field(page, 'Modell').element.value).toBe('codex codex-m')
  })

  it('schickt nur Kennung und Teile und öffnet danach den neuen Chat', async () => {
    computer.starts.push('pending', { row })
    computer.views.set('neu', { sequence: 1, status: 'running', turns: [], writable: false })
    const page = await source({ status: 'running' })
    await click(page, action)
    await page.findAll('[type="checkbox"]')[2]!.trigger('change')
    await submit(page)
    expect(orders()).toHaveLength(2)
    expect(orders()[1]).toEqual(orders()[0])
    expect(orders()[0]).toEqual({
      request: expect.any(String),
      project: A,
      provider: 'codex',
      model: 'codex-m',
      effort: null,
      profile: 'approval',
      folder: 'worktree',
      prompt: 'Bau den Filter',
      source: { session: SOURCE, parts: { ask: true, latest: true, files: true } }
    })
    expect(JSON.stringify(computer.sent)).not.toContain('Geheimer Verlauf')
    expect(page.get('article h1').text()).toBe('Bau den Filter')
  })

  it.each([
    ['empty', 'Auftrag fehlt.'],
    ['too-large', 'Auftrag zu lang.'],
    ['no-history', 'Verlauf nicht lesbar.']
  ] as const)('behält nach „%s“ Auftrag und Auswahl und nennt den Grund', async (reason, text) => {
    computer.starts.push({ reason })
    const page = await source()
    await click(page, action)
    await page.findAll('[type="checkbox"]')[0]!.trigger('change')
    await field(page, 'Berechtigungen').setValue('read-only')
    await submit(page)
    expect(page.get('[role="alert"]').text()).toBe(text)
    expect(page.get('textarea').element.value).toBe('Bau den Filter')
    expect(page.find<HTMLInputElement>('[type="checkbox"]').element.checked).toBe(false)
    expect(field(page, 'Berechtigungen').element.value).toBe('read-only')
  })

  it('führt zurück zur Session und hält Auftrag und Grund von „Neue Session“ getrennt', async () => {
    computer.starts.push({ reason: 'busy' })
    const page = await source()
    await click(page, action)
    await submit(page)
    await page.get('.back').trigger('click')
    await settle()
    expect(page.get('article h1').text()).toBe('Tabelle bauen')
    await page.get('.back').trigger('click')
    await click(page, 'Neue Session')
    expect(page.get('.view h1').text()).toBe('Neue Session')
    expect(page.get('textarea').element.value).toBe('')
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('sagt, wenn das Projekt inzwischen geschlossen ist, statt ein anderes zu nehmen', async () => {
    const page = await source()
    computer.projects.pop()
    await click(page, action)
    expect(page.get('.state').text()).toBe('Projekt nicht geöffnet')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  })
})
