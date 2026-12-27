// Ticket 32 im DOM: Start mit Pool und Zeitgrenze, Zeitanzeige mit Verlängerung per Tastatur erreichbar,
// Widerspruch erst nach Bestätigung mit Empfänger, Neubewertung mit früherem Stand.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import QuizObjection from '@src/renderer/src/components/interactions/QuizObjection.vue'
import QuizResult from '@src/renderer/src/components/interactions/QuizResult.vue'
import QuizStart from '@src/renderer/src/components/interactions/QuizStart.vue'
import QuizTimer from '@src/renderer/src/components/interactions/QuizTimer.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { QuizRunView } from '@src/shared/interactions/quiz-run-view'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const frame = {
  objectives: [{ id: 'delivery', label: 'Zustellung' }],
  pool: { draw: 2, groups: 3, tasks: 4 },
  timeLimit: { minutes: 10, extendMinutes: 5 },
  tasks: [{ id: 'wait', kind: 'true_false' as const, question: 'Abgelehnt?', points: 1, hint: false }]
}
const item: FrameItem = {
  interactionId: 'i32',
  version: 2,
  sessionId: sid('s1'),
  state: 'published',
  block: 'quiz',
  purpose: 'quiz',
  question: { id: 'quiz', options: [] }
}

describe('Start mit Pool', () => {
  it('nennt Lernziele, gezogene Aufgaben und im Selbsttest die Zeitgrenze', async () => {
    const { wrapper } = mountWithApp(QuizStart, { props: { frame } })
    expect(wrapper.get('[data-test="quiz-objectives"]').text()).toBe('Zustellung')
    // 3 Gruppen mit zusammen 4 Aufgaben: Gezogen werden Gruppen, und so heißen sie auch.
    expect(wrapper.get('[data-test="quiz-pool"]').text()).toBe('2 von 3 Aufgabengruppen je Versuch')
    expect(wrapper.find('[data-test="quiz-time-limit"]').exists()).toBe(false)
    await wrapper.findAll('input[type="radio"]')[1]!.setValue(true)
    expect(wrapper.get('[data-test="quiz-time-limit"]').text()).toBe('Zeitgrenze 10 Min.')
  })

  it('nennt Aufgaben, wenn jede Gruppe eine Aufgabe ist', () => {
    const single = { ...frame, pool: { draw: 2, groups: 3, tasks: 3 } }
    const { wrapper } = mountWithApp(QuizStart, { props: { frame: single } })
    expect(wrapper.get('[data-test="quiz-pool"]').text()).toBe('2 von 3 Aufgaben je Versuch')
  })
})

describe('Zeitgrenze', () => {
  it('zeigt die Zeit als Wort und verlängert über einen Knopf, auch nach Ablauf', async () => {
    const time = { deadline: Date.now() + 4 * 60_000, extensions: 0, extendMinutes: 5, canExtend: true, expired: false }
    const { wrapper } = mountWithApp(QuizTimer, { props: { time } })
    expect(wrapper.get('[data-test="quiz-time-left"]').text()).toBe('Noch 4 Min.')
    const button = wrapper.get('[data-test="quiz-extend"]')
    expect(button.element.tagName).toBe('BUTTON')
    await button.trigger('click')
    expect(wrapper.emitted('act')).toEqual([[{ type: 'extend' }]])
    await wrapper.setProps({ time: { ...time, deadline: Date.now() - 1, expired: true, extensions: 2 } })
    expect(wrapper.get('[data-test="quiz-time-left"]').text()).toBe('Zeit abgelaufen')
    expect(wrapper.text()).toContain('2-mal verlängert')
    expect(wrapper.find('[data-test="quiz-extend"]').exists()).toBe(true)
  })
})

describe('Widerspruch', () => {
  it('sendet erst nach „Widerspruch senden“ und nennt den Empfänger', async () => {
    const api = createFakeApi()
    const sent: unknown[] = []
    api.answer(interactions.quizObjection, async (input) => {
      sent.push(input)
      return {
        ...item,
        quizRun: {
          stage: 'result' as const,
          history: [],
          objections: [{ taskId: 'wait', quizVersion: 2, about: 'evidence' as const, delivery: 'stored' as const }]
        }
      }
    })
    const { wrapper } = mountWithApp(QuizObjection, { api, props: { item, taskId: 'wait', hasEvidence: true } })
    await wrapper.get('[data-test="quiz-object"]').trigger('click')
    await wrapper.get('[data-test="quiz-object-evidence"]').setValue(true)
    await wrapper.get('[data-test="quiz-object-text"]').setValue('Abschnitt fehlt')
    expect(sent).toEqual([])
    expect(wrapper.text()).toContain('An ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(sent).toMatchObject([{ interactionId: 'i32', version: 2, taskId: 'wait', about: 'evidence' }])
    expect(sent[0]).toMatchObject({ comment: 'Abschnitt fehlt' })
  })

  it('bietet ohne Beleg nur die Lösung an', async () => {
    const { wrapper } = mountWithApp(QuizObjection, { props: { item, taskId: 'wait', hasEvidence: false } })
    await wrapper.get('[data-test="quiz-object"]').trigger('click')
    expect(wrapper.find('[data-test="quiz-object-evidence"]').exists()).toBe(false)
  })
})

describe('Neubewertung', () => {
  const base: NonNullable<QuizRunView['result']> = {
    attemptId: 'try-1',
    mode: 'test',
    state: 'final',
    score: 100,
    possible: 100,
    verdict: 'no_threshold',
    failed: [],
    tasks: [{ taskId: 'wait', status: 'correct', score: 100, possible: 100, answer: false }]
  }

  it('bietet einen Versuch einer früheren Fassung zur Neubewertung an', async () => {
    const { wrapper } = mountWithApp(QuizResult, {
      props: { item, frame, result: { ...base, regradable: true }, history: [] }
    })
    const button = wrapper.get('[data-test="quiz-regrade"]')
    expect(button.text()).toBe('Neu bewerten nach Fassung 2')
    await button.trigger('click')
    expect(wrapper.emitted('act')).toEqual([[{ type: 'regrade' }]])
  })

  it('zeigt nach der Neubewertung die Bewertung bei der Abgabe und den früheren Stand je Aufgabe', () => {
    const result = {
      ...base,
      original: { quizVersion: 1, state: 'final' as const, score: 0, possible: 100, verdict: 'no_threshold' as const },
      tasks: [{ ...base.tasks[0]!, before: 'wrong' as const, solution: false }]
    }
    const { wrapper } = mountWithApp(QuizResult, { props: { item, frame, result, history: [] } })
    expect(wrapper.get('[data-test="quiz-regraded"]').text()).toBe('Neu bewertet nach Fassung 2 · vorher 0 von 1 Punkt')
    expect(wrapper.get('summary').text()).toContain('vorher Falsch')
    expect(wrapper.find('[data-objection="wait"]').exists()).toBe(true)
  })
})
