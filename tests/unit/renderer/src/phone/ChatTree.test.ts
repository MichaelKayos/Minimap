// Gespräche mit Zweigen auf dem Handy: Liste, Abzweigen, Mindmap und Zusammenführen (remote-control/69, 70, 71).
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteRow, RemoteStart } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, pairedPage, settle } from './phone-page'

const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const offer: RemoteOffer = {
  worktree: true,
  providers: [
    {
      id: 'claude',
      state: 'ready',
      models: [{ id: 'opus', efforts: [], defaultEffort: null }],
      profiles: ['read-only', 'ask-first']
    }
  ]
}
const turn = (text: string, answer: string) =>
  [
    { kind: 'message', role: 'user', text },
    { kind: 'message', role: 'assistant', text: answer }
  ] as const
const chat = (id: string, nth: number, part: Partial<RemoteRow> = {}): Partial<RemoteRow> & { id: string } => ({
  id,
  title: `Chat ${id}`,
  projectId: A,
  nth,
  ...part
})
const begun = (id: string, title: string): RemoteRow => ({
  id,
  title,
  project: 'minimap',
  provider: 'claude',
  status: 'running',
  kind: 'native'
})

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  narrow()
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
  sessionStorage.clear()
})
const order = () => computer.sent.at(-1)?.body as RemoteStart
const titles = (page: VueWrapper) => page.findAll('.row-title').map((row) => row.text())
/** Ein Gespräch aus zwei fertigen Aufträgen. */
function talk(part: Partial<RemoteRow> = {}): void {
  computer.add(chat('a', 1, { title: 'Export', ...part }), { writable: true, status: part.status ?? 'free' })
  computer.histories.set('a', [
    ...turn('Wohin?', '**Als CSV** oder JSON.\nBeides geht.'),
    ...turn('Und wann?', 'Nachts.')
  ])
  computer.marks.set('a', {
    turns: [
      { at: 2, turn: 't1' },
      { at: 4, turn: 't2' }
    ]
  })
}
const branch = (page: VueWrapper) => page.get('.dock button[aria-label="Senden und abzweigen"]')

describe('Liste', () => {
  it('beginnt mit den Chats; ein Gespräch ist eine Zeile und öffnet den Zweig, der dich braucht', async () => {
    talk()
    computer.add(chat('b', 2, { title: 'Format', status: 'needs-you', origins: [{ session: 'a' }] }))
    computer.add(chat('c', 3, { title: 'Tests' }))
    const page = await pairedPage()
    expect(titles(page)).toEqual(['Export', 'Tests'])
    expect(page.get('.row-button').text()).toContain('Format')
    expect(page.findAll('nav.tabs button').map((tab) => tab.text())).toEqual(['Chats1 braucht dich', 'Einstellungen'])
    await open(page)
    expect(page.get('.view h1').text()).toBe('Format')
  })

  it('führt daneben in die Mindmap; ein einzelner Chat hat dort keinen Knopf', async () => {
    talk()
    computer.add(chat('b', 2, { origins: [{ session: 'a' }] }))
    computer.add(chat('c', 3))
    const page = await pairedPage()
    expect(page.findAll('.rows .map')).toHaveLength(1)
    await page.get('.rows [aria-label="Mindmap, 1 Zweig"]').trigger('click')
    expect(page.findAll('.node')).toHaveLength(2)
  })

  it('fragt ohne Chats, was entstehen soll', async () => {
    const page = await pairedPage()
    expect(page.get('.empty').text()).toBe('Was soll entstehen?')
    expect(page.get('textarea').attributes('placeholder')).toBe('Neuer Chat')
  })
})

describe('Abzweigen', () => {
  it('beginnt mit der Nachricht einen eigenen Chat, auch im Lauf, und lässt diesen, wie er ist', async () => {
    talk({ status: 'running' })
    computer.starts.push({ row: begun('neu', 'Lieber JSON') })
    computer.views.set('neu', { sequence: 1, status: 'running', writable: false })
    const page = await pairedPage()
    await open(page)
    expect(branch(page).attributes('disabled')).toBeDefined()
    await page.get('textarea').setValue(' Lieber JSON ')
    await branch(page).trigger('click')
    await settle()
    expect(order()).toMatchObject({
      project: A,
      folder: 'branch',
      prompt: 'Lieber JSON',
      profile: 'ask-first',
      branches: [{ session: 'a' }]
    })
    expect(computer.actions()).toEqual([])
    expect(page.get('.view h1').text()).toBe('Lieber JSON')
    vi.spyOn(history, 'go').mockImplementation(() => {})
    await click(page, 'Zurück')
    await open(page)
    expect(page.get('.view textarea').element).toHaveProperty('value', '')
  })

  it('zweigt ab einer früheren Antwort ab; „Senden“ gilt dann dafür, das Kreuz führt zurück ans Ende', async () => {
    talk()
    computer.starts.push({ row: begun('neu', 'JSON') })
    const page = await pairedPage()
    await open(page)
    const early = page.findAll('.message button').filter((item) => item.text() === 'Abzweigen')[0]!
    await early.trigger('click')
    expect(page.get('.spot').text()).toBe('ab „Als CSV oder JSON.“')
    await page.get('[aria-label="Am Ende weiter"]').trigger('click')
    expect(page.find('.spot').exists()).toBe(false)
    await early.trigger('click')
    await page.get('textarea').setValue('JSON')
    await page.get('form').trigger('submit')
    await settle()
    expect(order()).toMatchObject({ folder: 'branch', branches: [{ session: 'a', turn: 't1' }] })
  })

  it('behält den Text und nennt den Grund, wenn es nicht geht', async () => {
    talk()
    computer.starts.push({ reason: 'busy' })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('JSON')
    await branch(page).trigger('click')
    await settle()
    expect(page.get('.view [role="alert"]').text()).toBe('Arbeitsordner belegt.')
    expect(page.get('textarea').element.value).toBe('JSON')
    await click(page, 'Schließen')
    expect(page.find('.view [role="alert"]').exists()).toBe(false)
  })

  it('schickt das Gespräch nie ungefragt an einen anderen Anbieter', async () => {
    talk()
    const [claude] = offer.providers
    computer.offers.set(A, { worktree: true, providers: [{ ...claude!, id: 'codex' }] })
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('JSON')
    await branch(page).trigger('click')
    await settle()
    expect(page.get('.view [role="alert"]').text()).toBe('Anbieter nicht verfügbar.')
    expect(computer.sent.some(({ body }) => (body as Partial<RemoteStart>).folder === 'branch')).toBe(false)
  })

  it('fehlt ohne das Recht zu starten, bei fremden Sessions und vor der ersten Nachricht', async () => {
    talk()
    computer.state.start = false
    computer.state.control = true
    const page = await pairedPage()
    await open(page)
    expect(page.text()).not.toContain('Abzweigen')
    page.unmount()
    computer.state.start = true
    delete computer.rows[0]!.projectId
    const other = await pairedPage()
    await open(other)
    expect(other.find('.dock [aria-label="Senden und abzweigen"]').exists()).toBe(false)
    expect(other.find('.view .map').exists()).toBe(false)
  })
})

it('zeigt Zweige an ihrer Stelle im Verlauf und führt hin und zurück', async () => {
  talk()
  computer.add(chat('b', 2, { title: 'JSON', origins: [{ session: 'a', turn: 't1' }] }), { writable: true })
  computer.histories.set('b', [...turn('Wohin?', 'Als CSV.'), ...turn('Lieber JSON', 'Gut.')])
  computer.marks.set('b', { own: 2 })
  computer.add(chat('c', 3, { title: 'Offen', origins: [{ session: 'a' }] }))
  const page = await pairedPage()
  await open(page)
  const text = page.get('.view .scroll').text()
  const at = ['Als CSV', 'JSONfrei', 'Und wann?', 'Nachts.', 'Offenfrei'].map((part) => text.indexOf(part))
  expect(at.every((place, index) => place >= 0 && (index === 0 || place > at[index - 1]!))).toBe(true)
  await page.findAll('.view .chat-link')[0]!.trigger('click')
  await settle()
  expect(page.get('.view h1').text()).toBe('JSON')
  const branched = page.get('.view .scroll').text()
  expect(branched.indexOf('aus „Export“')).toBeGreaterThan(branched.indexOf('Als CSV.'))
  expect(branched.indexOf('aus „Export“')).toBeLessThan(branched.indexOf('Lieber JSON'))
  await click(page, 'aus „Export“')
  expect(page.get('.view h1').text()).toBe('Export')
})

describe('Mindmap', () => {
  async function map(): Promise<VueWrapper> {
    talk({ gist: 'Nachts.' })
    computer.add(chat('b', 2, { title: 'JSON', gist: 'Schema steht', origins: [{ session: 'a' }] }))
    computer.add(
      chat('c', 3, {
        title: 'Rechte',
        status: 'needs-you',
        asks: { kind: 'question', subject: 'Wer darf?' },
        origins: [{ session: 'a' }]
      })
    )
    const page = await pairedPage()
    await page.get('.rows [aria-label^="Mindmap, "]').trigger('click')
    await settle()
    return page
  }
  const nodes = (page: VueWrapper) => page.findAll('.node')

  it('zeigt jeden Chat mit Kern oder offener Frage und Stand und öffnet ihn', async () => {
    const page = await map()
    expect(page.get('.view h1').text()).toBe('Export')
    expect(nodes(page).map((node) => node.text())).toEqual([
      'ExportNachts.frei',
      'JSONSchema stehtfreiaus „Export“',
      'RechteWer darf?braucht dichaus „Export“'
    ])
    expect(page.get('.node[aria-current]').text()).toContain('Rechte')
    await nodes(page)[1]!.trigger('click')
    await settle()
    expect(page.get('.view h1').text()).toBe('JSON')
  })

  it('nennt am Knoten den Pull Request, im Lauf mit dem Stand', async () => {
    talk({ pull: computer.addPull({ id: 'p', number: 44 }) })
    computer.add(
      chat('b', 2, { title: 'JSON', status: 'running', pull: computer.pulls.rows[0]!, origins: [{ session: 'a' }] })
    )
    const page = await pairedPage()
    await page.get('.rows .map').trigger('click')
    expect(nodes(page).map((node) => node.get('.state').text())).toEqual(['#44', 'läuft#44'])
  })

  it('zweigt mit einem Gedanken ab dem Chat ab, bei dem sie steht', async () => {
    const page = await map()
    computer.starts.push({ row: begun('neu', 'Nur Admins') })
    expect(page.get('.view .phone-composer .place').text()).toBe('Ab „Rechte“')
    await page.get('.view textarea').setValue('Nur Admins')
    await page.get('.view form').trigger('submit')
    await settle()
    expect(order()).toMatchObject({ folder: 'branch', prompt: 'Nur Admins', branches: [{ session: 'c' }] })
  })

  it('führt gewählte Zweige zu einem Konzept zusammen, auch ohne eigenen Text', async () => {
    const page = await map()
    computer.starts.push({ row: { ...begun('neu', 'Konzept: Export'), idea: {} } })
    await click(page, 'Zusammenführen')
    const send = () => page.get('.view form .send')
    expect(send().attributes('disabled')).toBeDefined()
    await nodes(page)[1]!.trigger('click')
    await nodes(page)[2]!.trigger('click')
    expect(nodes(page).map((node) => node.attributes('aria-pressed'))).toEqual(['false', 'true', 'true'])
    expect(send().text()).toBe('Konzept aus 2')
    await page.get('.view form').trigger('submit')
    await settle()
    expect(order()).toMatchObject({
      folder: 'idea',
      prompt: 'Konzept: Export',
      branches: [{ session: 'b' }, { session: 'c' }]
    })
  })

  it('nimmt höchstens 20 Zweige und sagt es', async () => {
    for (let at = 0; at < 20; at++) computer.add(chat(`z${at}`, at + 4, { origins: [{ session: 'a' }] }))
    const page = await map()
    await click(page, 'Zusammenführen')
    for (const node of nodes(page)) await node.trigger('click')
    expect(nodes(page).filter((node) => node.attributes('aria-pressed') === 'true')).toHaveLength(20)
    expect(page.get('.view textarea').attributes('placeholder')).toBe('Höchstens 20 Zweige')
  })

  it('bricht die Auswahl ab und bleibt beim Text', async () => {
    const page = await map()
    await click(page, 'Zusammenführen')
    await nodes(page)[1]!.trigger('click')
    await click(page, 'Abbrechen')
    expect(button(page, 'Zusammenführen').exists()).toBe(true)
    expect(nodes(page)[1]!.attributes('aria-pressed')).toBeUndefined()
  })
})
