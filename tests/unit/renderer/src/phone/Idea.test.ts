// Ideen gegen einen nachgestellten Rechner (remote-control/20).
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteRow } from '@src/shared/remote'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, pairedPage, settle, stubResize } from './phone-page'

const A = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const model = { id: 'opus', efforts: ['low', 'high'], defaultEffort: 'high' }
const offer: RemoteOffer = {
  worktree: true,
  providers: [
    { id: 'codex', state: 'ready', models: [{ ...model, id: 'gpt' }], profiles: ['read-only'] },
    { id: 'claude', state: 'ready', models: [model], profiles: ['read-only', 'ask-first'] }
  ]
}
const begun: RemoteRow = {
  id: 'neu',
  title: 'Export als CSV',
  project: 'minimap',
  provider: 'claude',
  status: 'running',
  kind: 'native',
  idea: {}
}

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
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

const start = (): Promise<VueWrapper> => pairedPage()
async function describeIdea(page: VueWrapper, text = ' Export als CSV '): Promise<void> {
  await page.get('textarea').setValue(text)
  await page.get('form').trigger('submit')
  await settle()
}

describe('Neue Idee', () => {
  const folder = (page: VueWrapper) => page.get<HTMLSelectElement>('select[aria-label="Arbeitsordner"]')
  async function form(): Promise<VueWrapper> {
    computer.state.pulls = true
    const page = await start()
    await click(page, 'Backlog')
    await click(page, 'Neue Idee')
    return page
  }

  it('beginnt mit dem Plus im Backlog und öffnet danach das Gespräch', async () => {
    computer.starts.push({ row: begun })
    const page = await form()
    expect(page.get('.view h1').text()).toBe('Neue Idee')
    expect(folder(page).element.value).toBe('idea')
    // Codex darf hier nur lesen und steht deshalb nicht zur Wahl.
    expect(page.text()).not.toContain('gpt')
    computer.add(begun)
    await describeIdea(page)
    expect(computer.sent.at(-1)?.body).toMatchObject({
      folder: 'idea',
      project: A,
      prompt: 'Export als CSV',
      provider: 'claude',
      model: 'opus',
      profile: 'ask-first'
    })
    expect(page.get('.view h1').text()).toBe('Export als CSV')
  })

  it('behält den Text, wenn das Anlegen scheitert, und nennt den Grund', async () => {
    computer.starts.push({ reason: 'worktree' })
    const page = await form()
    await describeIdea(page, 'Export als CSV')
    expect(page.get('[role="alert"]').text()).toBe('Worktree konnte nicht vorbereitet werden.')
    expect(page.get('textarea').element.value).toBe('Export als CSV')
  })

  it('steht nicht zur Wahl, wenn hier kein Anbieter schreiben darf', async () => {
    computer.offers.set(A, { ...offer, providers: [offer.providers[0]!] })
    const page = await form()
    expect(page.get('.view h1').text()).toBe('Neue Session')
    const options = folder(page).findAll('option')
    expect(options.map((item) => item.text())).toEqual(['Hauptordner', 'Neuer Worktree'])
  })
})

it('steht bei den Chats, mit ihrer Frage', async () => {
  computer.add({ id: 'b', title: 'Export', status: 'needs-you', idea: { question: 'Welches Format?' } })
  const page = await start()
  expect(page.get('.row-button').text()).toMatch(/^Export.*Welches Format\?.*minimap/)
})

describe('Gespräch', () => {
  const draft = {
    outcome: 'Buchungen als Datei',
    decisions: [{ topic: 'Zielgruppe', answer: 'Nur Administratoren' }],
    open: ['Welches Format?', 'Welcher Name?'],
    tickets: []
  }
  const asked = {
    requestId: 'q',
    actionId: 'a',
    runId: 'r',
    kind: 'question' as const,
    subject: 'Welches Format?\nCSV (Empfohlen) — Öffnet jede Tabelle',
    choices: ['CSV (Empfohlen)', 'JSON'],
    canApprove: false
  }
  async function talk(view: object) {
    computer.state.control = true
    computer.add({ id: 'a', title: 'Export', idea: {} }, { writable: true, draft, ...view })
    const page = await start()
    await open(page)
    return page
  }
  const answer = (page: VueWrapper) => button(page, 'Antworten')

  it('stellt eine Frage mit benannter, nicht gewählter Empfehlung; ohne Antwort geht nichts ab', async () => {
    const page = await talk({ status: 'needs-you', requests: [asked] })
    expect(page.get('.request h2').text()).toBe('Noch 2 Fragen')
    expect(page.get('.request .subject').text()).toBe('Welches Format?')
    const [first, second] = page.findAll('.request label').map((label) => label.text())
    expect(first).toMatch(/^CSV\s*Empfohlen\s*Öffnet jede Tabelle$/)
    expect(second).toBe('JSON')
    expect(page.findAll<HTMLInputElement>('input[type="radio"]').some(({ element }) => element.checked)).toBe(false)
    expect(answer(page).attributes('disabled')).toBeDefined()
    // Vorgelesen über den Status, auch wenn der Fokus woanders steht.
    expect(page.get('[role="status"]').text()).toContain('Welches Format?')
  })

  it('holt eine neue Frage ins Bild, auch wenn man weiter oben liest', async () => {
    const { resize } = stubResize()
    const page = await talk({ status: 'running' })
    const box = page.get<HTMLElement>('.view .scroll').element
    let top = 512
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: this.matches('.request') ? top : 100 } as DOMRect
    })
    box.scrollTop = 0
    Object.assign(computer.views.get('a')!, { status: 'needs-you', requests: [asked], sequence: 9 })
    computer.changed()
    await settle()
    expect(page.find('.request').exists()).toBe(true)
    expect(box.scrollTop).toBe(400)
    // Geht die Tastatur auf, rückt die Frage; wer sie liest, behält sie im Bild.
    top = 162
    resize()
    expect(box.scrollTop).toBe(450)
  })

  it('schickt Auswahl und eigenen Text zusammen und leert das Feld', async () => {
    const page = await talk({ status: 'needs-you', requests: [asked] })
    await settle(GUARD_MS)
    await page.get('input[value="JSON"]').setValue()
    expect(answer(page).attributes('disabled')).toBeUndefined()
    await page.get('.view textarea').setValue(' Eine Zeile je Buchung ')
    await settle(GUARD_MS)
    await page.get('.view form').trigger('submit')
    await settle()
    expect(computer.actions()).toMatchObject([
      { decision: 'reply', requestId: 'q', text: 'JSON\n\nEine Zeile je Buchung' }
    ])
    expect(page.get<HTMLTextAreaElement>('.view textarea').element.value).toBe('')
  })

  it('schickt keine Antwort, die der Rechner nicht annimmt', async () => {
    const page = await talk({ status: 'needs-you', requests: [asked] })
    await page.get('input[value="JSON"]').setValue()
    await page.get('.view textarea').setValue('x'.repeat(3999))
    expect(answer(page).attributes('disabled')).toBeDefined()
  })

  it('zeigt daneben den Entwurf ohne leere Abschnitte', async () => {
    const page = await talk({})
    await click(page, 'Entwurf')
    expect(page.findAll('.view .scroll h2').map((item) => item.text())).toEqual([
      'Ergebnis',
      'Offene Fragen',
      'Entscheidungen'
    ])
    expect(page.get('.view ol').text()).toMatch(/1\s*Zielgruppe\s*Nur Administratoren/)
    await click(page, 'Gespräch')
    expect(page.find('.view .scroll section').exists()).toBe(false)
  })

  it('sagt „Entwurf vollständig“, wenn nichts mehr offen ist, und führt dorthin', async () => {
    const page = await talk({ draft: { ...draft, open: [], tickets: ['Export schreiben'] } })
    expect(page.get('[role="status"]').text()).toBe('Entwurf vollständig')
    await click(page, 'Entwurf ansehen')
    expect(page.get('.view').text()).toContain('Export schreiben')
  })
})

describe('Draft-PR', () => {
  const plan = { outcome: 'Buchungen als Datei', decisions: [], open: ['Welcher Name?'], tickets: [] }
  const place = { repository: 'example/buchungen', isPublic: true }
  const orders = () => computer.sent.filter(({ path }) => path === '/publish').map(({ body }) => body)
  const problem = (page: VueWrapper) => page.get('.publish [role="alert"]').text()
  async function drafted(view: object = {}, given: Parameters<typeof computer.places.set>[1] | undefined = place) {
    computer.state.control = true
    computer.add({ id, title: 'Export', idea: {} }, { writable: true, draft: plan, publication: {}, ...view })
    if (given) computer.places.set(id, given)
    const page = await start()
    await open(page)
    await click(page, 'Entwurf')
    return page
  }
  const id = '7d6f7d7e-3c0e-4a57-8f59-0f0f7f3f8a11'

  it('nennt Repository und Sichtbarkeit neben dem Knopf', async () => {
    const page = await drafted()
    expect(page.get('.publish').text()).toContain('example/buchungen · öffentlich')
    expect(button(page, 'Draft-PR anlegen').attributes('disabled')).toBeUndefined()
  })

  it('bleibt gesperrt, solange die Angabe fehlt', async () => {
    const page = await drafted({}, { reason: 'signed-out' })
    expect(problem(page)).toBe('GitHub am Rechner nicht angemeldet.')
    expect(page.findAll('.publish button').map((item) => item.text())).toEqual(['Erneut versuchen'])
    computer.places.set(id, { ...place, isPublic: false })
    await click(page, 'Erneut versuchen')
    expect(page.get('.publish').text()).toContain('example/buchungen · privat')
    expect(orders()).toEqual([])
  })

  it.each([
    ['während der Agent schreibt', { status: 'running' }],
    ['ohne Entwurf', { draft: { decisions: [], open: [], tickets: [] } }]
  ])('bleibt gesperrt %s', async (_name, view) => {
    const page = await drafted(view)
    expect(button(page, 'Draft-PR anlegen').attributes('disabled')).toBeDefined()
  })

  it('schickt, was dastand, und fragt nach verlorener Antwort mit derselben Kennung', async () => {
    const page = await drafted()
    computer.published.push('lost', { number: 12 })
    await click(page, 'Draft-PR anlegen')
    expect(problem(page)).toBe('Unbestätigt.')
    // Erst wenn der Rechner wieder antwortet, geht es weiter.
    computer.changed()
    await settle(1_000)
    await click(page, 'Erneut versuchen')
    const [first, second] = orders()
    expect(first).toEqual({ request: expect.any(String), id, ...place })
    expect(second).toEqual(first)
  })

  it('legt bei doppeltem Antippen einen Auftrag an', async () => {
    const page = await drafted()
    computer.published.push('pending', { number: 12 })
    const tap = button(page, 'Draft-PR anlegen')
    await Promise.all([tap.trigger('click'), tap.trigger('click')])
    await settle()
    expect(new Set(orders().map((order) => (order as { request: string }).request)).size).toBe(1)
  })

  it('zeigt Grund und „Erneut versuchen“, der Entwurf bleibt', async () => {
    const page = await drafted()
    computer.published.push({ reason: 'push' })
    await click(page, 'Draft-PR anlegen')
    expect(problem(page)).toBe('Push fehlgeschlagen.')
    expect(button(page, 'Erneut versuchen').attributes('disabled')).toBeUndefined()
    expect(page.get('.view').text()).toContain('Buchungen als Datei')
  })

  it('liest nach einer Änderung das neue Ziel, bevor es weitergeht', async () => {
    const page = await drafted({}, { ...place, isPublic: false })
    computer.published.push({ reason: 'changed' })
    computer.places.set(id, place)
    await click(page, 'Draft-PR anlegen')
    expect(problem(page)).toBe('Repository oder Sichtbarkeit haben sich geändert.')
    expect(page.get('.publish').text()).toContain('öffentlich')
  })

  it('führt über seine Nummer ins Backlog und schweigt, solange alles stimmt', async () => {
    const page = await drafted({ publication: { number: 12 } })
    expect(page.find('.publish').exists()).toBe(false)
    expect(page.get('.pull').attributes('aria-label')).toBe('Pull Request #12')
  })

  it('sagt auch im Gespräch, wenn spätere Antworten nicht ankamen', async () => {
    const page = await drafted({ publication: { number: 12, problem: 'push' } })
    await click(page, 'Gespräch')
    expect(problem(page)).toBe('Push fehlgeschlagen.')
  })
})
