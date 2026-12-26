// Die Frage des Autopiloten am Pull Request beantworten, gegen einen nachgestellten Rechner (remote-control/25).
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoteOffer, RemoteRow } from '@src/shared/remote'
import type { RemotePull } from '@src/shared/remote/pulls'
import { fakeComputer } from './fake-computer'
import { button, click, narrow, open, openTab, pairedPage, settle } from './phone-page'

const PULL = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b20'
const PROJECT = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b21'
const question = 'Welches Format?\n- CSV\n- JSON (Empfohlen)'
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
const row: RemoteRow = {
  id: 'neu',
  title: '#12 CSV-Export',
  project: 'minimap',
  provider: 'claude',
  status: 'running',
  kind: 'native'
}

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  narrow()
  computer = fakeComputer()
  Object.assign(computer.state, { pulls: true, start: true })
  computer.projects.push({ id: PROJECT, name: 'minimap' })
  computer.offers.set(PROJECT, offer)
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

const asking: Partial<RemotePull> = { handover: 'question', question }
async function backlog(part = asking): Promise<VueWrapper> {
  const pull = computer.addPull({
    id: PULL,
    number: 12,
    title: 'CSV-Export',
    ...part
  })
  const tickets = { items: [], total: 0 }
  const view = { description: 'Export', author: 'kim', assignees: [], branch: 'csv', base: 'main', tickets }
  computer.pullViews.set(PULL, { row: pull, view })
  computer.pullSessions.set(PULL, { sessions: [], worktree: true, startIn: PROJECT })
  const page = await pairedPage()
  await openTab(page, 'Backlog')
  return page
}
async function openPull(part = asking): Promise<VueWrapper> {
  const page = await backlog(part)
  await open(page)
  return page
}
const posts = (path: string) => computer.sent.filter((sent) => sent.path === path).map(({ body }) => body)

it('steht im Backlog unter „Braucht dich“, ohne ihre Antworten', async () => {
  const page = await backlog()
  expect(page.get('.master h2').text()).toBe('Braucht dich · 1')
  expect(page.get('.row-button .ask').text()).toBe('Welches Format?')
})

describe('am Pull Request', () => {
  it('steht oben mit ihren Antworten; die Empfehlung ist benannt, aber nicht gewählt', async () => {
    const page = await openPull()
    const card = page.get('.view .request')
    expect(card.get('.subject').text()).toBe('Welches Format?')
    expect(card.findAll('label').map((label) => label.text())).toEqual(['CSV', 'JSONEmpfohlen'])
    expect(card.findAll('input').some((input) => input.element.checked)).toBe(false)
    expect(button(page, 'Antworten').attributes('disabled')).toBeDefined()
  })

  it('geht mit Auswahl und Ergänzung in eine Session; „Zurück“ führt zum Pull Request', async () => {
    computer.starts.push({ row })
    computer.views.set('neu', { sequence: 1, status: 'running', writable: false })
    const page = await openPull()
    // Nur lesend könnte der Agent die Antwort nicht festhalten.
    expect(page.get('select[aria-label="Berechtigungen"]').text()).toBe('Erst fragen')
    await page.findAll('.request input')[1]!.setValue()
    await page.get('textarea').setValue('Mit Kopfzeile')
    await page.get('form').trigger('submit')
    await settle()
    expect(posts('/start')).toEqual([
      expect.objectContaining({
        project: PROJECT,
        profile: 'ask-first',
        folder: { pull: PULL, question },
        prompt: 'JSON (Empfohlen)\n\nMit Kopfzeile'
      })
    ])
    expect(posts('/handover')).toEqual([])
    expect(page.get('.view h1').text()).toBe('#12 CSV-Export')
    await click(page, 'Zurück')
    expect(page.get('.view h1').text()).toBe('CSV-Export')
    expect(page.get('textarea').element.value).toBe('')
  })

  it('lässt sich auch beantworten, wenn im Ticket keine Frage steht', async () => {
    computer.starts.push({ reason: 'handed' })
    const page = await openPull({ handover: 'question' })
    expect(page.find('.request').exists()).toBe(false)
    await page.get('textarea').setValue('Weiter ohne Import')
    await page.get('form').trigger('submit')
    await settle()
    expect(posts('/start')).toEqual([expect.objectContaining({ folder: { pull: PULL, question: '' } })])
    expect(page.get('.view [role="alert"]').text()).toBe('Der Autopilot ist inzwischen weiter.')
    expect(page.get('textarea').element.value).toBe('Weiter ohne Import')
  })

  it('verschwindet das Eingabefeld, solange der Autopilot arbeitet', async () => {
    const page = await openPull({ handover: 'running' })
    expect(page.get('.view [role="status"]').text()).toBe('Autopilot arbeitet')
    expect(page.find('textarea').exists()).toBe(false)
  })
})

describe('„Weiter mit Autopilot“', () => {
  it('gibt ihm den Pull Request zurück', async () => {
    const page = await openPull()
    await click(page, 'Weiter mit Autopilot')
    expect(posts('/handover')).toEqual([{ pull: PULL, move: 'resume' }])
    expect(page.get('.view [role="status"]').text()).toBe('Wartet auf Autopilot')
    expect(page.find('.request').exists()).toBe(false)
  })

  it('ist gesperrt, solange hier eine Session daran arbeitet', async () => {
    computer.add(row)
    const page = await backlog()
    computer.pullSessions.set(PULL, { sessions: ['neu'], worktree: true, startIn: PROJECT })
    await open(page)
    expect(button(page, 'Weiter mit Autopilot').attributes('disabled')).toBeDefined()
    computer.rows[0]!.status = 'free'
    computer.changed()
    await settle()
    expect(button(page, 'Weiter mit Autopilot').attributes('disabled')).toBeUndefined()
  })

  it('nennt den Grund, wenn im Worktree noch etwas liegt', async () => {
    const page = await openPull()
    computer.handed.push({ reason: 'unpushed' })
    await click(page, 'Weiter mit Autopilot')
    expect(page.get('.view [role="alert"]').text()).toBe('Im Worktree ist noch nicht alles gepusht.')
  })
})
