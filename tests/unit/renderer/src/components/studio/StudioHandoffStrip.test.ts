import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { sessions as sessionsContract } from '@src/shared/contract/sessions'
import { studioHandoffs, type HandoffResult } from '@src/shared/contract/studio-handoffs'
import { emptyHandoffs, type HandoffRecord, type HandoffState } from '@src/shared/studio/handoff'
import { emptyStudio } from '@src/shared/studio/model'
import StudioHandoffPreview from '@src/renderer/src/components/studio/StudioHandoffPreview.vue'
import StudioHandoffStrip from '@src/renderer/src/components/studio/StudioHandoffStrip.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const [first, second] = ['pr-01m9fh5nt0garhjtdh', 'pr-01m9fh5nt0garhjtdk'] as const

const held = (id: string, prototype: string): HandoffRecord => ({
  id,
  prototype,
  session: sid('kunde'),
  notes: ['an-01m9j631vryj1tbam6'],
  state: 'held',
  path: `.minimap/studio/handoffs/${id}.md`,
  where: 'window',
  updatedAt: '2026-12-25T10:00:00.000Z'
})

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})

/** Zwei Prototypen mit je einem zurückgehaltenen Auftrag an dieselbe Session; der erste ist offen. */
async function strip() {
  const api = createFakeApi()
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  const { wrapper, pinia } = mountWithApp(StudioHandoffStrip, { api, attach: true })
  const { wrapper: preview } = mountWithApp(StudioHandoffPreview, { api, pinia, attach: true })
  mounted.push(wrapper, preview)
  useStudioStore().snapshot = {
    ...emptyStudio(1),
    prototypes: [first, second].map((id) => ({
      kind: 'editable',
      file: `${id}.json`,
      version: 'v',
      id,
      name: id,
      createdAt: '2026-12-11T09:00:00.000Z',
      source: { kind: 'file', path: `web/${id}.html` },
      openNotes: 1,
      session: sid('kunde')
    }))
  }
  useSessionsStore().sessions = [session({ id: 'kunde', location: 'app', status: 'free' })]
  const store = useStudioHandoffsStore()
  store.snapshot = {
    ...emptyHandoffs(1),
    handoffs: [held('ho-01m9k10000000000aa', first), held('ho-01m9k10000000000bb', second)]
  }
  useStudioStore().open(first)
  await flushPromises()
  const alert = () => wrapper.find('[role="alert"]')
  const send = async () => {
    await wrapper.get('[data-handoff-action="deliver"]').trigger('click')
    await flushPromises()
  }
  return { wrapper, preview, api, store, alert, send }
}

describe('Zeile zum letzten Auftrag (design-studio/17, REL-40)', () => {
  it.each([
    ['unsupported-session', 'Studio-Rückmeldungen benötigen eine Claude-Code-Session im Hintergrundterminal.'],
    ['queued', 'Es wartet schon ein Auftrag'],
    ['gone', 'Nicht mehr da'],
    ['failed', 'Nicht gespeichert']
  ] as const)('sagt nach „Senden“, warum es nicht ging: %s', async (reason, words) => {
    const { api, alert, send, wrapper } = await strip()
    api.answer(studioHandoffs.deliver, () => ({ reason }))
    expect(alert().exists()).toBe(false)
    await send()
    expect(alert().text()).toBe(words)
    expect(wrapper.get('[data-handoff-state]').text()).toBe('Zurückgehalten')
    api.answer(studioHandoffs.deliver, () => ({ ok: true, state: 'waiting' }))
    await send()
    expect(alert().exists()).toBe(false)
  })

  it('zeigt den Grund nur an seinem Auftrag, nicht an dem eines anderen Prototyps und nicht in der Vorschau', async () => {
    const { api, alert, send, preview, store } = await strip()
    api.answer(studioHandoffs.deliver, () => ({ reason: 'unsupported-session' }))
    store.preview = { id: 'ho-01m9k10000000000cc', instruction: 'Bitte umsetzen' }
    await send()
    expect(alert().exists()).toBe(true)
    expect(preview.find('[data-handoff-problem]').exists()).toBe(false)
    useStudioStore().open(second)
    await flushPromises()
    expect(store.strip?.id).toBe('ho-01m9k10000000000bb')
    expect(alert().exists()).toBe(false)
  })
})

describe('Der Grund gilt nur für den Zustand, in dem er entstand (sessions/94, STUDIO-1)', () => {
  const id = 'ho-01m9k10000000000aa'

  /** Der Auftrag in `state`; `now` schickt einen neuen Stand wie der Hauptprozess, `click` antwortet erst auf `answer`. */
  async function crossing(state: HandoffState) {
    const view = await strip()
    view.store.follow()
    await flushPromises()
    let revision = 1
    const now = async (next: HandoffState) => {
      revision += 1
      view.api.emit('studioHandoffs.snapshot', {
        ...emptyHandoffs(revision),
        handoffs: [{ ...held(id, first), state: next }]
      })
      await flushPromises()
    }
    await now(state)
    const click = async (action: 'hold' | 'deliver' | 'discard') => {
      let resolve: (result: HandoffResult) => void = () => undefined
      const pending = new Promise<HandoffResult>((done) => (resolve = done))
      view.api.answer(studioHandoffs[action], () => pending)
      await view.wrapper.get(`[data-handoff-action="${action}"]`).trigger('click')
      return async (result: HandoffResult) => {
        resolve(result)
        await flushPromises()
      }
    }
    const word = () => view.wrapper.get('[data-handoff-state]').text()
    return { ...view, now, click, word }
  }

  it('„Zurückhalten“ fällt ins Senden, der Stand kommt vor der Antwort: „Gesendet“ ohne Grund', async () => {
    const { now, click, word, alert } = await crossing('waiting')
    const answer = await click('hold')
    await now('sent')
    await answer({ reason: 'gone' })
    expect(word()).toBe('Gesendet')
    expect(alert().exists()).toBe(false)
  })

  it('„Zurückhalten“ fällt ins Senden, die Antwort kommt vor dem Stand: „Gesendet“ ohne Grund', async () => {
    const { now, click, word, alert } = await crossing('waiting')
    const answer = await click('hold')
    await answer({ reason: 'gone' })
    expect(alert().text()).toBe('Nicht mehr da')
    await now('sent')
    expect(word()).toBe('Gesendet')
    expect(alert().exists()).toBe(false)
  })

  it('geht der Auftrag schon beim Fortsetzen hinaus, steht an „Gesendet“ kein Grund', async () => {
    const { api, now, word, alert, wrapper } = await crossing('waiting')
    useSessionsStore().sessions = [session({ id: 'kunde', location: 'nowhere', status: 'ended' })]
    await flushPromises()
    api.answer(sessionsContract.resume, async () => {
      await now('sent')
      return { outcome: 'resumed' }
    })
    api.answer(studioHandoffs.deliver, () => ({ reason: 'gone' }))
    await wrapper.get('[data-handoff-action="resume"]').trigger('click')
    await flushPromises()
    expect(api.studioHandoffs.deliver).toHaveBeenCalledTimes(1)
    expect(word()).toBe('Gesendet')
    expect(alert().exists()).toBe(false)
  })

  it('ein echter Grund bei „Senden“ bleibt über einen neuen Stand im selben Zustand stehen', async () => {
    const { now, click, word, alert } = await crossing('held')
    const answer = await click('deliver')
    await answer({ reason: 'queued' })
    await now('held')
    expect(word()).toBe('Zurückgehalten')
    expect(alert().text()).toBe('Es wartet schon ein Auftrag')
  })

  it('„Nicht gespeichert“ bleibt, auch wenn der Auftrag durch das Scheitern zurückgehalten ist', async () => {
    const { now, click, word, alert } = await crossing('waiting')
    const answer = await click('hold')
    await now('held')
    await answer({ reason: 'failed' })
    expect(word()).toBe('Zurückgehalten')
    expect(alert().text()).toBe('Nicht gespeichert')
  })
})
