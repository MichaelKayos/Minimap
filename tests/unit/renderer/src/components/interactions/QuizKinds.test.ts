// Ticket 39: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im Baustein quiz. Jede Art lässt sich mit nativen
// Feldern und Tastatur lösen, die Bildmarkierung auch ohne Bild über die beschrifteten Bereiche. Eingaben bleiben beim
// Zurückgehen, eine verdeckte Aufgabe zählt nicht, und Lösungen stehen erst nach der Abgabe da. Der Fake-Hauptprozess
// wendet die Aktionen mit denselben reinen Schritten an wie der echte.
import kinds from '@fixtures/agent-driven-interactions/quick/quiz-kinds.json'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import QuickBlock from '@src/renderer/src/components/interactions/QuickBlock.vue'
import QuizAnswer from '@src/renderer/src/components/interactions/QuizAnswer.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quizContentSchema, quizModelOf } from '@src/shared/interactions/quick/quiz-content'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { applyQuizAction, type QuizRunState } from '@src/shared/interactions/quiz-run'
import { quizRunView } from '@src/shared/interactions/quiz-run-view'
import * as v from 'valibot'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const content = v.parse(quizContentSchema, kinds.full.content)
const model = quizModelOf(content)!
const frame = quickFrameOf(content)!

function itemOf(state: QuizRunState): FrameItem {
  return {
    interactionId: 'i39',
    version: 1,
    sessionId: sid('s1'),
    state: 'published',
    block: 'quiz',
    purpose: 'quiz',
    question: frame.question,
    quiz: frame.quiz!,
    quizRun: quizRunView(content, model, state)
  }
}

const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

function mount(image: object = { data: svg, mimeType: 'image/svg+xml' }) {
  let state: QuizRunState = {}
  const api = createFakeApi()
  api.preview.documentImage.mockResolvedValue(image as never)
  api.answer(interactions.quiz, async ({ action }) => {
    const next = applyQuizAction(model, state, action)
    if ('reason' in next) return next
    state = next.run
    return itemOf(state)
  })
  const Host = defineComponent(() => {
    const store = useInteractionsStore()
    return () => (store.items[0] ? h(QuickBlock, { item: store.items[0], block: 'quiz' }) : null)
  })
  const mounted = mountWithApp(Host, { api, attach: true })
  useInteractionsStore().items = [itemOf(state)]
  return mounted
}

type Mounted = ReturnType<typeof mount>
const settle = () => flushPromises()
const click = async ({ wrapper }: Mounted, selector: string) => {
  await wrapper.get(selector).trigger('click')
  await settle()
}
const at = ({ wrapper }: Mounted) => wrapper.get('[data-test="quiz-task"]').attributes('data-task')
const checkbox = ({ wrapper }: Mounted, label: string) => {
  const found = wrapper.findAll('label').find((each) => each.text().includes(label))
  if (!found) throw new Error(`Kein Feld ${label}`)
  return found.get('input')
}

async function start(mounted: Mounted) {
  await settle()
  await checkbox(mounted, 'Selbsttest').setValue(true)
  await click(mounted, '[data-test="quiz-start-button"]')
}

/** Zuordnung über die nativen Auswahlfelder. */
async function match(mounted: Mounted, pairs: Record<string, string>) {
  for (const [prompt, option] of Object.entries(pairs)) {
    await mounted.wrapper.get(`[data-prompt="${prompt}"] select`).setValue(option)
    await settle()
  }
}

/** Ein Eintrag der Reihenfolge per Alt+Pfeil verschoben, ohne Zeigegerät. */
async function moveDown(mounted: Mounted, id: string) {
  await mounted.wrapper.get(`[data-entry="${id}"]`).trigger('keydown', { key: 'ArrowDown', altKey: true })
  await settle()
}

const order = ({ wrapper }: Mounted) => wrapper.findAll('[data-entry]').map((row) => row.attributes('data-entry'))

describe('Baustein quiz (39): neue Aufgabenarten ohne Zeigegerät', () => {
  it('löst alle Arten mit Tastatur und nativen Feldern, behält Eingaben beim Zurückgehen und zeigt Lösungen erst nach der Abgabe', async () => {
    const mounted = mount()
    const { wrapper } = mounted
    await start(mounted)

    expect(at(mounted)).toBe('roles')
    const selects = wrapper.findAll('select')
    expect(selects.map((each) => wrapper.get(`label[for="${each.attributes('id')}"]`).text())).toEqual([
      'Auf eine Antwort warten',
      'Die Frage zeigen',
      'Den Entwurf behalten'
    ])
    await match(mounted, { wait: 'mcp', show: 'frame', keep: 'terminal' })
    await click(mounted, '[data-test="quiz-main"]')

    expect(at(mounted)).toBe('flow')
    expect(order(mounted)).toEqual(['answer', 'create', 'ack', 'show'])
    await moveDown(mounted, 'answer')
    await moveDown(mounted, 'answer')
    expect(order(mounted)).toEqual(['create', 'ack', 'answer', 'show'])
    await click(mounted, '[data-test="quiz-main"]')

    expect(at(mounted)).toBe('gaps')
    const gaps = wrapper.findAll('input[data-gap]')
    expect(gaps.map((gap) => gap.attributes('aria-label'))).toEqual(['Lücke 1', 'Lücke 2'])
    await gaps[0]!.setValue('wait_for_response')
    await settle()

    // Zurück bis zur Zuordnung und wieder vor: Alle Eingaben stehen noch.
    await click(mounted, '.quiz-task .actions .button.quiet')
    expect(order(mounted)).toEqual(['create', 'ack', 'answer', 'show'])
    await click(mounted, '.quiz-task .actions .button.quiet')
    expect((wrapper.get('[data-prompt="keep"] select').element as HTMLSelectElement).value).toBe('terminal')
    await click(mounted, '[data-test="quiz-main"]')
    await click(mounted, '[data-test="quiz-main"]')
    expect((wrapper.get('input[data-gap="tool"]').element as HTMLInputElement).value).toBe('wait_for_response')
    await click(mounted, '[data-test="quiz-main"]')

    expect(at(mounted)).toBe('images')
    await checkbox(mounted, 'Wahr').setValue(true)
    await settle()
    await click(mounted, '[data-test="quiz-main"]')

    expect(at(mounted)).toBe('figure')
    expect(wrapper.get('[data-test="quiz-image"] img').attributes('alt')).toBe(
      'Schaubild mit Agent, MCP-Server, App-Rahmen und Gast'
    )
    await checkbox(mounted, 'App-Rahmen').setValue(true)
    await settle()
    await checkbox(mounted, 'Gast').setValue(true)
    await settle()
    expect(wrapper.findAll('.mark')).toHaveLength(2)
    expect(wrapper.find('[data-test="quiz-feedback"]').exists()).toBe(false)
    await click(mounted, '[data-test="quiz-main"]')

    const review = wrapper.get('[data-test="quiz-review"]')
    expect(review.get('li[data-task="roles"]').text()).toContain('Den Entwurf behalten → Terminal')
    expect(review.get('li[data-task="gaps"]').text()).toContain('Liefert [wait_for_response] den Zustand […]')
    expect(review.text()).not.toContain('Antwort fehlt')
    await click(mounted, '[data-test="quiz-submit"]')

    expect(wrapper.get('[data-task="roles"] [data-test="quiz-status"]').text()).toBe('Teilweise richtig')
    expect(wrapper.get('[data-task="flow"] [data-test="quiz-solution"]').text()).toBe(
      '1. Agent erstellt die Frage · 2. Minimap zeigt die Frage · 3. Nutzer antwortet · 4. Agent bestätigt das Ereignis'
    )
    expect(wrapper.get('[data-task="gaps"] [data-test="quiz-solution"]').text()).toBe(
      'Liefert [wait_for_response] den Zustand [pending], fragt der Agent nicht erneut.'
    )
    expect(wrapper.get('[data-task="figure"] [data-test="quiz-status"]').text()).toBe('Richtig')
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })
})

/** Über Zuordnung, Reihenfolge und Lücken zur Bildmarkierung; „Wahr“ macht sie aktiv. */
async function toFigure(mounted: Mounted) {
  await start(mounted)
  for (let step = 0; step < 3; step++) await click(mounted, '[data-test="quiz-main"]')
  await checkbox(mounted, 'Wahr').setValue(true)
  await settle()
  await click(mounted, '[data-test="quiz-main"]')
  expect(at(mounted)).toBe('figure')
}

describe('Baustein quiz (39): Bildmarkierung', () => {
  it('bleibt ohne Bild über die beschrifteten Bereiche lösbar und nennt das fehlende Bild als Wort', async () => {
    const mounted = mount({ reason: 'missing' })
    const { wrapper } = mounted
    await toFigure(mounted)
    expect(wrapper.find('[data-test="quiz-image"]').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toContain('Bild nicht verfügbar')
    expect(wrapper.get('.regions legend').text()).toBe('Bereiche im Bild')
    await checkbox(mounted, 'Agent').setValue(true)
    await settle()
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.get('[data-test="quiz-review"] li[data-task="figure"]').text()).toContain('Agent')
  })

  it('schaltet mit einem Klick ins Bild den Bereich unter dem Punkt um; daneben bleibt alles, wie es ist', async () => {
    const mounted = mount()
    const { wrapper } = mounted
    await toFigure(mounted)
    const canvas = wrapper.get('[data-test="quiz-image"]')
    canvas.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500 }) as DOMRect
    await canvas.trigger('click', { clientX: 640, clientY: 125 })
    await settle()
    expect((checkbox(mounted, 'App-Rahmen').element as HTMLInputElement).checked).toBe(true)
    await canvas.trigger('click', { clientX: 500, clientY: 25 })
    await settle()
    expect(wrapper.findAll('input[type="checkbox"]:checked')).toHaveLength(1)
    await canvas.trigger('click', { clientX: 640, clientY: 125 })
    await settle()
    expect(wrapper.findAll('input[type="checkbox"]:checked')).toHaveLength(0)
  })
})

describe('Baustein quiz (39): verdeckte Aufgabe', () => {
  it('führt ohne „Wahr“ nicht zur Bildmarkierung und zählt sie in der Übersicht nicht', async () => {
    const mounted = mount()
    const { wrapper } = mounted
    await start(mounted)
    for (let step = 0; step < 3; step++) await click(mounted, '[data-test="quiz-main"]')
    await checkbox(mounted, 'Falsch').setValue(true)
    await settle()
    expect(wrapper.get('[data-test="quiz-position"]').text()).toBe('Selbsttest · 4 von 4')
    await click(mounted, '[data-test="quiz-main"]')
    expect(wrapper.find('[data-test="quiz-review"] li[data-task="figure"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="quiz-missing"]').text()).toBe('3 Antworten fehlen')
  })
})

describe('Baustein quiz (39): zwei Bildmarkierungen nacheinander', () => {
  it('lädt beim Wechsel der Aufgabe das Bild der neuen Aufgabe', async () => {
    const api = createFakeApi()
    api.preview.documentImage.mockResolvedValue({ data: svg, mimeType: 'image/svg+xml' } as never)
    const figure = frame.quiz!.tasks.find((task) => task.id === 'figure')!
    const second = { ...figure, id: 'figure-2', image: { path: 'zweites.svg', alt: 'Zweites Bild' } }
    const { wrapper } = mountWithApp(QuizAnswer, { api, attach: true, props: { task: figure } })
    await settle()
    await wrapper.setProps({ task: second })
    await settle()
    expect(api.preview.documentImage.mock.calls.map(([path]) => path)).toEqual(['quiz-schaubild.svg', 'zweites.svg'])
    expect(wrapper.get('[data-test="quiz-image"] img').attributes('alt')).toBe('Zweites Bild')
  })
})
