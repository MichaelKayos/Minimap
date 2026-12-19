import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkContext } from '@src/shared/work-contexts/model'
import { factKey, type ClosingAnswer, type Fact } from '@src/shared/work-contexts/events'
import type { LifecycleState } from '@src/shared/work-contexts/lifecycle'
import { defineComponent, h, type PropType } from 'vue'
import WorkContextEvents from '@src/renderer/src/components/work-contexts/WorkContextEvents.vue'
import WorkContextEventPrompts from '@src/renderer/src/components/work-contexts/WorkContextEventPrompts.vue'

/** Wie im Editor: die Fragen über den Reitern, die Liste im Reiter Versionen. */
const EditorEvents = defineComponent({
  props: { context: { type: Object as PropType<WorkContext>, required: true } },
  setup: (props) => () => [
    h(WorkContextEventPrompts, { context: props.context }),
    h(WorkContextEvents, { context: props.context })
  ]
})

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const task = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'open-tasks', text: 'Doku' }
const context = (state: LifecycleState): WorkContext => ({
  id,
  projectId,
  title: 'Stand',
  revision: 1,
  created: 1,
  updated: 1,
  state,
  entries: [task],
  conflicts: []
})
const fact = (kind: Fact['kind'], state: Fact['state'], text: string): Fact => ({
  key: factKey('s1', 'r1', kind),
  kind,
  subject: kind === 'merge' ? 'gh pr merge 12' : 'npm test',
  source: 'observed',
  at: 1,
  text,
  contextId: id,
  state,
  recorded: 1
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function shown(state: LifecycleState, facts: Fact[], decisions: ClosingAnswer[] = []) {
  const { wrapper, api } = mountWithApp(EditorEvents, {
    props: { context: context(state) },
    api: {
      workContextEvents: {
        facts: () => Promise.resolve({ value: { facts, decisions } }),
        answerClosing: () => Promise.resolve({ value: context('active') }),
        settleHeld: () => Promise.resolve({ value: context('active') }),
        refresh: () => Promise.resolve({ value: { added: 0 } })
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof shown>>['wrapper']
const click = async (wrapper: Wrapper, text: string) => {
  const button = wrapper.findAll('button').find((one) => one.text() === text)
  if (!button) throw new Error(text)
  await button.trigger('click')
  await flushPromises()
}

describe('Ereignisse im Editor (M15, Ticket 62)', () => {
  it('nennt beim Abschlussvorschlag Anlass und offene Bezüge; Später ändert keinen Zustand', async () => {
    const merge = fact('merge', 'recorded', 'Merge · gh pr merge 12')
    const { wrapper, api } = await shown('active', [merge])
    expect(wrapper.get('.closing').text()).toContain('Pull Request gemergt · gh pr merge 12')
    expect(wrapper.get('.closing').text()).toContain('1 offene Aufgabe')
    await click(wrapper, 'Später')
    expect(api.workContextEvents.answerClosing).toHaveBeenCalledWith({ id, cause: merge.key, decision: 'later' })
  })

  it('fragt nach einer Antwort ohne neuen Anlass nicht erneut', async () => {
    const merge = fact('merge', 'recorded', 'Merge')
    const { wrapper } = await shown('active', [merge], [{ cause: merge.key, decision: 'continue', at: 2 }])
    expect(wrapper.find('.closing').exists()).toBe(false)
  })

  it('bietet bei der Rückkehr Übernahme oder Verwerfen des Vorgemerkten an', async () => {
    const { wrapper, api } = await shown('paused', [fact('test', 'held', 'Tests · bestanden · npm test')])
    expect(wrapper.get('.held').text()).toContain('1 Ergebnis vorgemerkt')
    await click(wrapper, 'Übernehmen und fortsetzen')
    expect(api.workContextEvents.settleHeld).toHaveBeenCalledWith({ id, decision: 'take' })
  })

  it('zeigt Fakten mit ihrer Wirkung als Wort und aktualisiert auf Wunsch', async () => {
    const { wrapper, api } = await shown('active', [fact('test', 'applied', 'Tests · bestanden · npm test')])
    expect(wrapper.get('.facts').text()).toContain('Tests · bestanden · npm test')
    expect(wrapper.get('.facts').text()).toContain('Übernommen')
    await click(wrapper, 'Arbeitsstand aktualisieren')
    expect(api.workContextEvents.refresh).toHaveBeenCalledWith({ id })
  })
})
