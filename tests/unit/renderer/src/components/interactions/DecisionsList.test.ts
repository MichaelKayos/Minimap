// Ticket 07: Die Seite „Entscheidungen“ zeigt nur eine Liste mit Suche und Filtern; „Komponenten“ steht ganz unten.
// Gleichnamige Fragen zweier Sessions unterscheiden sich am Sessionnamen, der zur Session führt. Ein Wechsel zu den
// Komponenten oder zu einer anderen Frage behält die eigene Antwort im Entwurf und die gewählte Frage.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DecisionsView from '@src/renderer/src/components/interactions/DecisionsView.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const question = {
  id: 'layout',
  text: 'Welche Navigation?',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question,
  changedAt: Date.now(),
  ...parts
})
const r2b = item('i1', { title: 'Navigation vergleichen', sessionId: sid('s2b') })
const r3c = item('i2', { title: 'Navigation vergleichen', sessionId: sid('s3c') })
const quiz = item('i3', { title: 'Quiz Grundlagen', purpose: 'quiz', sessionId: sid('s3c') })
const report = item('i4', { title: 'Prüfbericht', purpose: 'report', state: 'published', sessionId: sid('s2b') })
const info = item('i5', { title: 'Onboarding', state: 'published', sessionId: sid('s2b') })

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => vi.unstubAllGlobals())

async function mountView(items: FrameItem[]) {
  const api = createFakeApi()
  api.answer(interactions.items, () => items)
  api.answer(interactions.open, ({ interactionId }) => ({ tabId: `g-${interactionId}` }))
  const mounted = mountWithApp(DecisionsView, { api, attach: true })
  useSessionsStore().sessions = [
    session({ id: 's2b', title: 'R2b' }),
    session({ id: 's3c', title: 'R3c', kind: 'terminal' })
  ]
  useInteractionsStore().follow()
  await flushPromises()
  return mounted
}

const sectionsOf = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper
    .findAll('[data-section]')
    .map((section) => [
      section.get('h2').text(),
      section.findAll('li').map((row) => [row.get('.question-title').text(), row.get('.session-link').text()])
    ])

describe('Liste der Seite „Entscheidungen“', () => {
  it('ordnet Offen, Lernen und prüfen, Informationen und nennt je Eintrag seine Session', async () => {
    const { wrapper } = await mountView([info, report, quiz, r3c, r2b])
    expect(sectionsOf(wrapper)).toEqual([
      [
        'Offen',
        [
          ['Navigation vergleichen', 'R3c'],
          ['Navigation vergleichen', 'R2b']
        ]
      ],
      [
        'Lernen und prüfen',
        [
          ['Quiz Grundlagen', 'R3c'],
          ['Prüfbericht', 'R2b']
        ]
      ],
      ['Informationen', [['Onboarding', 'R2b']]]
    ])
    expect(wrapper.findAll('.question-purpose').map((purpose) => purpose.text())).toEqual(['Quiz ·', 'Bericht ·'])
  })

  it('steht als einzige Liste da, „Komponenten“ nach allen Einträgen', async () => {
    const { wrapper } = await mountView([r2b, quiz])
    expect(wrapper.findAll('nav')).toHaveLength(1)
    const list = wrapper.get('.decision-list').element
    expect(list.lastElementChild?.getAttribute('data-test')).toBe('components')
    expect(wrapper.get('[data-test="components"]').text()).toBe('Komponenten')
    expect(wrapper.get('header').text()).not.toContain('Komponenten')
  })

  it('durchsucht Titel und Session, filtert nach Status und Session und bietet bei keinem Treffer das Zurücksetzen', async () => {
    const { wrapper } = await mountView([r2b, r3c, quiz, report])
    const titles = () => wrapper.findAll('li .question-title').map((title) => title.text())
    await wrapper.get('[data-test="decision-search"]').setValue('r3c')
    expect(titles()).toEqual(['Navigation vergleichen', 'Quiz Grundlagen'])
    await wrapper.get('[data-test="decision-search"]').setValue('')
    await wrapper.get('[data-test="decision-status"]').setValue('learn')
    expect(titles()).toEqual(['Quiz Grundlagen', 'Prüfbericht'])
    await wrapper.get('[data-test="decision-session"]').setValue('s2b')
    expect(titles()).toEqual(['Prüfbericht'])
    await wrapper.get('[data-test="decision-search"]').setValue('gibt es nicht')
    expect(wrapper.text()).toContain('Keine Treffer')
    await wrapper.get('[data-test="clear-filters"]').trigger('click')
    expect(titles()).toHaveLength(4)
    expect((wrapper.get('[data-test="decision-session"]').element as HTMLSelectElement).value).toBe('')
  })

  it('filtert nach Zeitraum der letzten Änderung', async () => {
    const old = item('i9', { title: 'Alt', changedAt: Date.now() - 10 * 24 * 60 * 60_000 })
    const { wrapper } = await mountView([r2b, old])
    await wrapper.get('[data-test="decision-period"]').setValue('week')
    expect(wrapper.findAll('li .question-title').map((title) => title.text())).toEqual(['Navigation vergleichen'])
  })

  it('öffnet Quiz und Bericht aus der Liste im Rahmen', async () => {
    const { wrapper, api } = await mountView([r2b, quiz])
    await wrapper.get('[data-interaction="i3"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.frame h2').text()).toBe('Quiz Grundlagen')
    expect(api.interactions.open).toHaveBeenLastCalledWith({ interactionId: 'i3' })
  })

  it('behält beim Wechsel zu den Komponenten und zurück die gewählte Frage und die eigene Antwort', async () => {
    const { wrapper } = await mountView([r2b, r3c])
    await wrapper.get('[data-interaction="i2"]').trigger('click')
    await flushPromises()
    const own = wrapper.findAll('button').find((button) => button.text() === 'Eigene Antwort')!
    await own.trigger('click')
    await wrapper.get('.frame textarea').setValue('Beides')
    await wrapper.get('[data-test="components"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.frame').exists()).toBe(false)
    expect(wrapper.get('#decision-components').text()).toBe('Komponenten')
    // Ticket 13: die elf Standardvorlagen mit Name und Ziel als Wort.
    const templates = wrapper.findAll('[data-test="templates"] li')
    expect(templates).toHaveLength(11)
    expect(templates[0]?.text()).toBe('EntscheidungEntscheiden')
    expect(wrapper.get('[data-template="quiz"]').text()).toBe('QuizLernen')
    expect(wrapper.get('[data-template="report"]').text()).toBe('BerichtPrüfen')
    expect(wrapper.find('[aria-current="true"]').exists()).toBe(false)
    await wrapper.get('[data-test="back-to-decisions"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.frame h2').text()).toBe('Navigation vergleichen')
    expect(wrapper.get('[data-test="recipient"]').text()).toBe('An R3c')
    expect((wrapper.get('.frame textarea').element as HTMLTextAreaElement).value).toBe('Beides')
  })

  it('behält die eigene Antwort auch beim Wechsel zu einer anderen Frage', async () => {
    const { wrapper } = await mountView([r2b, r3c])
    await wrapper.get('[data-interaction="i1"]').trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Eigene Antwort')!
      .trigger('click')
    await wrapper.get('.frame textarea').setValue('Oben')
    await wrapper.get('[data-interaction="i2"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.frame textarea').exists()).toBe(false)
    await wrapper.get('[data-interaction="i1"]').trigger('click')
    await flushPromises()
    expect((wrapper.get('.frame textarea').element as HTMLTextAreaElement).value).toBe('Oben')
  })

  it('nennt „Zustellung ausstehend“, solange ein Auftrag der Frage unbestätigt ist', async () => {
    const corrected = item('i8', {
      title: 'Korrigiert',
      state: 'answered',
      sent: { kind: 'answer', optionId: 'side', delivery: 'delivered' },
      pendingDelivery: 'outstanding'
    })
    const { wrapper } = await mountView([corrected])
    expect(wrapper.get('[data-section="open"]').text()).toContain('Korrigiert')
    expect(wrapper.get('[data-test="delivery-pending"]').text()).toBe('· Zustellung ausstehend')
  })

  it('führt über den Sessionnamen zur Session', async () => {
    const { wrapper } = await mountView([r3c])
    const link = wrapper.get('[data-test="decision-session-link"]')
    expect(link.attributes('aria-label')).toBe('Zur Session R3c')
  })
})
