// Ticket 28: Der Baustein quiz im DOM. Der Fake-Hauptprozess wendet die Aktionen mit denselben reinen Schritten an
// wie der echte (`quiz-run.ts`); so zeigt der Test, was die Oberfläche aus der freigegebenen Ansicht macht: Hinweis und
// Lösung erst nach der Aktion, im Selbsttest erst nach der Abgabe, Fehler an der Aufgabe, Wiederholung mit eigenem
// Nenner. Nichts davon geht über `send`.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import QuickBlock from '@src/renderer/src/components/interactions/QuickBlock.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quizModelOf, quizContentSchema } from '@src/shared/interactions/quick/quiz-content'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { applyQuizAction, type QuizRunState } from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import * as v from 'valibot'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const content = v.parse(quizContentSchema, {
  ...quiz.full.content,
  items: quiz.full.content.items.filter((each) => ['delivery', 'privacy', 'protocol'].includes(each.id))
})
const model = quizModelOf(content)!
const frame = quickFrameOf(content)!
const hinted = (id: string) => content.items.some((each) => each.id === id && each.hint !== undefined)

const timeLimit = { minutes: 10, extendMinutes: 5 }

function itemOf(state: QuizRunState, timed = false): FrameItem {
  return {
    interactionId: 'i28',
    version: 1,
    sessionId: sid('s1'),
    state: 'published',
    block: 'quiz',
    purpose: 'quiz',
    question: frame.question,
    quiz: frame.quiz!,
    quizRun: timed
      ? quizRunView({ ...content, timeLimit }, model, state, Date.now())
      : quizRunView(content, model, state)
  }
}

function mount({ slow = false, timed = false } = {}) {
  let state: QuizRunState = {}
  const api = createFakeApi()
  api.answer(interactions.quiz, async ({ action }) => {
    // Langsamer Hauptprozess: Die Antwort kommt erst, wenn schon die nächste Eingabe da ist.
    if (slow) await new Promise((done) => setTimeout(done, 5))
    const context = timed ? { now: Date.now(), timeLimit } : {}
    const next = applyQuizAction(model, state, action, hinted, context)
    if ('reason' in next) return next
    state = next.run
    return itemOf(state, timed)
  })
  const Host = defineComponent(() => {
    const store = useInteractionsStore()
    return () => (store.items[0] ? h(QuickBlock, { item: store.items[0], block: 'quiz' }) : null)
  })
  const mounted = mountWithApp(Host, { api, attach: true })
  useInteractionsStore().items = [itemOf(state, timed)]
  return mounted
}

type Mounted = ReturnType<typeof mount>
const click = async ({ wrapper }: Mounted, selector: string) => {
  await wrapper.get(selector).trigger('click')
  await flushPromises()
}
const pick = async ({ wrapper }: Mounted, label: string) => {
  const option = wrapper.findAll('label').find((each) => each.text().includes(label))
  if (!option) throw new Error(`Keine Option ${label}`)
  await option.get('input').setValue(true)
  await flushPromises()
}
const type = async ({ wrapper }: Mounted, text: string) => {
  await wrapper.get('input[type="text"][data-test="quiz-answer"]').setValue(text)
  await flushPromises()
}
const startIn = async (mounted: Mounted, mode: 'Lernen' | 'Selbsttest') => {
  await flushPromises()
  await pick(mounted, mode)
  await click(mounted, '[data-test="quiz-start-button"]')
}

describe('Baustein quiz: Lernmodus', () => {
  it('zeigt Hinweis und Rückmeldung mit Lösung, Erklärung und Beleg erst nach der jeweiligen Aktion', async () => {
    const mounted = mount()
    const { wrapper } = mounted
    await startIn(mounted, 'Lernen')
    expect(wrapper.get('[data-test="quiz-position"]').text()).toBe('Lernen · 1 von 3')
    expect(wrapper.find('[data-test="quiz-hint"]').exists()).toBe(false)
    await click(mounted, '[data-test="quiz-show-hint"]')
    expect(wrapper.get('[data-test="quiz-hint"]').text()).toContain('unterschiedliche Fristen')
    expect(wrapper.find('[data-test="quiz-feedback"]').exists()).toBe(false)
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.get('[data-test="quiz-error"]').text()).toBe('Antwort fehlt')
    expect(wrapper.get('[data-test="quiz-answer"]').attributes('aria-describedby')).toBe(
      wrapper.get('[data-test="quiz-error"]').attributes('id')
    )
    await pick(mounted, 'Die Frage ist abgelehnt.')
    expect(wrapper.find('[data-test="quiz-error"]').exists()).toBe(false)
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.get('[data-test="quiz-status"]').text()).toBe('Falsch')
    expect(wrapper.get('[data-test="quiz-solution"]').text()).toBe('Der Agent hat noch kein Ergebnis.')
    expect(wrapper.get('[data-test="quiz-explanation"]').text()).toContain('Warteaufruf')
    expect(wrapper.get('[data-test="quiz-evidence"]').text()).toBe('specs/vertrag.md, Kernwerkzeuge')
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })
})

describe('Baustein quiz: schnelle Eingaben', () => {
  it('verliert keine Eingabe, die während einer laufenden Aktion kommt; geprüft wird die letzte', async () => {
    const mounted = mount({ slow: true })
    const { wrapper } = mounted
    await startIn(mounted, 'Lernen')
    await vi.waitFor(() => expect(wrapper.find('[data-test="quiz-task"]').exists()).toBe(true))
    const radios = wrapper.findAll('input[type="radio"]')
    const option = (label: string) => radios.find((each) => each.element.closest('label')?.textContent?.includes(label))
    await option('Die Frage ist abgelehnt.')!.setValue(true)
    await option('Der Agent hat noch kein Ergebnis.')!.setValue(true)
    await wrapper.get('[data-test="quiz-main"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-test="quiz-status"]').exists()).toBe(true))
    expect(wrapper.get('[data-test="quiz-status"]').text()).toBe('Richtig')
  })
})

describe('Baustein quiz: Selbsttest und Wiederholung', () => {
  it('hält Lösungen bis zur Abgabe zurück, zeigt fehlende Antworten in der Übersicht und wiederholt Fehler', async () => {
    const mounted = mount()
    const { wrapper } = mounted
    await startIn(mounted, 'Selbsttest')
    await pick(mounted, 'Der Agent hat noch kein Ergebnis.')
    expect(wrapper.find('[data-test="quiz-feedback"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="quiz-show-hint"]').exists()).toBe(false)
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-mark"]')
    expect(wrapper.get('[data-test="quiz-mark"]').attributes('aria-pressed')).toBe('true')
    await click(mounted, '[data-test="quiz-main"]')
    await type(mounted, 'mcp')
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.get('[data-test="quiz-missing"]').text()).toBe('1 Antwort fehlt')
    await click(mounted, '[data-test="quiz-submit"]')
    const missingRow = wrapper.get('[data-test="quiz-review"] li[data-task="privacy"]')
    expect(missingRow.get('[role="alert"]').text()).toBe('Antwort fehlt')
    expect(missingRow.text()).toContain('Markiert')
    await missingRow.get('[data-test="quiz-edit"]').trigger('click')
    await flushPromises()
    await pick(mounted, 'Eine Variante auswählen')
    // Zurück zur ersten Aufgabe und wieder vor: Die Antwort steht noch.
    await click(mounted, '.quiz-task .button.quiet')
    expect((wrapper.get('input[type="radio"]:checked').element as HTMLInputElement).value).toBe('pending')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-submit"]')
    expect(wrapper.get('[data-test="quiz-score"]').text()).toBe('3 von 4 Punkten')
    expect(wrapper.get('[data-test="quiz-verdict"]').text()).toBe('Bestanden')
    expect(wrapper.get('[data-task="privacy"] [data-test="quiz-solution"]').text()).toContain('Einen Kommentar tippen')
    await click(mounted, '[data-test="quiz-retry"]')
    expect(wrapper.get('[data-test="quiz-position"]').text()).toBe('Selbsttest · Wiederholung · 1 von 1')
    await pick(mounted, 'Eine Variante auswählen')
    await pick(mounted, 'Einen Kommentar tippen')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-submit"]')
    expect(wrapper.get('[data-test="quiz-score"]').text()).toBe('1 von 1 Punkt')
    const history = wrapper
      .get('[data-test="quiz-history"]')
      .findAll('li')
      .map((row) => row.text())
    expect(history).toEqual([
      'Versuch 1 · Selbsttest · 3 von 4 Punkten · Bestanden',
      'Versuch 2 · Wiederholung von Versuch 1 · 1 von 1 Punkt · Bestanden'
    ])
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })
})

describe('Baustein quiz: Selbsttest mit Zeitgrenze', () => {
  it('zeigt neben der Zeit die Aufgabe und danach die Übersicht', async () => {
    const mounted = mount({ timed: true })
    const { wrapper } = mounted
    await startIn(mounted, 'Selbsttest')
    expect(wrapper.get('[data-test="block-quiz"]').attributes('data-stage')).toBe('task')
    expect(wrapper.get('[data-test="quiz-time-left"]').text()).toBe('Noch 10 Min.')
    expect(wrapper.find('[data-test="quiz-task"]').exists()).toBe(true)
    await pick(mounted, 'Der Agent hat noch kein Ergebnis.')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-main"]')
    await type(mounted, 'mcp')
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.get('[data-test="block-quiz"]').attributes('data-stage')).toBe('review')
    expect(wrapper.find('[data-test="quiz-time-left"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="quiz-review"]').exists()).toBe(true)
  })
})
